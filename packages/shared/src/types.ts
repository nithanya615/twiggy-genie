import type { City, Diet, OrderStatus, PriceBand, SpiceLevel, VegType } from './constants.js';

export type UserRole = 'USER' | 'ADMIN';

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  city: City | string;
  address: string;
  lat: number;
  lng: number;
  diet: Diet;
  allergens: string[];
  defaultBudget: number;
  role: UserRole;
  createdAt: string;
}

export interface DishDTO {
  id: string;
  restaurantId: string;
  restaurantName?: string;
  restaurantCity?: string;
  restaurantCuisine?: string;
  restaurantIsOpen?: boolean;
  etaMinutes?: number;
  name: string;
  vegType: VegType;
  jainFriendly: boolean;
  spiceLevel: SpiceLevel;
  allergens: string[];
  price: number;
  prepMinutes: number;
  rating: number;
  imageUrl: string;
  isFavorite?: boolean;
  safetyStatus?: {
    dietAllowed: boolean;
    allergenConflict: boolean;
    conflicts: string[];
  };
}

export interface RestaurantDTO {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  description: string;
  lat: number;
  lng: number;
  distanceKm?: number;
  etaMinutes?: number;
  rating: number;
  openHours: string;
  isOpen: boolean;
  priceBand: PriceBand;
  imageUrl: string;
  matchingDishCount?: number;
  dishes?: DishDTO[];
}

export interface CartItemDTO {
  id: string;
  dishId: string;
  name: string;
  price: number;
  quantity: number;
  lineTotal: number;
  vegType: VegType;
  jainFriendly: boolean;
  spiceLevel: SpiceLevel;
  allergens: string[];
  prepMinutes: number;
  imageUrl: string;
}

export interface CartDTO {
  id: string | null;
  userId: string;
  restaurantId: string | null;
  restaurant: {
    id: string;
    name: string;
    city: string;
    cuisine: string;
    isOpen: boolean;
    openHours: string;
    rating: number;
    etaMinutes: number;
    distanceKm: number;
    imageUrl: string;
  } | null;
  items: CartItemDTO[];
  subtotal: number;
  deliveryFee: number;
  taxes: number;
  totalAmount: number;
  itemCount: number;
  etaMinutes: number;
  updatedAt: string | null;
}

export type PassportStatus = 'PASS' | 'WARN' | 'BLOCK';

export interface OrderPassportCheck {
  key: 'diet' | 'allergens' | 'budget' | 'availability' | 'confirmation' | 'high_value';
  label: string;
  status: PassportStatus;
  detail: string;
}

export interface OrderPassport {
  overallStatus: PassportStatus;
  checks: OrderPassportCheck[];
  requiresExplicitConfirmation: boolean;
  requiresHighValueConfirm: boolean;
  budgetLimit: number;
  crossContaminationNotice: string;
  validatedAt: string;
}

export interface OrderPreviewDTO {
  confirmationId: string;
  cartHash: string;
  restaurantId: string;
  restaurantName: string;
  city: string;
  items: CartItemDTO[];
  subtotal: number;
  deliveryFee: number;
  taxes: number;
  totalAmount: number;
  etaMinutes: number;
  requiresHighValueConfirm: boolean;
  expiresAt: string;
  passport: OrderPassport;
}

export interface OrderEventDTO {
  id: string;
  orderId: string;
  status: string;
  message: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export interface SupportTicketDTO {
  id: string;
  orderId: string;
  userId: string;
  userEmail?: string;
  userName?: string;
  message: string;
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';
  adminResponse: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface OrderItemSnapshot {
  dishId: string;
  name: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  vegType: VegType;
  jainFriendly: boolean;
  allergens: string[];
  prepMinutes: number;
  imageUrl?: string;
}

export interface OrderDTO {
  id: string;
  userId: string;
  userName?: string;
  userEmail?: string;
  restaurantId: string;
  restaurantName: string;
  restaurantCity: string;
  restaurantCuisine?: string;
  restaurantImageUrl?: string;
  items: OrderItemSnapshot[];
  subtotal: number;
  deliveryFee: number;
  taxes: number;
  totalAmount: number;
  status: OrderStatus;
  progress: number;
  etaMinutes: number;
  remainingMinutes: number;
  manualOverride: boolean;
  source: 'MANUAL' | 'GENIE' | 'MCP';
  paymentMethod: 'UPI' | 'CARD' | 'COD';
  paymentStatus: 'PAID' | 'PENDING' | 'REFUNDED';
  transactionId: string;
  canCancel: boolean;
  createdAt: string;
  updatedAt: string;
  events: OrderEventDTO[];
  supportTickets?: SupportTicketDTO[];
}

export interface ToolCallTrace {
  id: string;
  name: string;
  args: Record<string, unknown>;
  result: unknown;
  isError: boolean;
  durationMs: number;
  timestamp: string;
}

export interface ChatMessageDTO {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  mode?: 'live-llm' | 'demo-deterministic';
  provider?: string;
  model?: string;
  toolCalls?: ToolCallTrace[];
  dishCards?: DishDTO[];
  alternatives?: DishDTO[];
  orderPreview?: OrderPreviewDTO | null;
  orderCard?: OrderDTO | null;
  error?: string | null;
}

export interface ChatThreadDTO {
  id: string;
  userId: string;
  title: string;
  messages: ChatMessageDTO[];
  createdAt: string;
  updatedAt: string;
}

export interface OrderInsightsDTO {
  totalOrders: number;
  deliveredOrders: number;
  cancelledOrders: number;
  activeOrders: number;
  totalSpend: number;
  avgOrderValue: number;
  topCuisines: Array<{ cuisine: string; count: number }>;
  favoriteDishes: Array<{ id: string; name: string; restaurantName: string; price: number }>;
  lastOrder: {
    id: string;
    restaurantId: string;
    restaurantName: string;
    status: OrderStatus;
    totalAmount: number;
    items: OrderItemSnapshot[];
    createdAt: string;
  } | null;
}
