import {
  CANCELLABLE_ORDER_STATUSES,
  CONFIRMATION_TTL_MINUTES,
  CROSS_CONTAMINATION_NOTICE,
  ORDER_STATUS_PROGRESS,
  calculateEtaMinutes,
  getCityCoordinates,
  getDishImageUrl,
  getRestaurantImageUrl,
  hasAllergenConflict,
  haversineDistanceKm,
  isDishAllowedForDiet,
  isHighValueOrder,
  normalizeAllergenArray,
  sanitizeUntrustedText,
  type CartDTO,
  type CartItemDTO,
  type Diet,
  type DishDTO,
  type OrderDTO,
  type OrderItemSnapshot,
  type OrderPassport,
  type OrderPassportCheck,
  type OrderPreviewDTO,
  type OrderStatus,
  type PriceBand,
  type RestaurantDTO,
  type SpiceLevel,
  type SupportTicketDTO,
  type UserProfile,
  type VegType,
} from '@twiggy/shared';
import { prisma } from '../db.js';
import { AppError } from '../errors.js';
import { toUserProfile } from './auth.js';
import { checkAddBudget, checkUpdateBudget, computeCartHash, computeOrderTotals } from './orderFlow.js';
import {
  computeRemainingMinutes,
  emitOrderUpdate,
  generateTransactionId,
  reconcileActiveOrders,
  reconcileOrderProgression,
} from './simulator.js';

function mapDish(
  dish: {
    id: string;
    restaurantId: string;
    name: string;
    vegType: string;
    jainFriendly: boolean;
    spiceLevel: string;
    allergens: string;
    price: number;
    prepMinutes: number;
    rating: number;
  },
  user: UserProfile,
  restaurant?: {
    name: string;
    city: string;
    cuisine: string;
    isOpen: boolean;
    lat: number;
    lng: number;
  },
  favoriteIds?: Set<string>,
): DishDTO {
  const allergenCheck = hasAllergenConflict(dish.allergens, user.allergens);
  const dietAllowed = isDishAllowedForDiet(dish, user.diet);
  const safeName = sanitizeUntrustedText(dish.name, 100);
  const etaMinutes = restaurant
    ? calculateEtaMinutes(dish.prepMinutes, { lat: restaurant.lat, lng: restaurant.lng }, { lat: user.lat, lng: user.lng })
    : undefined;

  return {
    id: dish.id,
    restaurantId: dish.restaurantId,
    restaurantName: restaurant ? sanitizeUntrustedText(restaurant.name, 100) : undefined,
    restaurantCity: restaurant?.city,
    restaurantCuisine: restaurant?.cuisine,
    restaurantIsOpen: restaurant?.isOpen,
    etaMinutes,
    name: safeName,
    vegType: dish.vegType as VegType,
    jainFriendly: dish.jainFriendly,
    spiceLevel: dish.spiceLevel as SpiceLevel,
    allergens: allergenCheck.normalizedDishAllergens,
    price: dish.price,
    prepMinutes: dish.prepMinutes,
    rating: dish.rating,
    imageUrl: getDishImageUrl(safeName, dish.id, restaurant?.cuisine),
    isFavorite: favoriteIds ? favoriteIds.has(dish.id) : false,
    safetyStatus: {
      dietAllowed,
      allergenConflict: allergenCheck.hasConflict,
      conflicts: allergenCheck.conflicts,
    },
  };
}

export async function getProfile(userId: string): Promise<UserProfile> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');
  return toUserProfile(user);
}

export async function updateProfile(
  userId: string,
  patch: {
    name?: string;
    city?: string;
    address?: string;
    lat?: number;
    lng?: number;
    diet?: Diet;
    allergens?: string[];
    defaultBudget?: number;
  },
): Promise<UserProfile> {
  const existing = await prisma.user.findUnique({ where: { id: userId } });
  if (!existing) throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');

  let nextLat = patch.lat ?? existing.lat;
  let nextLng = patch.lng ?? existing.lng;
  if (patch.city && patch.city !== existing.city && patch.lat === undefined && patch.lng === undefined) {
    const coords = getCityCoordinates(patch.city);
    nextLat = coords.lat;
    nextLng = coords.lng;
  }

  const updated = await prisma.user.update({
    where: { id: userId },
    data: {
      ...(patch.name !== undefined ? { name: patch.name.trim() } : {}),
      ...(patch.city !== undefined ? { city: patch.city } : {}),
      ...(patch.address !== undefined ? { address: patch.address.trim() } : {}),
      lat: nextLat,
      lng: nextLng,
      ...(patch.diet !== undefined ? { diet: patch.diet } : {}),
      ...(patch.allergens !== undefined
        ? { allergens: JSON.stringify(normalizeAllergenArray(patch.allergens)) }
        : {}),
      ...(patch.defaultBudget !== undefined ? { defaultBudget: patch.defaultBudget } : {}),
    },
  });

  return toUserProfile(updated);
}

export async function getFavorites(userId: string): Promise<DishDTO[]> {
  const user = await getProfile(userId);
  const favs = await prisma.favoriteDish.findMany({
    where: { userId },
    include: { dish: { include: { restaurant: true } } },
    orderBy: { createdAt: 'desc' },
  });
  const favSet = new Set(favs.map((f) => f.dishId));
  return favs.map((f) => mapDish(f.dish, user, f.dish.restaurant, favSet));
}

export async function toggleFavoriteDish(userId: string, dishId: string): Promise<{ dishId: string; isFavorite: boolean }> {
  const dish = await prisma.dish.findUnique({ where: { id: dishId } });
  if (!dish) throw new AppError(404, 'DISH_NOT_FOUND', `Dish ${dishId} not found.`);

  const existing = await prisma.favoriteDish.findUnique({
    where: { userId_dishId: { userId, dishId } },
  });
  if (existing) {
    await prisma.favoriteDish.delete({
      where: { userId_dishId: { userId, dishId } },
    });
    return { dishId, isFavorite: false };
  }

  await prisma.favoriteDish.create({ data: { userId, dishId } });
  return { dishId, isFavorite: true };
}

