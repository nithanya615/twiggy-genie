import { ACTIVE_ORDER_STATUSES, type OrderInsightsDTO, type OrderItemSnapshot, type OrderStatus } from '@twiggy/shared';
import { prisma } from '../db.js';

export async function getOrderInsights(userId: string): Promise<OrderInsightsDTO> {
  const [orders, favorites] = await Promise.all([
    prisma.order.findMany({
      where: { userId },
      include: { restaurant: { select: { name: true, cuisine: true } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    }),
    prisma.favoriteDish.findMany({
      where: { userId },
      include: { dish: { include: { restaurant: { select: { name: true } } } } },
      take: 10,
    }),
  ]);

  const cuisineCounts = new Map<string, number>();
  let totalSpend = 0;
  let deliveredOrders = 0;
  let cancelledOrders = 0;
  let activeOrders = 0;

  for (const order of orders) {
    const status = order.status as OrderStatus;
    if (status === 'DELIVERED') deliveredOrders++;
    else if (status === 'CANCELLED') cancelledOrders++;
    else if (ACTIVE_ORDER_STATUSES.includes(status)) activeOrders++;

    if (status !== 'CANCELLED') {
      totalSpend += order.totalAmount;
      const cuisine = order.restaurant.cuisine;
      cuisineCounts.set(cuisine, (cuisineCounts.get(cuisine) ?? 0) + 1);
    }
  }

  const nonCancelledCount = orders.length - cancelledOrders;
  const topCuisines = [...cuisineCounts.entries()]
    .map(([cuisine, count]) => ({ cuisine, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 4);

  let lastOrder: OrderInsightsDTO['lastOrder'] = null;
  if (orders.length > 0) {
    const latest = orders[0]!;
    let items: OrderItemSnapshot[] = [];
    try {
      const parsed = JSON.parse(latest.itemsJson);
      if (Array.isArray(parsed)) items = parsed as OrderItemSnapshot[];
    } catch {
      items = [];
    }
    lastOrder = {
      id: latest.id,
      restaurantId: latest.restaurantId,
      restaurantName: latest.restaurant.name,
      status: latest.status as OrderStatus,
      totalAmount: latest.totalAmount,
      items,
      createdAt: latest.createdAt.toISOString(),
    };
  }

  return {
    totalOrders: orders.length,
    deliveredOrders,
    cancelledOrders,
    activeOrders,
    totalSpend: Number(totalSpend.toFixed(2)),
    avgOrderValue: nonCancelledCount > 0 ? Number((totalSpend / nonCancelledCount).toFixed(2)) : 0,
    topCuisines,
    favoriteDishes: favorites.map((f) => ({
      id: f.dish.id,
      name: f.dish.name,
      restaurantName: f.dish.restaurant.name,
      price: f.dish.price,
    })),
    lastOrder,
  };
}
