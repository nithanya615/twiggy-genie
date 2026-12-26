import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import type { Request, Response } from 'express';
import { z } from 'zod';
import {
  mcpAddToCartSchema,
  mcpCancelOrderSchema,
  mcpMenuSchema,
  mcpPlaceOrderSchema,
  mcpPreviewOrderSchema,
  mcpSearchSchema,
  mcpTrackOrderSchema,
  mcpUpdateCartItemSchema,
  mcpUpdateProfileSchema,
  type UserProfile,
} from '@twiggy/shared';
import { authenticateToken, extractTokenFromRequest } from '../services/auth.js';
import {
  addToCart,
  cancelOrder,
  clearCart,
  getCart,
  getOrderById,
  getProfile,
  getRestaurantMenu,
  listOrders,
  placeOrder,
  previewOrder,
  searchRestaurants,
  updateCartItem,
  updateProfile,
} from '../services/commerce.js';

function textContent(data: unknown, isError = false) {
  return {
    content: [
      {
        type: 'text' as const,
        text: typeof data === 'string' ? data : JSON.stringify(data, null, 2),
      },
    ],
    ...(isError ? { isError: true } : {}),
  };
}

export function createTwiggyMcpServer(user: UserProfile): McpServer {
  const server = new McpServer({
    name: 'twiggy-genie-mcp',
    version: '1.0.0',
  });

  // Resource: twiggy://profile
  server.resource(
    'profile',
    'twiggy://profile',
    { description: 'Authenticated user city, address, diet, allergens, and defaultBudget' },
    async (uri) => {
      const profile = await getProfile(user.id);
      return {
        contents: [
          {
            uri: uri.href,
            mimeType: 'application/json',
            text: JSON.stringify(
              {
                city: profile.city,
                address: profile.address,
                diet: profile.diet,
                allergens: profile.allergens,
                defaultBudget: profile.defaultBudget,
              },
              null,
              2,
            ),
          },
        ],
      };
    },
  );

  // 1. search_restaurants
  server.tool(
    'search_restaurants',
    'Search open restaurants and dishes filtered deterministically by diet, allergens, price, and ETA.',
    mcpSearchSchema.shape,
    async (args) => {
      try {
        const res = await searchRestaurants(user.id, { ...args, open_only: true });
        return textContent(res);
      } catch (err) {
        return textContent({ error: err instanceof Error ? err.message : 'Search failed' }, true);
      }
    },
  );

  // 2. get_menu
  server.tool(
    'get_menu',
    'Retrieve safe compatible menu items for a restaurant ID (e.g., R001).',
    mcpMenuSchema.shape,
    async (args) => {
      try {
        const res = await getRestaurantMenu(user.id, args.restaurant_id, {
          query: args.query,
          max_price: args.max_price,
        });
        return textContent(res);
      } catch (err) {
        return textContent({ error: err instanceof Error ? err.message : 'Failed to load menu' }, true);
      }
    },
  );

  // 3. add_to_cart
  server.tool(
    'add_to_cart',
    'Add a dish to the cart with strict diet, allergen, closed-kitchen, city, and budget enforcement.',
    mcpAddToCartSchema.shape,
    async (args) => {
      try {
        const cart = await addToCart(user.id, {
          dishId: args.dish_id,
          quantity: args.quantity,
          budgetLimit: args.budget_limit,
        });
        return textContent(cart);
      } catch (err) {
        return textContent({ error: err instanceof Error ? err.message : 'Add to cart rejected' }, true);
      }
    },
  );

  // 4. update_cart_item
  server.tool(
    'update_cart_item',
    'Update item quantity in cart (0 removes the item).',
    mcpUpdateCartItemSchema.shape,
    async (args) => {
      try {
        const cart = await updateCartItem(user.id, args.dish_id, {
          quantity: args.quantity,
          budgetLimit: args.budget_limit,
        });
        return textContent(cart);
      } catch (err) {
        return textContent({ error: err instanceof Error ? err.message : 'Update failed' }, true);
      }
    },
  );

  // 5. view_cart
  server.tool(
    'view_cart',
    'View current cart items, subtotal, delivery fee, taxes, total, and ETA.',
    {},
    async () => {
      try {
        return textContent(await getCart(user.id));
      } catch (err) {
        return textContent({ error: err instanceof Error ? err.message : 'Failed to load cart' }, true);
      }
    },
  );

  // 6. clear_cart
  server.tool(
    'clear_cart',
    'Remove all items from the user cart.',
    {},
    async () => {
      try {
        return textContent(await clearCart(user.id));
      } catch (err) {
        return textContent({ error: err instanceof Error ? err.message : 'Failed to clear cart' }, true);
      }
    },
  );

  // 7. preview_order
  server.tool(
    'preview_order',
    'Validate cart and issue a short-lived, single-use confirmation_id plus Genie Order Passport.',
    mcpPreviewOrderSchema.shape,
    async (args) => {
      try {
        const preview = await previewOrder(user.id, { budgetLimit: args.budget_limit });
        return textContent(preview);
      } catch (err) {
        return textContent({ error: err instanceof Error ? err.message : 'Preview blocked' }, true);
      }
    },
  );

  // 8. place_order
  server.tool(
    'place_order',
    'Place an order using an unused confirmation_id from preview_order. Requires high_value_confirmed: true if total > ₹2,000.',
    mcpPlaceOrderSchema.shape,
    async (args) => {
      try {
        const order = await placeOrder(user.id, {
          confirmation_id: args.confirmation_id,
          high_value_confirmed: args.high_value_confirmed,
          user_confirmed: true,
          paymentMethod: args.payment_method,
          source: 'MCP',
        });
        return textContent(order);
      } catch (err) {
        return textContent({ error: err instanceof Error ? err.message : 'Order rejected' }, true);
      }
    },
  );

  // 9. list_orders
  server.tool(
    'list_orders',
    'List orders for the authenticated user with live simulated progression.',
    {},
    async () => {
      try {
        return textContent(await listOrders(user.id));
      } catch (err) {
        return textContent({ error: err instanceof Error ? err.message : 'Failed to list orders' }, true);
      }
    },
  );

  // 10. track_order
  server.tool(
    'track_order',
    'Track status, ETA, and lifecycle events for a specific order ID.',
    mcpTrackOrderSchema.shape,
    async (args) => {
      try {
        return textContent(await getOrderById(user.id, args.order_id));
      } catch (err) {
        return textContent({ error: err instanceof Error ? err.message : 'Failed to track order' }, true);
      }
    },
  );

  // 11. cancel_order
  server.tool(
    'cancel_order',
    'Cancel an active order before it enters OUT_FOR_DELIVERY.',
    mcpCancelOrderSchema.shape,
    async (args) => {
      try {
        return textContent(await cancelOrder(user.id, args.order_id, args.reason));
      } catch (err) {
        return textContent({ error: err instanceof Error ? err.message : 'Cannot cancel order' }, true);
      }
    },
  );

  // 12. get_profile
  server.tool(
    'get_profile',
    'Get authenticated user preferences (city, address, diet, allergens, defaultBudget).',
    {},
    async () => {
      try {
        return textContent(await getProfile(user.id));
      } catch (err) {
        return textContent({ error: err instanceof Error ? err.message : 'Failed to load profile' }, true);
      }
    },
  );

  // 13. update_profile
  server.tool(
    'update_profile',
    'Update authenticated user city, address, diet, allergens, or defaultBudget.',
    mcpUpdateProfileSchema.shape,
    async (args) => {
      try {
        return textContent(await updateProfile(user.id, args));
      } catch (err) {
        return textContent({ error: err instanceof Error ? err.message : 'Failed to update profile' }, true);
      }
    },
  );

  // Unused import guard note: z kept for schema extensibility
  void z;

  return server;
}

