import 'dotenv/config';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import {
  addCartItemSchema,
  adminOrderStatusSchema,
  adminSettingsSchema,
  adminSupportUpdateSchema,
  cancelOrderSchema,
  chatRequestSchema,
  createChatSchema,
  evalTokenSchema,
  loginSchema,
  placeOrderSchema,
  previewOrderSchema,
  profileUpdateSchema,
  searchRestaurantsSchema,
  signupSchema,
  supportTicketSchema,
  updateCartItemSchema,
  updateChatSchema,
  type ChatMessageDTO,
  type ChatThreadDTO,
} from '@twiggy/shared';
import { buildCandidateModels, runGenieAgent } from './agent/genie.js';
import { prisma } from './db.js';
import { AppError, isAppError } from './errors.js';
import { createOAuthRouter } from './mcp/oauth.js';
import { handleMcpRequest, MCP_TOOL_NAMES } from './mcp/server.js';
import {
  createEvalUserAndToken,
  loginUser,
  requireAdmin,
  requireAuth,
  signupUser,
} from './services/auth.js';
import {
  addToCart,
  cancelOrder,
  clearCart,
  createSupportTicket,
  getCart,
  getFavorites,
  getOrderById,
  getProfile,
  getRestaurantMenu,
  listAllOrdersAdmin,
  listOrders,
  listSupportTicketsAdmin,
  placeOrder,
  previewOrder,
  searchRestaurants,
  toggleFavoriteDish,
  updateCartItem,
  updateProfile,
  updateSupportTicketAdmin,
} from './services/commerce.js';
import { getOrderInsights } from './services/orderInsights.js';
import {
  isSimulatorEnabled,
  manuallyAdvanceOrder,
  orderEvents,
  reconcileActiveOrders,
  setSimulatorEnabled,
} from './services/simulator.js';