export interface SearchRestaurantsInput {
  city?: string;
  query?: string;
  cuisine?: string;
  diet?: Diet;
  allergens?: string[];
  min_price?: number;
  max_price?: number;
  max_eta_mins?: number;
  open_only?: boolean;
  page?: number;
  limit?: number;
}

export async function searchRestaurants(
  userId: string,
  params: SearchRestaurantsInput,
): Promise<{
  city: string;
  dietApplied: Diet;
  allergensApplied: string[];
  total: number;
  page: number;
  limit: number;
  restaurants: RestaurantDTO[];
  topDishes: DishDTO[];
}> {
  const user = await getProfile(userId);
  const effectiveCity = params.city?.trim() || user.city;
  const effectiveDiet = params.diet ?? user.diet;
  const effectiveAllergens = params.allergens
    ? normalizeAllergenArray(params.allergens)
    : user.allergens;
  const effectiveUser: UserProfile = {
    ...user,
    diet: effectiveDiet,
    allergens: effectiveAllergens,
  };

  const page = Math.max(1, params.page ?? 1);
  const limit = Math.min(50, Math.max(1, params.limit ?? 20));
  const queryLower = params.query?.trim().toLowerCase() || '';
  const cuisineLower = params.cuisine?.trim().toLowerCase() || '';

  const favs = await prisma.favoriteDish.findMany({
    where: { userId },
    select: { dishId: true },
  });
  const favSet = new Set(favs.map((f) => f.dishId));

  const dbRestaurants = await prisma.restaurant.findMany({
    where: {
      city: effectiveCity,
      ...(params.open_only ? { isOpen: true } : {}),
    },
    include: { dishes: true },
    orderBy: [{ isOpen: 'desc' }, { rating: 'desc' }],
  });

  const matchedRestaurants: RestaurantDTO[] = [];
  const allMatchingDishes: DishDTO[] = [];

  for (const r of dbRestaurants) {
    const safeName = sanitizeUntrustedText(r.name, 100);
    const safeDesc = sanitizeUntrustedText(r.description, 220);
    const restTextMatch =
      !queryLower ||
      safeName.toLowerCase().includes(queryLower) ||
      r.cuisine.toLowerCase().includes(queryLower) ||
      safeDesc.toLowerCase().includes(queryLower);

    if (cuisineLower && !r.cuisine.toLowerCase().includes(cuisineLower)) {
      continue;
    }

    const distanceKm = haversineDistanceKm(
      { lat: r.lat, lng: r.lng },
      { lat: user.lat, lng: user.lng },
    );

    const compatibleDishes: DishDTO[] = [];
    for (const d of r.dishes) {
      if (!isDishAllowedForDiet(d, effectiveDiet)) continue;
      const allergenCheck = hasAllergenConflict(d.allergens, effectiveAllergens);
      if (allergenCheck.hasConflict) continue;

      if (params.min_price !== undefined && d.price < params.min_price) continue;
      if (params.max_price !== undefined && d.price > params.max_price) continue;

      const etaMinutes = calculateEtaMinutes(
        d.prepMinutes,
        { lat: r.lat, lng: r.lng },
        { lat: user.lat, lng: user.lng },
      );
      if (params.max_eta_mins !== undefined && etaMinutes > params.max_eta_mins) continue;

      const dishNameLower = d.name.toLowerCase();
      if (queryLower && !restTextMatch && !dishNameLower.includes(queryLower)) {
        // Also support simple multi-word token matching (e.g. "jain paneer")
        const tokens = queryLower.split(/\s+/).filter((t) => t.length > 2);
        const matchesAllTokens =
          tokens.length > 0 &&
          tokens.every(
            (t) =>
              dishNameLower.includes(t) ||
              r.cuisine.toLowerCase().includes(t) ||
              (t === 'jain' && d.jainFriendly) ||
              (t === 'veg' && d.vegType === 'veg') ||
              (t === 'spicy' && d.spiceLevel === 'hot'),
          );
        if (!matchesAllTokens) continue;
      }

      const mapped = mapDish(d, effectiveUser, r, favSet);
      compatibleDishes.push(mapped);
      if (r.isOpen) {
        allMatchingDishes.push(mapped);
      }
    }

    if (compatibleDishes.length === 0 && !(!queryLower && params.min_price === undefined && params.max_price === undefined && params.max_eta_mins === undefined)) {
      continue;
    }

    const minEta =
      compatibleDishes.length > 0
        ? Math.min(...compatibleDishes.map((d) => d.etaMinutes ?? 30))
        : calculateEtaMinutes(18, { lat: r.lat, lng: r.lng }, { lat: user.lat, lng: user.lng });

    compatibleDishes.sort((a, b) => b.rating - a.rating || a.price - b.price);

    matchedRestaurants.push({
      id: r.id,
      name: safeName,
      city: r.city,
      cuisine: r.cuisine,
      description: safeDesc,
      lat: r.lat,
      lng: r.lng,
      distanceKm,
      etaMinutes: minEta,
      rating: r.rating,
      openHours: r.openHours,
      isOpen: r.isOpen,
      priceBand: r.priceBand as PriceBand,
      imageUrl: getRestaurantImageUrl(r.cuisine, r.id),
      matchingDishCount: compatibleDishes.length,
      dishes: compatibleDishes.slice(0, 6),
    });
  }

  // Sort open restaurants first, then best match count / rating
  matchedRestaurants.sort((a, b) => {
    if (a.isOpen !== b.isOpen) return a.isOpen ? -1 : 1;
    return (b.rating ?? 0) - (a.rating ?? 0);
  });

  allMatchingDishes.sort((a, b) => {
    const scoreA = b.rating - a.rating;
    if (Math.abs(scoreA) > 0.25) return scoreA > 0 ? -1 : 1;
    return a.price - b.price;
  });

  const start = (page - 1) * limit;
  const pagedRestaurants = matchedRestaurants.slice(start, start + limit);

  return {
    city: effectiveCity,
    dietApplied: effectiveDiet,
    allergensApplied: effectiveAllergens,
    total: matchedRestaurants.length,
    page,
    limit,
    restaurants: pagedRestaurants,
    topDishes: allMatchingDishes.slice(0, 9),
  };
}

