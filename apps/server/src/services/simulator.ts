import crypto from 'node:crypto';
import { EventEmitter } from 'node:events';
import {
  CANCELLABLE_ORDER_STATUSES,
  ORDER_STATUS_PROGRESS,
  ORDER_STATUS_SEQUENCE,
  type OrderStatus,
} from '@twiggy/shared';
import { prisma } from '../db.js';
import { AppError } from '../errors.js';

export const orderEvents = new EventEmitter();
orderEvents.setMaxListeners(100);

const STATUS_MESSAGES: Record<OrderStatus, string> = {
  PLACED: 'Order confirmed and sent to kitchen',
  ACCEPTED: 'Kitchen accepted your order',
  PREPARING: 'Chef is preparing your dishes fresh',
  OUT_FOR_DELIVERY: 'Rider picked up your order and is on the way',
  DELIVERED: 'Order delivered — enjoy your meal!',
  CANCELLED: 'Order was cancelled',
};

export function emitOrderUpdate(orderId: string, userId: string, status: string, payload?: Record<string, unknown>): void {
  const event = {
    type: 'order_update',
    orderId,
    userId,
    status,
    timestamp: new Date().toISOString(),
    ...payload,
  };
  orderEvents.emit('order_update', event);
  orderEvents.emit(`user:${userId}`, event);
}

export async function isSimulatorEnabled(): Promise<boolean> {
  const setting = await prisma.appSetting.findUnique({ where: { key: 'simulatorEnabled' } });
  if (!setting) return true;
  return setting.value !== 'false';
}

export async function setSimulatorEnabled(enabled: boolean): Promise<boolean> {
  await prisma.appSetting.upsert({
    where: { key: 'simulatorEnabled' },
    update: { value: enabled ? 'true' : 'false' },
    create: { key: 'simulatorEnabled', value: enabled ? 'true' : 'false' },
  });
  orderEvents.emit('simulator_toggle', { simulatorEnabled: enabled, timestamp: new Date().toISOString() });
  return enabled;
}

/**
 * Computes expected target order status proportionally from elapsed time and etaMinutes.
 * Works deterministically across serverless cold starts with zero reliance on in-memory timers.
 */
export function computeSimulatedStatus(createdAt: Date, etaMinutes: number, now = new Date()): OrderStatus {
  const safeEtaMs = Math.max(1, etaMinutes) * 60 * 1000;
  // In local dev/demo mode, accelerate simulation so judges see live progress quickly if TWIGGY_SIM_SPEED > 1
  const rawSpeed = Number(process.env.TWIGGY_SIM_SPEED || '1');
  const speed = Number.isFinite(rawSpeed) && rawSpeed > 0 ? rawSpeed : 1;
  const elapsedMs = (now.getTime() - createdAt.getTime()) * speed;
  const ratio = elapsedMs / safeEtaMs;

  if (ratio >= ORDER_STATUS_PROGRESS.DELIVERED) return 'DELIVERED';
  if (ratio >= ORDER_STATUS_PROGRESS.OUT_FOR_DELIVERY) return 'OUT_FOR_DELIVERY';
  if (ratio >= ORDER_STATUS_PROGRESS.PREPARING) return 'PREPARING';
  if (ratio >= ORDER_STATUS_PROGRESS.ACCEPTED) return 'ACCEPTED';
  return 'PLACED';
}

export function computeRemainingMinutes(createdAt: Date, etaMinutes: number, status: OrderStatus): number {
  if (status === 'DELIVERED' || status === 'CANCELLED') return 0;
  const elapsedMins = (Date.now() - createdAt.getTime()) / 60000;
  return Math.max(1, Math.ceil(etaMinutes - elapsedMins));
}

export function canTransitionStatus(current: OrderStatus, next: OrderStatus): boolean {
  if (current === next) return false;
  if (current === 'DELIVERED' || current === 'CANCELLED') return false;
  if (next === 'CANCELLED') {
    return CANCELLABLE_ORDER_STATUSES.includes(current);
  }
  const curIdx = ORDER_STATUS_SEQUENCE.indexOf(current);
  const nextIdx = ORDER_STATUS_SEQUENCE.indexOf(next);
  return curIdx !== -1 && nextIdx !== -1 && nextIdx > curIdx;
}

