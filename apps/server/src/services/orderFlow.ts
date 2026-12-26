import crypto from 'node:crypto';
import { AppError } from '../errors.js';

export interface OrderPricing {
  subtotal: number;
  deliveryFee: number;
  taxes: number;
  totalAmount: number;
}

export function computeOrderTotals(subtotal: number): OrderPricing {
  const cleanSubtotal = Math.max(0, Number(subtotal.toFixed(2)));
  if (cleanSubtotal === 0) {
    return { subtotal: 0, deliveryFee: 0, taxes: 0, totalAmount: 0 };
  }
  const deliveryFee = cleanSubtotal >= 500 ? 0 : 29;
  const taxes = Math.round(cleanSubtotal * 0.05);
  const totalAmount = Number((cleanSubtotal + deliveryFee + taxes).toFixed(2));
  return { subtotal: cleanSubtotal, deliveryFee, taxes, totalAmount };
}

export function computeCartHash(input: {
  userId: string;
  restaurantId: string;
  items: Array<{ dishId: string; quantity: number; price: number }>;
}): string {
  const canonicalItems = [...input.items]
    .map((item) => ({
      dishId: item.dishId,
      quantity: item.quantity,
      price: Number(item.price.toFixed(2)),
    }))
    .sort((a, b) => a.dishId.localeCompare(b.dishId));

  const payload = JSON.stringify({
    userId: input.userId,
    restaurantId: input.restaurantId,
    items: canonicalItems,
  });

  return crypto.createHash('sha256').update(payload).digest('hex');
}

export interface BudgetCheckParams {
  projectedSubtotal: number;
  budgetLimit?: number;
  userDefaultBudget: number;
  explicitBudgetOverride?: boolean;
  actionLabel: string;
}

export function checkAddBudget(params: BudgetCheckParams): {
  allowed: boolean;
  effectiveLimit: number;
  projectedSubtotal: number;
} {
  const effectiveLimit = params.budgetLimit ?? params.userDefaultBudget;
  if (params.explicitBudgetOverride && params.budgetLimit === undefined) {
    return { allowed: true, effectiveLimit, projectedSubtotal: params.projectedSubtotal };
  }
  if (params.projectedSubtotal > effectiveLimit) {
    throw new AppError(
      400,
      'BUDGET_EXCEEDED',
      `${params.actionLabel} would bring your cart subtotal to ₹${params.projectedSubtotal}, exceeding your ₹${effectiveLimit} budget limit. Reduce quantity, pick a lighter dish, or explicitly update your budget.`,
      {
        projectedSubtotal: params.projectedSubtotal,
        budgetLimit: effectiveLimit,
      },
    );
  }
  return { allowed: true, effectiveLimit, projectedSubtotal: params.projectedSubtotal };
}

export function checkUpdateBudget(params: BudgetCheckParams): {
  allowed: boolean;
  effectiveLimit: number;
  projectedSubtotal: number;
} {
  return checkAddBudget(params);
}