export async function getRestaurantMenu(
  userId: string,
  restaurantId: string,
  opts?: { query?: string; max_price?: number; includeIncompatible?: boolean },
): Promise<{
  restaurant: RestaurantDTO;
  dishes: DishDTO[];
}> {
  const user = await getProfile(userId);
  const rest = await prisma.restaurant.findUnique({
    where: { id: restaurantId },
    include: { dishes: { orderBy: [{ rating: 'desc' }, { price: 'asc' }] } },
  });
  if (!rest) {
    throw new AppError(404, 'RESTAURANT_NOT_FOUND', `Restaurant ${restaurantId} not found.`);
  }

  const favs = await prisma.favoriteDish.findMany({
    where: { userId },
    select: { dishId: true },
  });
  const favSet = new Set(favs.map((f) => f.dishId));

  const distanceKm = haversineDistanceKm(
    { lat: rest.lat, lng: rest.lng },
    { lat: user.lat, lng: user.lng },
  );

  const queryLower = opts?.query?.trim().toLowerCase() || '';
  const mappedDishes: DishDTO[] = [];

  for (const d of rest.dishes) {
    if (queryLower && !d.name.toLowerCase().includes(queryLower)) continue;
    if (opts?.max_price !== undefined && d.price > opts.max_price) continue;

    const dto = mapDish(d, user, rest, favSet);
    if (!opts?.includeIncompatible && (!dto.safetyStatus?.dietAllowed || dto.safetyStatus?.allergenConflict)) {
      continue;
    }
    mappedDishes.push(dto);
  }

  const etaMinutes =
    mappedDishes.length > 0
      ? Math.min(...mappedDishes.map((d) => d.etaMinutes ?? 30))
      : calculateEtaMinutes(18, { lat: rest.lat, lng: rest.lng }, { lat: user.lat, lng: user.lng });

  return {
    restaurant: {
      id: rest.id,
      name: sanitizeUntrustedText(rest.name, 100),
      city: rest.city,
      cuisine: rest.cuisine,
      description: sanitizeUntrustedText(rest.description, 220),
      lat: rest.lat,
      lng: rest.lng,
      distanceKm,
      etaMinutes,
      rating: rest.rating,
      openHours: rest.openHours,
      isOpen: rest.isOpen,
      priceBand: rest.priceBand as PriceBand,
      imageUrl: getRestaurantImageUrl(rest.cuisine, rest.id),
      matchingDishCount: mappedDishes.length,
    },
    dishes: mappedDishes,
  };
}

export async function getCart(userId: string): Promise<CartDTO> {
  const user = await getProfile(userId);
  const cart = await prisma.cart.findUnique({
    where: { userId },
    include: {
      restaurant: true,
      items: {
        include: { dish: true },
        orderBy: { id: 'asc' },
      },
    },
  });

  if (!cart || cart.items.length === 0 || !cart.restaurant) {
    return {
      id: cart?.id ?? null,
      userId,
      restaurantId: null,
      restaurant: null,
      items: [],
      subtotal: 0,
      deliveryFee: 0,
      taxes: 0,
      totalAmount: 0,
      itemCount: 0,
      etaMinutes: 0,
      updatedAt: cart?.updatedAt.toISOString() ?? null,
    };
  }

  const items: CartItemDTO[] = cart.items.map((item) => {
    const safeName = sanitizeUntrustedText(item.dish.name, 100);
    return {
      id: item.id,
      dishId: item.dishId,
      name: safeName,
      price: item.dish.price,
      quantity: item.quantity,
      lineTotal: Number((item.dish.price * item.quantity).toFixed(2)),
      vegType: item.dish.vegType as VegType,
      jainFriendly: item.dish.jainFriendly,
      spiceLevel: item.dish.spiceLevel as SpiceLevel,
      allergens: normalizeAllergenArray(item.dish.allergens),
      prepMinutes: item.dish.prepMinutes,
      imageUrl: getDishImageUrl(safeName, item.dishId, cart.restaurant?.cuisine),
    };
  });

  const rawSubtotal = items.reduce((sum, i) => sum + i.lineTotal, 0);
  const pricing = computeOrderTotals(rawSubtotal);
  const distanceKm = haversineDistanceKm(
    { lat: cart.restaurant.lat, lng: cart.restaurant.lng },
    { lat: user.lat, lng: user.lng },
  );
  const etaMinutes = calculateEtaMinutes(
    items.map((i) => i.prepMinutes),
    { lat: cart.restaurant.lat, lng: cart.restaurant.lng },
    { lat: user.lat, lng: user.lng },
  );

  return {
    id: cart.id,
    userId,
    restaurantId: cart.restaurantId,
    restaurant: {
      id: cart.restaurant.id,
      name: sanitizeUntrustedText(cart.restaurant.name, 100),
      city: cart.restaurant.city,
      cuisine: cart.restaurant.cuisine,
      isOpen: cart.restaurant.isOpen,
      openHours: cart.restaurant.openHours,
      rating: cart.restaurant.rating,
      etaMinutes,
      distanceKm,
      imageUrl: getRestaurantImageUrl(cart.restaurant.cuisine, cart.restaurant.id),
    },
    items,
    subtotal: pricing.subtotal,
    deliveryFee: pricing.deliveryFee,
    taxes: pricing.taxes,
    totalAmount: pricing.totalAmount,
    itemCount: items.reduce((s, i) => s + i.quantity, 0),
    etaMinutes,
    updatedAt: cart.updatedAt.toISOString(),
  };
}

