export type {
  CartDTO,
  CartItemDTO,
  ChatMessageDTO,
  ChatThreadDTO,
  DishDTO,
  OrderDTO,
  OrderEventDTO,
  OrderInsightsDTO,
  OrderPassport,
  OrderPassportCheck,
  OrderPreviewDTO,
  RestaurantDTO,
  SupportTicketDTO,
  ToolCallTrace,
  UserProfile,
} from '@twiggy/shared';

export interface NotificationItem {
  id: string;
  title: string;
  detail: string;
  timestamp: string;
  read: boolean;
  orderId?: string;
}

export interface AdminMetrics {
  totalOrders: number;
  activeOrders: number;
  deliveredOrders: number;
  totalRevenue: number;
  restaurants: number;
  dishes: number;
  customers: number;
}
