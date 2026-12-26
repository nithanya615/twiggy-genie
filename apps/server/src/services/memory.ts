import { getProfile } from './commerce.js';
import { getOrderInsights } from './orderInsights.js';

export async function buildUserPreferenceSummary(userId: string): Promise<string> {
  const [profile, insights] = await Promise.all([getProfile(userId), getOrderInsights(userId)]);

  const lines: string[] = [
    `User: ${profile.name}`,
    `City: ${profile.city} (${profile.address})`,
    `Diet: ${profile.diet.toUpperCase()}`,
    `Blocked Allergens: ${profile.allergens.length > 0 ? profile.allergens.join(', ') : 'None saved'}`,
    `Default Budget: ₹${profile.defaultBudget}`,
    `Order History: ${insights.totalOrders} total (${insights.activeOrders} active, ${insights.deliveredOrders} delivered, ₹${insights.totalSpend} spent)`,
  ];

  if (insights.topCuisines.length > 0) {
    lines.push(
      `Favorite Cuisines: ${insights.topCuisines.map((c) => `${c.cuisine} (${c.count})`).join(', ')}`,
    );
  }
  if (insights.favoriteDishes.length > 0) {
    lines.push(
      `Saved Favorites: ${insights.favoriteDishes.slice(0, 5).map((d) => `${d.name} [₹${d.price}]`).join(', ')}`,
    );
  }
  if (insights.lastOrder) {
    const itemSummary = insights.lastOrder.items
      .map((i) => `${i.quantity}× ${i.name} (${i.dishId})`)
      .join(', ');
    lines.push(
      `Last Order: ${insights.lastOrder.id} at ${insights.lastOrder.restaurantName} (${insights.lastOrder.status}, ₹${insights.lastOrder.totalAmount}) — ${itemSummary}`,
    );
  }

  return lines.join('\n');
}