function assertDishSafetyForUser(
  dish: { id: string; name: string; vegType: string; jainFriendly: boolean; allergens: string },
  restaurant: { id: string; name: string; city: string; isOpen: boolean },
  user: UserProfile,
): void {
  if (!restaurant.isOpen) {
    throw new AppError(
      400,
      'RESTAURANT_CLOSED',
      `${sanitizeUntrustedText(restaurant.name, 80)} is currently closed and cannot accept orders.`,
    );
  }
  if (restaurant.city.toLowerCase() !== user.city.toLowerCase()) {
    throw new AppError(
      400,
      'WRONG_CITY',
      `${sanitizeUntrustedText(restaurant.name, 80)} delivers in ${restaurant.city}, but your active city is ${user.city}.`,
    );
  }
  if (!isDishAllowedForDiet(dish, user.diet)) {
    throw new AppError(
      400,
      'DIET_CONFLICT',
      `${sanitizeUntrustedText(dish.name, 80)} (${dish.vegType}${dish.jainFriendly ? ', Jain' : ''}) is blocked by your ${user.diet.toUpperCase()} dietary guardrail.`,
    );
  }
  const allergenCheck = hasAllergenConflict(dish.allergens, user.allergens);
  if (allergenCheck.hasConflict) {
    const reason = allergenCheck.unknownMetadata
      ? 'its allergen metadata is unknown/unspecified (blocked conservatively for your safety)'
      : `it contains ${allergenCheck.conflicts.join(', ')}`;
    throw new AppError(
      400,
      'ALLERGEN_CONFLICT',
      `${sanitizeUntrustedText(dish.name, 80)} is blocked because ${reason}.`,
      { conflicts: allergenCheck.conflicts, unknownMetadata: allergenCheck.unknownMetadata },
    );
  }
}

export async function addToCart(
  userId: string,
  input: {
    dishId: string;
    quantity: number;
    budgetLimit?: number;
    explicitBudgetOverride?: boolean;
  },
): Promise<CartDTO> {
  if (!Number.isInteger(input.quantity) || input.quantity < 1 || input.quantity > 20) {
    throw new AppError(400, 'INVALID_QUANTITY', 'Quantity must be an integer between 1 and 20.');
  }

  const user = await getProfile(userId);
  const dish = await prisma.dish.findUnique({
    where: { id: input.dishId },
    include: { restaurant: true },
  });
  if (!dish) {
    throw new AppError(404, 'DISH_NOT_FOUND', `Dish ${input.dishId} not found.`);
  }

  assertDishSafetyForUser(dish, dish.restaurant, user);

  let cart = await prisma.cart.findUnique({
    where: { userId },
    include: { items: { include: { dish: true } } },
  });

  if (cart && cart.items.length > 0 && cart.restaurantId && cart.restaurantId !== dish.restaurantId) {
    throw new AppError(
      409,
      'MIXED_RESTAURANT_CART',
      'Your cart already contains items from another restaurant. Clear your cart before adding dishes from a different kitchen.',
    );
  }

  const currentSubtotal = cart
    ? cart.items.reduce((sum, item) => sum + item.dish.price * item.quantity, 0)
    : 0;
  const projectedSubtotal = Number((currentSubtotal + dish.price * input.quantity).toFixed(2));

  checkAddBudget({
    projectedSubtotal,
    budgetLimit: input.budgetLimit,
    userDefaultBudget: user.defaultBudget,
    explicitBudgetOverride: input.explicitBudgetOverride,
    actionLabel: `Adding ${input.quantity}× ${sanitizeUntrustedText(dish.name, 60)}`,
  });

  if (!cart) {
    cart = await prisma.cart.create({
      data: { userId, restaurantId: dish.restaurantId },
      include: { items: { include: { dish: true } } },
    });
  } else if (cart.restaurantId !== dish.restaurantId) {
    await prisma.cart.update({
      where: { id: cart.id },
      data: { restaurantId: dish.restaurantId },
    });
  }

  const existingItem = cart.items.find((i) => i.dishId === dish.id);
  if (existingItem) {
    const newQty = existingItem.quantity + input.quantity;
    if (newQty > 20) {
      throw new AppError(400, 'INVALID_QUANTITY', 'Maximum quantity per dish is 20.');
    }
    await prisma.cartItem.update({
      where: { id: existingItem.id },
      data: { quantity: newQty },
    });
  } else {
    await prisma.cartItem.create({
      data: {
        cartId: cart.id,
        dishId: dish.id,
        quantity: input.quantity,
      },
    });
  }

  return getCart(userId);
}

export async function updateCartItem(
  userId: string,
  dishId: string,
  input: { quantity: number; budgetLimit?: number; explicitBudgetOverride?: boolean },
): Promise<CartDTO> {
  if (!Number.isInteger(input.quantity) || input.quantity < 0 || input.quantity > 20) {
    throw new AppError(400, 'INVALID_QUANTITY', 'Quantity must be an integer between 0 and 20.');
  }

  const user = await getProfile(userId);
  const cart = await prisma.cart.findUnique({
    where: { userId },
    include: { items: { include: { dish: { include: { restaurant: true } } } } },
  });
  if (!cart) {
    throw new AppError(404, 'CART_EMPTY', 'Your cart is empty.');
  }

  const item = cart.items.find((i) => i.dishId === dishId);
  if (!item) {
    throw new AppError(404, 'CART_ITEM_NOT_FOUND', `Dish ${dishId} is not in your cart.`);
  }

  if (input.quantity === 0) {
    await prisma.cartItem.delete({ where: { id: item.id } });
    const remaining = await prisma.cartItem.count({ where: { cartId: cart.id } });
    if (remaining === 0) {
      await prisma.cart.update({ where: { id: cart.id }, data: { restaurantId: null } });
    }
    return getCart(userId);
  }

  assertDishSafetyForUser(item.dish, item.dish.restaurant, user);

  const otherSubtotal = cart.items
    .filter((i) => i.dishId !== dishId)
    .reduce((sum, i) => sum + i.dish.price * i.quantity, 0);
  const projectedSubtotal = Number((otherSubtotal + item.dish.price * input.quantity).toFixed(2));

  checkUpdateBudget({
    projectedSubtotal,
    budgetLimit: input.budgetLimit,
    userDefaultBudget: user.defaultBudget,
    explicitBudgetOverride: input.explicitBudgetOverride,
    actionLabel: `Updating ${sanitizeUntrustedText(item.dish.name, 60)} to qty ${input.quantity}`,
  });

  await prisma.cartItem.update({
    where: { id: item.id },
    data: { quantity: input.quantity },
  });

  return getCart(userId);
}