function mapChatThread(row: {
  id: string;
  userId: string;
  title: string;
  messagesJson: string;
  createdAt: Date;
  updatedAt: Date;
}): ChatThreadDTO {
  let messages: ChatMessageDTO[] = [];
  try {
    const parsed = JSON.parse(row.messagesJson);
    if (Array.isArray(parsed)) messages = parsed as ChatMessageDTO[];
  } catch {
    messages = [];
  }
  return {
    id: row.id,
    userId: row.userId,
    title: row.title,
    messages,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function asyncHandler(fn: (req: Request, res: Response, next: NextFunction) => Promise<void>) {
  return (req: Request, res: Response, next: NextFunction) => {
    void fn(req, res, next).catch(next);
  };
}

function sendSse(res: Response, event: string, data: unknown): void {
  res.write(`event: ${event}\n`);
  res.write(`data: ${JSON.stringify(data)}\n\n`);
}

export function createApp(): express.Express {
  const app = express();
  app.set('trust proxy', 1);

  const allowedOrigins = (process.env.CORS_ORIGINS || 'http://localhost:3000,http://127.0.0.1:3000')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  app.use(
    cors({
      origin(origin, cb) {
        if (!origin || allowedOrigins.includes('*') || allowedOrigins.includes(origin) || origin.endsWith('.vercel.app')) {
          cb(null, true);
          return;
        }
        cb(null, false);
      },
      credentials: true,
      exposedHeaders: ['Mcp-Session-Id'],
    }),
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Serve brand images for /oauth/authorize when running server standalone on port 4000
  const publicDir = resolve(import.meta.dirname, '..', '..', 'web', 'public');
  if (existsSync(publicDir)) {
    app.get('/login-bg.jpg', (_req, res) => {
      const p = resolve(publicDir, 'login-bg.jpg');
      if (existsSync(p)) res.sendFile(p);
      else res.status(404).end();
    });
    app.get('/logo.png', (_req, res) => {
      const p = resolve(publicDir, 'logo.png');
      if (existsSync(p)) res.sendFile(p);
      else res.status(404).end();
    });
  }

  // Rate limiters
  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: process.env.NODE_ENV === 'test' ? 1000 : 80,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'RATE_LIMITED', message: 'Too many authentication requests. Please wait a moment.' },
  });
  const evalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: process.env.NODE_ENV === 'test' ? 1000 : 60,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'RATE_LIMITED', message: 'Eval token rate limit exceeded.' },
  });
  const chatLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: process.env.NODE_ENV === 'test' ? 500 : 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'RATE_LIMITED', message: 'Chat rate limit exceeded. Slow down slightly.' },
  });

  // OAuth 2.1 + PKCE discovery and authorization routes
  app.use(createOAuthRouter());

  // Stateless Streamable HTTP MCP Server
  app.all('/mcp', asyncHandler(handleMcpRequest));
  app.all('/mcp/:token', asyncHandler(handleMcpRequest));

  // ── Health ───────────────────────────────────────────────────────────────────
  app.get(
    '/api/health',
    asyncHandler(async (_req, res) => {
      const [restaurants, dishes] = await Promise.all([
        prisma.restaurant.count(),
        prisma.dish.count(),
      ]);
      const candidates = buildCandidateModels();
      const simEnabled = await isSimulatorEnabled();
      res.json({
        ok: true,
        service: 'twiggy-genie-server',
        database: (process.env.DATABASE_URL || 'file:./dev.db').startsWith('file:') ? 'sqlite' : 'postgresql',
        catalog: { restaurants, dishes },
        ai: {
          mode: candidates.length > 0 ? 'live-llm' : 'demo-deterministic',
          providers: candidates.map((c) => ({ provider: c.provider, model: c.modelId })),
        },
        mcp: {
          tools: MCP_TOOL_NAMES.length,
          resource: 'twiggy://profile',
          transport: 'streamable-http-stateless',
        },
        simulatorEnabled: simEnabled,
        timestamp: new Date().toISOString(),
      });
    }),
  );

  // ── Isolated Eval Token Issuance (Environment-Gated) ─────────────────────────
  app.post(
    '/api/eval/token',
    evalLimiter,
    asyncHandler(async (req, res) => {
      const isProd = process.env.NODE_ENV === 'production';
      const evalEnabled = process.env.TWIGGY_ENABLE_EVAL_TOKEN === 'true' || !isProd;
      if (!evalEnabled) {
        throw new AppError(403, 'EVAL_DISABLED', 'Eval token issuance is disabled in production.');
      }

      const requiredSecret = process.env.TWIGGY_EVAL_SECRET?.trim();
      if (requiredSecret && req.headers['x-eval-secret'] !== requiredSecret) {
        throw new AppError(403, 'INVALID_EVAL_SECRET', 'Valid x-eval-secret header required.');
      }

      const parsed = evalTokenSchema.parse(req.body ?? {});
      const created = await createEvalUserAndToken(parsed);
      res.status(201).json(created);
    }),
  );

  // ── Auth ─────────────────────────────────────────────────────────────────────
  app.post(
    '/api/auth/signup',
    authLimiter,
    asyncHandler(async (req, res) => {
      const parsed = signupSchema.parse(req.body);
      const result = await signupUser(parsed);
      res.status(201).json(result);
    }),
  );

  app.post(
    '/api/auth/login',
    authLimiter,
    asyncHandler(async (req, res) => {
      const parsed = loginSchema.parse(req.body);
      const result = await loginUser(parsed.email, parsed.password);
      res.json(result);
    }),
  );

  // ── Profile & Favorites ──────────────────────────────────────────────────────
  app.get(
    '/api/profile',
    requireAuth,
    asyncHandler(async (req, res) => {
      res.json({ user: await getProfile(req.user!.id) });
    }),
  );

  app.put(
    '/api/profile',
    requireAuth,
    asyncHandler(async (req, res) => {
      const patch = profileUpdateSchema.parse(req.body);
      const user = await updateProfile(req.user!.id, patch);
      res.json({ user });
    }),
  );

  app.get(
    '/api/favorites',
    requireAuth,
    asyncHandler(async (req, res) => {
      res.json({ favorites: await getFavorites(req.user!.id) });
    }),
  );

  app.put(
    '/api/favorites/:dishId',
    requireAuth,
    asyncHandler(async (req, res) => {
      const result = await toggleFavoriteDish(req.user!.id, String(req.params.dishId));
      res.json(result);
    }),
  );

  app.get(
    '/api/insights',
    requireAuth,
    asyncHandler(async (req, res) => {
      res.json({ insights: await getOrderInsights(req.user!.id) });
    }),
  );

  // ── Discovery & Menu ─────────────────────────────────────────────────────────
  app.get(
    '/api/restaurants',
    requireAuth,
    asyncHandler(async (req, res) => {
      const q = searchRestaurantsSchema.parse({
        ...req.query,
        allergens: typeof req.query.allergens === 'string'
          ? req.query.allergens.split(',').filter(Boolean)
          : Array.isArray(req.query.allergens)
            ? req.query.allergens
            : undefined,
      });
      const results = await searchRestaurants(req.user!.id, q);
      res.json(results);
    }),
  );

  app.get(
    '/api/restaurants/:id/menu',
    requireAuth,
    asyncHandler(async (req, res) => {
      const maxPrice = req.query.max_price ? Number(req.query.max_price) : undefined;
      const includeIncompatible = req.query.include_incompatible === 'true';
      const query = typeof req.query.query === 'string' ? req.query.query : undefined;
      const result = await getRestaurantMenu(req.user!.id, String(req.params.id), {
        query,
        max_price: Number.isFinite(maxPrice) ? maxPrice : undefined,
        includeIncompatible,
      });
      res.json(result);
    }),
  );

  // ── Cart ─────────────────────────────────────────────────────────────────────
  app.get(
    '/api/cart',
    requireAuth,
    asyncHandler(async (req, res) => {
      res.json({ cart: await getCart(req.user!.id) });
    }),
  );

  app.post(
    '/api/cart/items',
    requireAuth,
    asyncHandler(async (req, res) => {
      const parsed = addCartItemSchema.parse(req.body);
      const cart = await addToCart(req.user!.id, parsed);
      res.status(201).json({ cart });
    }),
  );

  app.patch(
    '/api/cart/items/:dishId',
    requireAuth,
    asyncHandler(async (req, res) => {
      const parsed = updateCartItemSchema.parse(req.body);
      const cart = await updateCartItem(req.user!.id, String(req.params.dishId), parsed);
      res.json({ cart });
    }),
  );

  app.delete(
    '/api/cart',
    requireAuth,
    asyncHandler(async (req, res) => {
      res.json({ cart: await clearCart(req.user!.id) });
    }),
  );

  // ── Orders & SSE ─────────────────────────────────────────────────────────────
  app.get(
    '/api/orders/stream',
    requireAuth,
    asyncHandler(async (req, res) => {
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();

      const userId = req.user!.id;
      sendSse(res, 'connected', { userId, timestamp: new Date().toISOString() });

      const onEvent = (payload: unknown) => {
        sendSse(res, 'order_update', payload);
      };
      orderEvents.on(`user:${userId}`, onEvent);

      const heartbeat = setInterval(() => {
        void reconcileActiveOrders(userId).catch(() => undefined);
        sendSse(res, 'ping', { timestamp: new Date().toISOString() });
      }, 15_000);

      req.on('close', () => {
        clearInterval(heartbeat);
        orderEvents.off(`user:${userId}`, onEvent);
      });
    }),
  );

  app.get(
    '/api/orders',
    requireAuth,
    asyncHandler(async (req, res) => {
      res.json({ orders: await listOrders(req.user!.id) });
    }),
  );

  app.post(
    '/api/orders/preview',
    requireAuth,
    asyncHandler(async (req, res) => {
      const parsed = previewOrderSchema.parse(req.body ?? {});
      const preview = await previewOrder(req.user!.id, parsed);
      res.json({ preview });
    }),
  );

  app.post(
    '/api/orders',
    requireAuth,
    asyncHandler(async (req, res) => {
      const parsed = placeOrderSchema.parse(req.body);
      const order = await placeOrder(req.user!.id, parsed);
      res.status(201).json({ order });
    }),
  );

  app.get(
    '/api/orders/:id',
    requireAuth,
    asyncHandler(async (req, res) => {
      const order = await getOrderById(req.user!.id, String(req.params.id), req.user!.role === 'ADMIN');
      res.json({ order });
    }),
  );

  app.post(
    '/api/orders/:id/cancel',
    requireAuth,
    asyncHandler(async (req, res) => {
      const parsed = cancelOrderSchema.parse(req.body ?? {});
      const order = await cancelOrder(req.user!.id, String(req.params.id), parsed.reason);
      res.json({ order });
    }),
  );

  app.post(
    '/api/orders/:id/help',
    requireAuth,
    asyncHandler(async (req, res) => {
      const parsed = supportTicketSchema.parse(req.body);
      const ticket = await createSupportTicket(req.user!.id, String(req.params.id), parsed.message);
      res.status(201).json({ ticket });
    }),
  );

  // ── Chat Threads & Genie AI ──────────────────────────────────────────────────
  app.get(
    '/api/chats',
    requireAuth,
    asyncHandler(async (req, res) => {
      const rows = await prisma.chatThread.findMany({
        where: { userId: req.user!.id },
        orderBy: { updatedAt: 'desc' },
      });
      res.json({ threads: rows.map(mapChatThread) });
    }),
  );

  app.post(
    '/api/chats',
    requireAuth,
    asyncHandler(async (req, res) => {
      const parsed = createChatSchema.parse(req.body ?? {});
      const row = await prisma.chatThread.create({
        data: {
          userId: req.user!.id,
          title: parsed.title,
          messagesJson: '[]',
        },
      });
      res.status(201).json({ thread: mapChatThread(row) });
    }),
  );

  app.patch(
    '/api/chats/:id',
    requireAuth,
    asyncHandler(async (req, res) => {
      const parsed = updateChatSchema.parse(req.body);
      const existing = await prisma.chatThread.findUnique({ where: { id: String(req.params.id) } });
      if (!existing || existing.userId !== req.user!.id) {
        throw new AppError(404, 'THREAD_NOT_FOUND', 'Chat thread not found.');
      }
      const updated = await prisma.chatThread.update({
        where: { id: existing.id },
        data: { title: parsed.title },
      });
      res.json({ thread: mapChatThread(updated) });
    }),
  );

  app.delete(
    '/api/chats/:id',
    requireAuth,
    asyncHandler(async (req, res) => {
      const existing = await prisma.chatThread.findUnique({ where: { id: String(req.params.id) } });
      if (!existing || existing.userId !== req.user!.id) {
        throw new AppError(404, 'THREAD_NOT_FOUND', 'Chat thread not found.');
      }
      await prisma.chatThread.delete({ where: { id: existing.id } });
      res.json({ deleted: true, id: existing.id });
    }),
  );

  async function ensureThread(userId: string, threadId: string | undefined, seedMessage: string) {
    if (threadId) {
      const found = await prisma.chatThread.findUnique({ where: { id: threadId } });
      if (!found || found.userId !== userId) {
        throw new AppError(404, 'THREAD_NOT_FOUND', 'Chat thread not found.');
      }
      return found;
    }
    return prisma.chatThread.create({
      data: {
        userId,
        title: seedMessage.slice(0, 48).trim() || 'New chat with Genie',
        messagesJson: '[]',
      },
    });
  }

  app.post(
    '/api/chat',
    requireAuth,
    chatLimiter,
    asyncHandler(async (req, res) => {
      const parsed = chatRequestSchema.parse(req.body);
      const thread = await ensureThread(req.user!.id, parsed.threadId, parsed.message);
      const existingMessages = mapChatThread(thread).messages;

      const userMsg: ChatMessageDTO = {
        id: `usr_${Date.now()}`,
        role: 'user',
        content: parsed.message,
        createdAt: new Date().toISOString(),
      };

      const agentRes = await runGenieAgent({
        userId: req.user!.id,
        message: parsed.message,
        history: existingMessages.map((m) => ({ role: m.role, content: m.content })),
        restaurantId: parsed.context?.restaurantId,
        explicitUserApproval: parsed.context?.explicitUserApproval,
        confirmationId: parsed.context?.confirmationId,
      });

      const updatedMessages = [...existingMessages, userMsg, agentRes.message];
      const nextTitle =
        existingMessages.length === 0 ? parsed.message.slice(0, 50).trim() : thread.title;

      await prisma.chatThread.update({
        where: { id: thread.id },
        data: {
          title: nextTitle,
          messagesJson: JSON.stringify(updatedMessages),
        },
      });

      res.json({
        threadId: thread.id,
        message: agentRes.message,
      });
    }),
  );

  app.post(
    '/api/chat/stream',
    requireAuth,
    chatLimiter,
    asyncHandler(async (req, res) => {
      const parsed = chatRequestSchema.parse(req.body);
      const thread = await ensureThread(req.user!.id, parsed.threadId, parsed.message);
      const existingMessages = mapChatThread(thread).messages;

      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();

      sendSse(res, 'start', { threadId: thread.id });

      const userMsg: ChatMessageDTO = {
        id: `usr_${Date.now()}`,
        role: 'user',
        content: parsed.message,
        createdAt: new Date().toISOString(),
      };

      const agentRes = await runGenieAgent({
        userId: req.user!.id,
        message: parsed.message,
        history: existingMessages.map((m) => ({ role: m.role, content: m.content })),
        restaurantId: parsed.context?.restaurantId,
        explicitUserApproval: parsed.context?.explicitUserApproval,
        confirmationId: parsed.context?.confirmationId,
        onToken(delta) {
          sendSse(res, 'token', { delta });
        },
        onToolTrace(trace) {
          sendSse(res, 'tool', trace);
        },
      });

      const updatedMessages = [...existingMessages, userMsg, agentRes.message];
      const nextTitle =
        existingMessages.length === 0 ? parsed.message.slice(0, 50).trim() : thread.title;

      await prisma.chatThread.update({
        where: { id: thread.id },
        data: {
          title: nextTitle,
          messagesJson: JSON.stringify(updatedMessages),
        },
      });

      sendSse(res, 'done', { threadId: thread.id, message: agentRes.message });
      res.end();
    }),
  );

  // ── Admin Console Endpoints (ADMIN role required) ────────────────────────────
  app.get(
    '/api/admin/settings',
    requireAuth,
    requireAdmin,
    asyncHandler(async (_req, res) => {
      res.json({ simulatorEnabled: await isSimulatorEnabled() });
    }),
  );

  app.post(
    '/api/admin/settings',
    requireAuth,
    requireAdmin,
    asyncHandler(async (req, res) => {
      const parsed = adminSettingsSchema.parse(req.body);
      const simulatorEnabled = await setSimulatorEnabled(parsed.simulatorEnabled);
      res.json({ simulatorEnabled });
    }),
  );

  app.get(
    '/api/admin/orders/stream',
    requireAuth,
    requireAdmin,
    asyncHandler(async (req, res) => {
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();

      sendSse(res, 'connected', { admin: true, timestamp: new Date().toISOString() });

      const onOrder = (payload: unknown) => sendSse(res, 'order_update', payload);
      const onSim = (payload: unknown) => sendSse(res, 'simulator_toggle', payload);
      orderEvents.on('order_update', onOrder);
      orderEvents.on('simulator_toggle', onSim);

      const heartbeat = setInterval(() => {
        void reconcileActiveOrders().catch(() => undefined);
        sendSse(res, 'ping', { timestamp: new Date().toISOString() });
      }, 15_000);

      req.on('close', () => {
        clearInterval(heartbeat);
        orderEvents.off('order_update', onOrder);
        orderEvents.off('simulator_toggle', onSim);
      });
    }),
  );

  app.get(
    '/api/admin/orders',
    requireAuth,
    requireAdmin,
    asyncHandler(async (_req, res) => {
      const [orders, restaurantCount, dishCount, userCount] = await Promise.all([
        listAllOrdersAdmin(),
        prisma.restaurant.count(),
        prisma.dish.count(),
        prisma.user.count({ where: { role: 'USER' } }),
      ]);
      res.json({
        orders,
        metrics: {
          totalOrders: orders.length,
          activeOrders: orders.filter((o) => !['DELIVERED', 'CANCELLED'].includes(o.status)).length,
          deliveredOrders: orders.filter((o) => o.status === 'DELIVERED').length,
          totalRevenue: Number(
            orders
              .filter((o) => o.status !== 'CANCELLED')
              .reduce((s, o) => s + o.totalAmount, 0)
              .toFixed(2),
          ),
          restaurants: restaurantCount,
          dishes: dishCount,
          customers: userCount,
        },
      });
    }),
  );

  app.post(
    '/api/admin/orders/:id/status',
    requireAuth,
    requireAdmin,
    asyncHandler(async (req, res) => {
      const parsed = adminOrderStatusSchema.parse(req.body);
      await manuallyAdvanceOrder(String(req.params.id), parsed.status, parsed.note);
      const order = await getOrderById(req.user!.id, String(req.params.id), true);
      res.json({ order });
    }),
  );

  app.get(
    '/api/admin/support',
    requireAuth,
    requireAdmin,
    asyncHandler(async (_req, res) => {
      res.json({ tickets: await listSupportTicketsAdmin() });
    }),
  );

  app.post(
    '/api/admin/support/:id',
    requireAuth,
    requireAdmin,
    asyncHandler(async (req, res) => {
      const parsed = adminSupportUpdateSchema.parse(req.body);
      const ticket = await updateSupportTicketAdmin(String(req.params.id), parsed);
      res.json({ ticket });
    }),
  );

  // ── 404 & Central Error Handler ──────────────────────────────────────────────
  app.use((_req, res) => {
    res.status(404).json({ error: 'NOT_FOUND', message: 'Route not found.' });
  });

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (isAppError(err)) {
      res.status(err.statusCode).json({
        error: err.code,
        message: err.message,
        ...(err.details !== undefined ? { details: err.details } : {}),
      });
      return;
    }
    if (err && typeof err === 'object' && 'name' in err && err.name === 'ZodError') {
      const zodErr = err as { issues?: Array<{ path: (string | number)[]; message: string }> };
      res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: zodErr.issues?.map((i) => `${i.path.join('.') || 'body'}: ${i.message}`).join('; ') || 'Invalid request payload.',
        details: zodErr.issues,
      });
      return;
    }
    const msg = err instanceof Error ? err.message : 'Internal server error.';
    if (process.env.NODE_ENV !== 'test') {
      console.error('[server-error]', msg);
    }
    res.status(500).json({ error: 'INTERNAL_ERROR', message: 'An unexpected server error occurred.' });
  });

  return app;
}