/**
 * Idempotently advances an active order based on elapsed persisted timestamps.
 * Safe to call on reads, polling, SSE heartbeats, or local background interval.
 */
export async function reconcileOrderProgression(orderId: string): Promise<boolean> {
  const simOn = await isSimulatorEnabled();
  if (!simOn) return false;

  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) return false;
  if (order.manualOverride) return false;
  if (order.status === 'DELIVERED' || order.status === 'CANCELLED') return false;

  const currentStatus = order.status as OrderStatus;
  const targetStatus = computeSimulatedStatus(order.createdAt, order.etaMinutes);
  const curIdx = ORDER_STATUS_SEQUENCE.indexOf(currentStatus);
  const targetIdx = ORDER_STATUS_SEQUENCE.indexOf(targetStatus);
  if (targetIdx <= curIdx) return false;

  const intermediateStatuses = ORDER_STATUS_SEQUENCE.slice(curIdx + 1, targetIdx + 1);
  const finalStatus = intermediateStatuses[intermediateStatuses.length - 1]!;

  const updated = await prisma.$transaction(async (tx) => {
    const res = await tx.order.updateMany({
      where: {
        id: order.id,
        status: currentStatus,
        manualOverride: false,
      },
      data: { status: finalStatus },
    });
    if (res.count === 0) return false;

    await tx.orderEvent.createMany({
      data: intermediateStatuses.map((st) => ({
        orderId: order.id,
        status: st,
        message: STATUS_MESSAGES[st],
        metadataJson: JSON.stringify({ simulated: true }),
      })),
    });
    return true;
  });

  if (updated) {
    emitOrderUpdate(order.id, order.userId, finalStatus, { simulated: true });
  }
  return updated;
}

export async function reconcileActiveOrders(userId?: string): Promise<number> {
  const simOn = await isSimulatorEnabled();
  if (!simOn) return 0;

  const active = await prisma.order.findMany({
    where: {
      ...(userId ? { userId } : {}),
      manualOverride: false,
      status: { in: ['PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY'] },
    },
    select: { id: true },
    take: 100,
  });

  let changed = 0;
  for (const row of active) {
    if (await reconcileOrderProgression(row.id)) {
      changed++;
    }
  }
  return changed;
}

export async function manuallyAdvanceOrder(orderId: string, nextStatus: OrderStatus, note?: string): Promise<void> {
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) {
    throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found.');
  }

  const currentStatus = order.status as OrderStatus;
  if (!canTransitionStatus(currentStatus, nextStatus)) {
    throw new AppError(
      400,
      'INVALID_STATUS_TRANSITION',
      `Cannot transition order from ${currentStatus} to ${nextStatus}.`,
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.order.update({
      where: { id: orderId },
      data: {
        status: nextStatus,
        manualOverride: true,
        paymentStatus: nextStatus === 'CANCELLED' ? 'REFUNDED' : order.paymentStatus,
      },
    });
    await tx.orderEvent.create({
      data: {
        orderId,
        status: nextStatus,
        message: note?.trim() || `${STATUS_MESSAGES[nextStatus]} (Admin dispatch)`,
        metadataJson: JSON.stringify({ manualOverride: true }),
      },
    });
  });

  emitOrderUpdate(orderId, order.userId, nextStatus, { manualOverride: true });
}

export function generateTransactionId(): string {
  return `TXN_${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
}

let simTimer: NodeJS.Timeout | null = null;

export function startLocalSimulatorLoop(): void {
  if (process.env.VERCEL || simTimer) return;
  simTimer = setInterval(() => {
    void reconcileActiveOrders().catch(() => undefined);
  }, 15_000);
  simTimer.unref();
}

export function stopLocalSimulatorLoop(): void {
  if (simTimer) {
    clearInterval(simTimer);
    simTimer = null;
  }
}