export async function clearCart(userId: string): Promise<CartDTO> {
  const cart = await prisma.cart.findUnique({ where: { userId } });
  if (cart) {
    await prisma.$transaction([
      prisma.cartItem.deleteMany({ where: { cartId: cart.id } }),
      prisma.cart.update({ where: { id: cart.id }, data: { restaurantId: null } }),
    ]);
  }
  return getCart(userId);
}

function buildOrderPassport(params: {
  user: UserProfile;
  cart: CartDTO;
  budgetLimit: number;
  dietBlocked: string[];
  allergenBlocked: string[];
  requiresHighValueConfirm: boolean;
}): OrderPassport {
  const { user, cart, budgetLimit, dietBlocked, allergenBlocked, requiresHighValueConfirm } = params;
  const checks: OrderPassportCheck[] = [];

  checks.push({
    key: 'diet',
    label: `Diet (${user.diet.toUpperCase()})`,
    status: dietBlocked.length === 0 ? 'PASS' : 'BLOCK',
    detail:
      dietBlocked.length === 0
        ? `All ${cart.itemCount} item(s) match your ${user.diet} profile.`
        : `Blocked items: ${dietBlocked.join(', ')}.`,
  });

  checks.push({
    key: 'allergens',
    label: 'Allergen Screen',
    status: allergenBlocked.length === 0 ? 'PASS' : 'BLOCK',
    detail:
      user.allergens.length === 0
        ? 'No saved allergens on your profile.'
        : allergenBlocked.length === 0
          ? `No conflicts with [${user.allergens.join(', ')}] (alias-normalized).`
          : `Conflicts detected: ${allergenBlocked.join(', ')}.`,
  });

  let budgetStatus: OrderPassportCheck['status'] = 'PASS';
  let budgetDetail = `Total ₹${cart.totalAmount} is within your ₹${budgetLimit} budget.`;
  if (cart.subtotal > budgetLimit) {
    budgetStatus = 'BLOCK';
    budgetDetail = `Subtotal ₹${cart.subtotal} exceeds your ₹${budgetLimit} budget.`;
  } else if (cart.totalAmount > budgetLimit) {
    budgetStatus = 'WARN';
    budgetDetail = `Subtotal ₹${cart.subtotal} fits ₹${budgetLimit}, but ₹${cart.deliveryFee} delivery + ₹${cart.taxes} GST brings total to ₹${cart.totalAmount}.`;
  }
  checks.push({
    key: 'budget',
    label: 'Budget Check',
    status: budgetStatus,
    detail: budgetDetail,
  });

  const availOk = Boolean(
    cart.restaurant &&
      cart.restaurant.isOpen &&
      cart.restaurant.city.toLowerCase() === user.city.toLowerCase(),
  );
  checks.push({
    key: 'availability',
    label: 'Kitchen & ETA',
    status: availOk ? 'PASS' : 'BLOCK',
    detail: availOk
      ? `${cart.restaurant!.name} is open · Est. ${cart.etaMinutes} min delivery.`
      : 'Kitchen is closed or outside your active delivery city.',
  });

  checks.push({
    key: 'confirmation',
    label: 'Explicit Approval',
    status: 'WARN',
    detail: 'Single-use preview token issued. Confirm checkout explicitly to place this order.',
  });

  checks.push({
    key: 'high_value',
    label: 'High-Value Gate (>₹2,000)',
    status: requiresHighValueConfirm ? 'WARN' : 'PASS',
    detail: requiresHighValueConfirm
      ? `Total ₹${cart.totalAmount} exceeds ₹2,000 — extra high-value confirmation required.`
      : `Total ₹${cart.totalAmount} is within the standard ₹2,000 threshold.`,
  });

  const overallStatus = checks.some((c) => c.status === 'BLOCK')
    ? 'BLOCK'
    : checks.some((c) => c.status === 'WARN')
      ? 'WARN'
      : 'PASS';

  return {
    overallStatus,
    checks,
    requiresExplicitConfirmation: true,
    requiresHighValueConfirm,
    budgetLimit,
    crossContaminationNotice: CROSS_CONTAMINATION_NOTICE,
    validatedAt: new Date().toISOString(),
  };
}