export const MCP_TOOL_NAMES = [
  'search_restaurants',
  'get_menu',
  'add_to_cart',
  'update_cart_item',
  'view_cart',
  'clear_cart',
  'preview_order',
  'place_order',
  'list_orders',
  'track_order',
  'cancel_order',
  'get_profile',
  'update_profile',
] as const;

export async function handleMcpRequest(req: Request, res: Response): Promise<void> {
  const rawToken = extractTokenFromRequest(req);
  if (!rawToken) {
    const baseUrl = (process.env.MCP_BASE_URL || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
    res.setHeader(
      'WWW-Authenticate',
      `Bearer resource_metadata="${baseUrl}/.well-known/oauth-protected-resource"`,
    );
    res.status(401).json({
      jsonrpc: '2.0',
      error: { code: -32001, message: 'Authentication required. Provide a valid twg_ token or connect via OAuth 2.1.' },
      id: null,
    });
    return;
  }

  const user = await authenticateToken(rawToken);
  if (!user) {
    res.status(401).json({
      jsonrpc: '2.0',
      error: { code: -32001, message: 'Invalid or expired twg_ authentication token.' },
      id: null,
    });
    return;
  }

  if (req.method === 'DELETE') {
    // Stateless transport has no long-lived session to delete
    res.status(204).end();
    return;
  }

  if (req.method === 'GET') {
    // Stateless Streamable HTTP server returns 405 for standalone SSE GET per MCP spec
    res.status(405).json({
      jsonrpc: '2.0',
      error: { code: -32000, message: 'Method not allowed in stateless Streamable HTTP mode. Use POST /mcp.' },
      id: null,
    });
    return;
  }

  const server = createTwiggyMcpServer(user);
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });

  res.on('close', () => {
    void transport.close().catch(() => undefined);
    void server.close().catch(() => undefined);
  });

  try {
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (err) {
    if (!res.headersSent) {
      res.status(500).json({
        jsonrpc: '2.0',
        error: { code: -32603, message: err instanceof Error ? err.message : 'Internal MCP error' },
        id: null,
      });
    }
  }
}
