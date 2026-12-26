import type {
  CartDTO,
  ChatMessageDTO,
  ChatThreadDTO,
  DishDTO,
  OrderDTO,
  OrderInsightsDTO,
  OrderPreviewDTO,
  RestaurantDTO,
  SupportTicketDTO,
  ToolCallTrace,
  UserProfile,
} from '@/types/twiggy';
import type { AdminMetrics } from '@/types/twiggy';

const TOKEN_KEY = 'twiggy_genie_token';
const USER_KEY = 'twiggy_genie_user';

export function getApiBaseUrl(): string {
  if (typeof window !== 'undefined') {
    const envUrl = process.env.NEXT_PUBLIC_API_URL?.trim();
    if (envUrl) return envUrl.replace(/\/+$/, '');
    // Same-origin fallback on Vercel deployments
    if (window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
      return window.location.origin;
    }
    return 'http://localhost:4000';
  }
  return (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000').replace(/\/+$/, '');
}

export function getStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function getStoredUser(): UserProfile | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as UserProfile) : null;
  } catch {
    return null;
  }
}

export function saveSession(token: string, user: UserProfile): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(TOKEN_KEY, token);
  window.localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearSession(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(USER_KEY);
}

export class ApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((init.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${getApiBaseUrl()}${path}`, {
    ...init,
    headers,
  });

  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new ApiError(
      res.status,
      String(data.error || 'REQUEST_FAILED'),
      String(data.message || `Request failed (${res.status})`),
    );
  }
  return data as T;
}

export const api = {
  health: () =>
    apiFetch<{
      ok: boolean;
      database: string;
      catalog: { restaurants: number; dishes: number };
      ai: { mode: string; providers: Array<{ provider: string; model: string }> };
      mcp: { tools: number; resource: string; transport: string };
      simulatorEnabled: boolean;
    }>('/api/health'),

  signup: (payload: {
    email: string;
    password: string;
    name: string;
    city: string;
    diet: string;
    allergens: string[];
    defaultBudget: number;
  }) =>
    apiFetch<{ user: UserProfile; token: string }>('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (email: string, password: string) =>
    apiFetch<{ user: UserProfile; token: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  getProfile: () => apiFetch<{ user: UserProfile }>('/api/profile'),
  updateProfile: (patch: Partial<UserProfile>) =>
    apiFetch<{ user: UserProfile }>('/api/profile', {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),

  getFavorites: () => apiFetch<{ favorites: DishDTO[] }>('/api/favorites'),
  toggleFavorite: (dishId: string) =>
    apiFetch<{ dishId: string; isFavorite: boolean }>(`/api/favorites/${encodeURIComponent(dishId)}`, {
      method: 'PUT',
    }),

  getInsights: () => apiFetch<{ insights: OrderInsightsDTO }>('/api/insights'),

  searchRestaurants: (params: Record<string, string | number | boolean | undefined>) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== '') sp.set(k, String(v));
    }
    return apiFetch<{
      city: string;
      dietApplied: string;
      allergensApplied: string[];
      total: number;
      page: number;
      limit: number;
      restaurants: RestaurantDTO[];
      topDishes: DishDTO[];
    }>(`/api/restaurants?${sp.toString()}`);
  },

  getMenu: (restaurantId: string, includeIncompatible = true) =>
    apiFetch<{ restaurant: RestaurantDTO; dishes: DishDTO[] }>(
      `/api/restaurants/${encodeURIComponent(restaurantId)}/menu?include_incompatible=${includeIncompatible}`,
    ),

  getCart: () => apiFetch<{ cart: CartDTO }>('/api/cart'),
  addToCart: (dishId: string, quantity = 1, budgetLimit?: number) =>
    apiFetch<{ cart: CartDTO }>('/api/cart/items', {
      method: 'POST',
      body: JSON.stringify({ dishId, quantity, ...(budgetLimit ? { budgetLimit } : {}) }),
    }),
  updateCartItem: (dishId: string, quantity: number, budgetLimit?: number) =>
    apiFetch<{ cart: CartDTO }>(`/api/cart/items/${encodeURIComponent(dishId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ quantity, ...(budgetLimit ? { budgetLimit } : {}) }),
    }),
  clearCart: () => apiFetch<{ cart: CartDTO }>('/api/cart', { method: 'DELETE' }),

  previewOrder: (budgetLimit?: number, explicitBudgetOverride?: boolean) =>
    apiFetch<{ preview: OrderPreviewDTO }>('/api/orders/preview', {
      method: 'POST',
      body: JSON.stringify({ budgetLimit, explicitBudgetOverride }),
    }),
  placeOrder: (payload: {
    confirmation_id: string;
    high_value_confirmed?: boolean;
    paymentMethod: 'UPI' | 'CARD' | 'COD';
    source?: 'MANUAL' | 'GENIE' | 'MCP';
  }) =>
    apiFetch<{ order: OrderDTO }>('/api/orders', {
      method: 'POST',
      body: JSON.stringify({ ...payload, user_confirmed: true }),
    }),

  listOrders: () => apiFetch<{ orders: OrderDTO[] }>('/api/orders'),
  getOrder: (id: string) => apiFetch<{ order: OrderDTO }>(`/api/orders/${encodeURIComponent(id)}`),
  cancelOrder: (id: string, reason?: string) =>
    apiFetch<{ order: OrderDTO }>(`/api/orders/${encodeURIComponent(id)}/cancel`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),
  submitHelp: (id: string, message: string) =>
    apiFetch<{ ticket: SupportTicketDTO }>(`/api/orders/${encodeURIComponent(id)}/help`, {
      method: 'POST',
      body: JSON.stringify({ message }),
    }),

  listChats: () => apiFetch<{ threads: ChatThreadDTO[] }>('/api/chats'),
  createChat: (title = 'New chat with Genie') =>
    apiFetch<{ thread: ChatThreadDTO }>('/api/chats', {
      method: 'POST',
      body: JSON.stringify({ title }),
    }),
  renameChat: (id: string, title: string) =>
    apiFetch<{ thread: ChatThreadDTO }>(`/api/chats/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ title }),
    }),
  deleteChat: (id: string) =>
    apiFetch<{ deleted: boolean }>(`/api/chats/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  async streamChat(
    payload: {
      threadId?: string;
      message: string;
      context?: { restaurantId?: string; explicitUserApproval?: boolean; confirmationId?: string };
    },
    handlers: {
      onStart?: (threadId: string) => void;
      onToken?: (delta: string) => void;
      onTool?: (trace: ToolCallTrace) => void;
      onDone?: (threadId: string, message: ChatMessageDTO) => void;
      signal?: AbortSignal;
    },
  ): Promise<void> {
    const token = getStoredToken();
    const res = await fetch(`${getApiBaseUrl()}/api/chat/stream`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(payload),
      signal: handlers.signal,
    });

    if (!res.ok || !res.body) {
      const data = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
      throw new ApiError(res.status, data.error || 'STREAM_FAILED', data.message || 'Streaming chat failed.');
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const events = buffer.split('\n\n');
      buffer = events.pop() ?? '';

      for (const rawEvent of events) {
        let eventName = 'message';
        let dataStr = '';
        for (const line of rawEvent.split('\n')) {
          if (line.startsWith('event:')) eventName = line.slice(6).trim();
          else if (line.startsWith('data:')) dataStr += line.slice(5).trim();
        }
        if (!dataStr) continue;
        try {
          const parsed = JSON.parse(dataStr) as Record<string, unknown>;
          if (eventName === 'start' && typeof parsed.threadId === 'string') {
            handlers.onStart?.(parsed.threadId);
          } else if (eventName === 'token' && typeof parsed.delta === 'string') {
            handlers.onToken?.(parsed.delta);
          } else if (eventName === 'tool') {
            handlers.onTool?.(parsed as unknown as ToolCallTrace);
          } else if (eventName === 'done') {
            handlers.onDone?.(String(parsed.threadId), parsed.message as ChatMessageDTO);
          }
        } catch {
          // Ignore malformed chunk
        }
      }
    }
  },

  // Admin
  adminGetSettings: () => apiFetch<{ simulatorEnabled: boolean }>('/api/admin/settings'),
  adminSetSettings: (simulatorEnabled: boolean) =>
    apiFetch<{ simulatorEnabled: boolean }>('/api/admin/settings', {
      method: 'POST',
      body: JSON.stringify({ simulatorEnabled }),
    }),
  adminListOrders: () =>
    apiFetch<{ orders: OrderDTO[]; metrics: AdminMetrics }>('/api/admin/orders'),
  adminAdvanceOrder: (orderId: string, status: string, note?: string) =>
    apiFetch<{ order: OrderDTO }>(`/api/admin/orders/${encodeURIComponent(orderId)}/status`, {
      method: 'POST',
      body: JSON.stringify({ status, note }),
    }),
  adminListSupport: () => apiFetch<{ tickets: SupportTicketDTO[] }>('/api/admin/support'),
  adminUpdateSupport: (ticketId: string, status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED', adminResponse: string) =>
    apiFetch<{ ticket: SupportTicketDTO }>(`/api/admin/support/${encodeURIComponent(ticketId)}`, {
      method: 'POST',
      body: JSON.stringify({ status, adminResponse }),
    }),
};