export async function previewOrder(
  userId: string,
  opts?: { budgetLimit?: number; explicitBudgetOverride?: boolean },
): Promise<OrderPreviewDTO> {
  const user = await getProfile(userId);
  const cart = await getCart(userId);

  if (!cart.restaurant || cart.items.length === 0) {
    throw new AppError(400, 'CART_EMPTY', 'Your cart is empty. Add dishes before previewing checkout.');
  }

  const dbCart = await prisma.cart.findUnique({
    where: { userId },
    include: {
      restaurant: true,
      items: { include: { dish: true } },
    },
  });
  if (!dbCart || !dbCart.restaurant) {
    throw new AppError(400, 'CART_EMPTY', 'Your cart is empty.');
  }

  if (!dbCart.restaurant.isOpen) {
    throw new AppError(400, 'RESTAURANT_CLOSED', `${dbCart.restaurant.name} is currently closed.`);
  }
  if (dbCart.restaurant.city.toLowerCase() !== user.city.toLowerCase()) {
    throw new AppError(
      400,
      'WRONG_CITY',
      `${dbCart.restaurant.name} is in ${dbCart.restaurant.city}, which does not match your city ${user.city}.`,
    );
  }

  const dietBlocked: string[] = [];
  const allergenBlocked: string[] = [];
  for (const item of dbCart.items) {
    if (!isDishAllowedForDiet(item.dish, user.diet)) {
      dietBlocked.push(sanitizeUntrustedText(item.dish.name, 60));
    }
    const allergenCheck = hasAllergenConflict(item.dish.allergens, user.allergens);
    if (allergenCheck.hasConflict) {
      allergenBlocked.push(
        `${sanitizeUntrustedText(item.dish.name, 60)} (${allergenCheck.conflicts.join('/')})`,
      );
    }
  }

  if (dietBlocked.length > 0) {
    throw new AppError(
      400,
      'DIET_CONFLICT',
      `Checkout blocked by your ${user.diet.toUpperCase()} diet: ${dietBlocked.join(', ')}.`,
    );
  }
  if (allergenBlocked.length > 0) {
    throw new AppError(
      400,
      'ALLERGEN_CONFLICT',
      `Checkout blocked by allergen safety check: ${allergenBlocked.join(', ')}.`,
    );
  }

  const budgetLimit = opts?.budgetLimit ?? user.defaultBudget;
  if (!opts?.explicitBudgetOverride && cart.subtotal > budgetLimit) {
    throw new AppError(
      400,
      'BUDGET_EXCEEDED',
      `Cart subtotal ₹${cart.subtotal} exceeds your ₹${budgetLimit} budget limit.`,
      { subtotal: cart.subtotal, budgetLimit },
    );
  }

  const cartHash = computeCartHash({
    userId,
    restaurantId: dbCart.restaurant.id,
    items: dbCart.items.map((i) => ({
      dishId: i.dishId,
      quantity: i.quantity,
      price: i.dish.price,
    })),
  });

  const requiresHighValueConfirm = isHighValueOrder(cart.totalAmount);
  const expiresAt = new Date(Date.now() + CONFIRMATION_TTL_MINUTES * 60 * 1000);

  const confirmation = await prisma.orderConfirmation.create({
    data: {
      userId,
      cartHash,
      totalAmount: cart.totalAmount,
      requiresHighValueConfirm,
      expiresAt,
    },
  });

  const passport = buildOrderPassport({
    user,
    cart,
    budgetLimit,
    dietBlocked,
    allergenBlocked,
    requiresHighValueConfirm,
  });

  return {
    confirmationId: confirmation.id,
    cartHash,
    restaurantId: cart.restaurant.id,
    restaurantName: cart.restaurant.name,
    city: cart.restaurant.city,
    items: cart.items,
    subtotal: cart.subtotal,
    deliveryFee: cart.deliveryFee,
    taxes: cart.taxes,
    totalAmount: cart.totalAmount,
    etaMinutes: cart.etaMinutes,
    requiresHighValueConfirm,
    expiresAt: expiresAt.toISOString(),
    passport,
  };
}

function mapOrder(order: {
  id: string;
  userId: string;
  restaurantId: string;
  itemsJson: string;
  totalAmount: number;
  status: string;
  etaMinutes: number;
  manualOverride: boolean;
  source: string;
  paymentMethod: string;
  paymentStatus: string;
  transactionId: string;
  createdAt: Date;
  updatedAt: Date;
  restaurant: { name: string; city: string; cuisine: string };
  user?: { name: string; email: string };
  events?: Array<{ id: string; orderId: string; status: string; message: string; metadataJson: string; createdAt: Date }>;
  tickets?: Array<{
    id: string;
    orderId: string;
    userId: string;
    message: string;
    status: string;
    adminResponse: string | null;
    createdAt: Date;
    updatedAt: Date;
  }>;
}): OrderDTO {
  let items: OrderItemSnapshot[] = [];
  try {
    const parsed = JSON.parse(order.itemsJson);
    if (Array.isArray(parsed)) {
      items = parsed as OrderItemSnapshot[];
    }
  } catch {
    items = [];
  }

  const subtotal = items.reduce((s, i) => s + (i.lineTotal || i.unitPrice * i.quantity), 0);
  const pricing = computeOrderTotals(subtotal);
  const status = order.status as OrderStatus;

  return {
    id: order.id,
    userId: order.userId,
    userName: order.user?.name,
    userEmail: order.user?.email,
    restaurantId: order.restaurantId,
    restaurantName: sanitizeUntrustedText(order.restaurant.name, 100),
    restaurantCity: order.restaurant.city,
    restaurantCuisine: order.restaurant.cuisine,
    restaurantImageUrl: getRestaurantImageUrl(order.restaurant.cuisine, order.restaurantId),
    items,
    subtotal: pricing.subtotal,
    deliveryFee: pricing.deliveryFee,
    taxes: pricing.taxes,
    totalAmount: order.totalAmount,
    status,
    progress: ORDER_STATUS_PROGRESS[status] ?? 0,
    etaMinutes: order.etaMinutes,
    remainingMinutes: computeRemainingMinutes(order.createdAt, order.etaMinutes, status),
    manualOverride: order.manualOverride,
    source: (order.source as 'MANUAL' | 'GENIE' | 'MCP') || 'MANUAL',
    paymentMethod: (order.paymentMethod as 'UPI' | 'CARD' | 'COD') || 'UPI',
    paymentStatus: (order.paymentStatus as 'PAID' | 'PENDING' | 'REFUNDED') || 'PAID',
    transactionId: order.transactionId,
    canCancel: CANCELLABLE_ORDER_STATUSES.includes(status),
    createdAt: order.createdAt.toISOString(),
    updatedAt: order.updatedAt.toISOString(),
    events: (order.events ?? []).map((ev) => {
      let metadata: Record<string, unknown> | undefined;
      try {
        metadata = JSON.parse(ev.metadataJson) as Record<string, unknown>;
      } catch {
        metadata = undefined;
      }
      return {
        id: ev.id,
        orderId: ev.orderId,
        status: ev.status,
        message: ev.message,
        metadata,
        createdAt: ev.createdAt.toISOString(),
      };
    }),
    supportTickets: order.tickets?.map((t) => ({
      id: t.id,
      orderId: t.orderId,
      userId: t.userId,
      message: t.message,
      status: t.status as SupportTicketDTO['status'],
      adminResponse: t.adminResponse,
      createdAt: t.createdAt.toISOString(),
      updatedAt: t.updatedAt.toISOString(),
    })),
  };
}

