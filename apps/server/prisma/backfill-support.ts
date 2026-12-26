import 'dotenv/config';
import { resolve } from 'node:path';
import { prisma, disconnectPrisma } from '../src/db.js';

export async function backfillSupportTickets(): Promise<number> {
  const existing = await prisma.supportTicket.count();
  if (existing > 0) {
    return existing;
  }

  const order = await prisma.order.findFirst({ orderBy: { createdAt: 'desc' } });
  if (!order) {
    return 0;
  }

  await prisma.supportTicket.create({
    data: {
      orderId: order.id,
      userId: order.userId,
      message: 'Please include extra mint chutney and napkins without cutlery.',
      status: 'OPEN',
    },
  });
  return 1;
}

const isDirectRun =
  process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.filename);

if (isDirectRun) {
  backfillSupportTickets()
    .then((count) => {
      console.log(`[backfill:support] Support tickets ready (${count}).`);
    })
    .catch((err) => {
      console.error('[backfill:support] Failed:', err);
      process.exit(1);
    })
    .finally(() => disconnectPrisma());
}