export async function placeOrder(
  userId: string,
  input: {
    confirmation_id: string;
    high_value_confirmed?: boolean;
    user_confirmed?: boolean;
    paymentMethod?: 'UPI' | 'CARD' | 'COD';
    source?: 'MANUAL' | 'GENIE' | 'MCP';
  },
): Promise<OrderDTO> {
  if (input.user_confirmed === false) {
    throw new AppError(400, 'CONFIRMATION_REQUIRED', 'Explicit user confirmation is required before placing an order.');
  }

  const user = await getProfile(userId);

  const createdOrder = await prisma.$transaction(async (tx) => {
    const confirmation = await tx.orderConfirmation.findUnique({
      where: { id: input.confirmation_id },
    });

    if (!confirmation) {
      throw new AppError(404, 'CONFIRMATION_NOT_FOUND', 'Order confirmation token not found. Please run preview_order first.');
    }
    if (confirmation.userId !== userId) {
      throw new AppError(403, 'CONFIRMATION_FORBIDDEN', 'This confirmation token belongs to another account.');
    }
    if (confirmation.usedAt !== null) {
      throw new AppError(409, 'CONFIRMATION_ALREADY_USED', 'This confirmation token has already been used. Please generate a fresh preview.');
    }
    if (confirmation.expiresAt.getTime() <= Date.now()) {
      throw new AppError(410, 'CONFIRMATION_EXPIRED', 'Order preview expired. Please preview your cart again.');
    }

    const dbCart = await tx.cart.findUnique({
      where: { userId },
      include: {
        restaurant: true,
        items: { include: { dish: true } },
      },
    });
    if (!dbCart || !dbCart.restaurant || dbCart.items.length === 0) {
      throw new AppError(400, 'CART_EMPTY', 'Your cart is empty.');
    }

    // Re-validate kitchen, city, diet & allergens against live DB state
    for (const item of dbCart.items) {
      assertDishSafetyForUser(item.dish, dbCart.restaurant, user);
    }

    const currentCartHash = computeCartHash({
      userId,
      restaurantId: dbCart.restaurant.id,
      items: dbCart.items.map((i) => ({
        dishId: i.dishId,
        quantity: i.quantity,
        price: i.dish.price,
      })),
    });

    if (currentCartHash !== confirmation.cartHash) {
      throw new AppError(
        409,
        'CART_MODIFIED',
        'Your cart or menu prices changed after preview. Please run preview_order again.',
      );
    }

    const itemsSnapshot: OrderItemSnapshot[] = dbCart.items.map((i) => {
      const safeName = sanitizeUntrustedText(i.dish.name, 100);
      return {
        dishId: i.dishId,
        name: safeName,
        quantity: i.quantity,
        unitPrice: i.dish.price,
        lineTotal: Number((i.dish.price * i.quantity).toFixed(2)),
        vegType: i.dish.vegType as VegType,
        jainFriendly: i.dish.jainFriendly,
        allergens: normalizeAllergenArray(i.dish.allergens),
        prepMinutes: i.dish.prepMinutes,
        imageUrl: getDishImageUrl(safeName, i.dishId, dbCart.restaurant!.cuisine),
      };
    });

    const subtotal = itemsSnapshot.reduce((s, i) => s + i.lineTotal, 0);
    const pricing = computeOrderTotals(subtotal);
    const requiresHighValue = confirmation.requiresHighValueConfirm || isHighValueOrder(pricing.totalAmount);

    if (requiresHighValue && !input.high_value_confirmed) {
      throw new AppError(
        400,
        'HIGH_VALUE_CONFIRMATION_REQUIRED',
        `Order total ₹${pricing.totalAmount} exceeds ₹2,000. Explicit high_value_confirmed: true is required to place this order.`,
        { totalAmount: pricing.totalAmount, threshold: 2000 },
      );
    }

    // Atomic single-use consumption preventing concurrent replay/duplicate orders
    const consumed = await tx.orderConfirmation.updateMany({
      where: {
        id: confirmation.id,
        userId,
        usedAt: null,
      },
      data: { usedAt: new Date() },
    });
    if (consumed.count !== 1) {
      throw new AppError(409, 'CONFIRMATION_ALREADY_USED', 'Confirmation token was already consumed by another request.');
    }

    const etaMinutes = calculateEtaMinutes(
      itemsSnapshot.map((i) => i.prepMinutes),
      { lat: dbCart.restaurant.lat, lng: dbCart.restaurant.lng },
      { lat: user.lat, lng: user.lng },
    );

    const paymentMethod = input.paymentMethod ?? 'UPI';
    const order = await tx.order.create({
      data: {
        userId,
        restaurantId: dbCart.restaurant.id,
        itemsJson: JSON.stringify(itemsSnapshot),
        totalAmount: pricing.totalAmount,
        status: 'PLACED',
        etaMinutes,
        manualOverride: false,
        source: input.source ?? 'MANUAL',
        paymentMethod,
        paymentStatus: paymentMethod === 'COD' ? 'PENDING' : 'PAID',
        transactionId: generateTransactionId(),
      },
      include: {
        restaurant: true,
        events: { orderBy: { createdAt: 'asc' } },
      },
    });

    const placedEvent = await tx.orderEvent.create({
      data: {
        orderId: order.id,
        status: 'PLACED',
        message: `Order placed via ${order.source} (${paymentMethod === 'COD' ? 'Cash on Delivery' : `Simulated ${paymentMethod} Paid`})`,
        metadataJson: JSON.stringify({ confirmationId: confirmation.id, totalAmount: pricing.totalAmount }),
      },
    });

    await tx.cartItem.deleteMany({ where: { cartId: dbCart.id } });
    await tx.cart.update({ where: { id: dbCart.id }, data: { restaurantId: null } });

    return {
      ...order,
      events: [placedEvent],
    };
  });

  emitOrderUpdate(createdOrder.id, userId, 'PLACED', { source: createdOrder.source });
  return mapOrder(createdOrder);
}

export async function listOrders(userId: string): Promise<OrderDTO[]> {
  await reconcileActiveOrders(userId);
  const rows = await prisma.order.findMany({
    where: { userId },
    include: {
      restaurant: true,
      events: { orderBy: { createdAt: 'asc' } },
      tickets: { orderBy: { createdAt: 'desc' } },
    },
    orderBy: { createdAt: 'desc' },
  });
  return rows.map((r) => mapOrder(r));
}

export async function getOrderById(userId: string, orderId: string, isAdmin = false): Promise<OrderDTO> {
  await reconcileOrderProgression(orderId);
  const row = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      restaurant: true,
      user: { select: { name: true, email: true } },
      events: { orderBy: { createdAt: 'asc' } },
      tickets: { orderBy: { createdAt: 'desc' } },
    },
  });
  if (!row) {
    throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found.');
  }
  if (!isAdmin && row.userId !== userId) {
    throw new AppError(403, 'FORBIDDEN', 'You do not have access to this order.');
  }
  return mapOrder(row);
}

export async function cancelOrder(userId: string, orderId: string, reason?: string): Promise<OrderDTO> {
  await reconcileOrderProgression(orderId);
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found.');
  if (order.userId !== userId) throw new AppError(403, 'FORBIDDEN', 'You can only cancel your own orders.');

  const status = order.status as OrderStatus;
  if (!CANCELLABLE_ORDER_STATUSES.includes(status)) {
    throw new AppError(
      400,
      'CANNOT_CANCEL',
      `Order cannot be cancelled once it is ${status}. Cancellation is allowed only before OUT_FOR_DELIVERY.`,
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.order.update({
      where: { id: orderId },
      data: {
        status: 'CANCELLED',
        paymentStatus: order.paymentStatus === 'PAID' ? 'REFUNDED' : order.paymentStatus,
      },
    });
    await tx.orderEvent.create({
      data: {
        orderId,
        status: 'CANCELLED',
        message: reason?.trim() ? `Order cancelled: ${reason.trim()}` : 'Order cancelled by customer',
        metadataJson: JSON.stringify({ refunded: order.paymentStatus === 'PAID' }),
      },
    });
  });

  emitOrderUpdate(orderId, userId, 'CANCELLED', { reason });
  return getOrderById(userId, orderId);
}

export async function createSupportTicket(userId: string, orderId: string, message: string): Promise<SupportTicketDTO> {
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found.');
  if (order.userId !== userId) throw new AppError(403, 'FORBIDDEN', 'You can only submit help requests for your own orders.');

  const ticket = await prisma.supportTicket.create({
    data: {
      orderId,
      userId,
      message: message.trim(),
      status: 'OPEN',
    },
  });

  return {
    id: ticket.id,
    orderId: ticket.orderId,
    userId: ticket.userId,
    message: ticket.message,
    status: ticket.status as SupportTicketDTO['status'],
    adminResponse: ticket.adminResponse,
    createdAt: ticket.createdAt.toISOString(),
    updatedAt: ticket.updatedAt.toISOString(),
  };
}

export async function listAllOrdersAdmin(): Promise<OrderDTO[]> {
  await reconcileActiveOrders();
  const rows = await prisma.order.findMany({
    include: {
      restaurant: true,
      user: { select: { name: true, email: true } },
      events: { orderBy: { createdAt: 'asc' } },
      tickets: { orderBy: { createdAt: 'desc' } },
    },
    orderBy: { createdAt: 'desc' },
    take: 150,
  });
  return rows.map((r) => mapOrder(r));
}

export async function listSupportTicketsAdmin(): Promise<SupportTicketDTO[]> {
  const rows = await prisma.supportTicket.findMany({
    include: {
      user: { select: { name: true, email: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 100,
  });

  return rows.map((t) => ({
    id: t.id,
    orderId: t.orderId,
    userId: t.userId,
    userName: t.user.name,
    userEmail: t.user.email,
    message: t.message,
    status: t.status as SupportTicketDTO['status'],
    adminResponse: t.adminResponse,
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
  }));
}

export async function updateSupportTicketAdmin(
  ticketId: string,
  input: { status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED'; adminResponse: string },
): Promise<SupportTicketDTO> {
  const existing = await prisma.supportTicket.findUnique({ where: { id: ticketId } });
  if (!existing) throw new AppError(404, 'TICKET_NOT_FOUND', 'Support ticket not found.');

  const updated = await prisma.supportTicket.update({
    where: { id: ticketId },
    data: {
      status: input.status,
      adminResponse: input.adminResponse.trim(),
    },
    include: { user: { select: { name: true, email: true } } },
  });

  return {
    id: updated.id,
    orderId: updated.orderId,
    userId: updated.userId,
    userName: updated.user.name,
    userEmail: updated.user.email,
    message: updated.message,
    status: updated.status as SupportTicketDTO['status'],
    adminResponse: updated.adminResponse,
    createdAt: updated.createdAt.toISOString(),
    updatedAt: updated.updatedAt.toISOString(),
  };
}
