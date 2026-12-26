import { z } from 'zod';
import { CITIES, DIETS, ORDER_STATUSES } from './constants.js';

export const citySchema = z.enum(CITIES);
export const dietSchema = z.enum(DIETS);
export const orderStatusSchema = z.enum(ORDER_STATUSES);

export const signupSchema = z.object({
  email: z.string().trim().email().max(160),
  password: z.string().min(8).max(128),
  name: z.string().trim().min(1).max(80),
  city: citySchema.default('Bengaluru'),
  address: z.string().trim().min(2).max(200).optional(),
  diet: dietSchema.default('veg'),
  allergens: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
  defaultBudget: z.number().int().min(100).max(50000).default(500),
});

export const loginSchema = z.object({
  email: z.string().trim().email().max(160),
  password: z.string().min(1).max(128),
});

export const profileUpdateSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  city: citySchema.optional(),
  address: z.string().trim().min(2).max(200).optional(),
  lat: z.number().finite().min(-90).max(90).optional(),
  lng: z.number().finite().min(-180).max(180).optional(),
  diet: dietSchema.optional(),
  allergens: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
  defaultBudget: z.number().int().min(50).max(50000).optional(),
});

export const evalTokenSchema = z.object({
  diet: dietSchema.default('veg'),
  allergens: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
  city: citySchema.default('Bengaluru'),
  budget: z.number().int().min(100).max(50000).default(500),
  name: z.string().trim().min(1).max(80).optional(),
});

export const searchRestaurantsSchema = z.object({
  city: z.string().trim().optional(),
  query: z.string().trim().max(120).optional(),
  cuisine: z.string().trim().max(80).optional(),
  diet: dietSchema.optional(),
  allergens: z.array(z.string().trim()).optional(),
  min_price: z.coerce.number().min(0).max(50000).optional(),
  max_price: z.coerce.number().min(0).max(50000).optional(),
  max_eta_mins: z.coerce.number().min(5).max(180).optional(),
  open_only: z.coerce.boolean().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const addCartItemSchema = z.object({
  dishId: z.string().trim().min(1).max(20),
  quantity: z.number().int().min(1).max(20).default(1),
  budgetLimit: z.number().positive().max(100000).optional(),
  explicitBudgetOverride: z.boolean().optional(),
});

export const updateCartItemSchema = z.object({
  quantity: z.number().int().min(0).max(20),
  budgetLimit: z.number().positive().max(100000).optional(),
  explicitBudgetOverride: z.boolean().optional(),
});

export const previewOrderSchema = z.object({
  budgetLimit: z.number().positive().max(100000).optional(),
  explicitBudgetOverride: z.boolean().optional(),
});

export const placeOrderSchema = z.object({
  confirmation_id: z.string().trim().min(1).max(120),
  high_value_confirmed: z.boolean().optional().default(false),
  user_confirmed: z.boolean().optional().default(true),
  paymentMethod: z.enum(['UPI', 'CARD', 'COD']).default('UPI'),
  source: z.enum(['MANUAL', 'GENIE', 'MCP']).default('MANUAL'),
});

export const cancelOrderSchema = z.object({
  reason: z.string().trim().max(240).optional(),
});

export const supportTicketSchema = z.object({
  message: z.string().trim().min(5).max(1000),
});

export const chatRequestSchema = z.object({
  threadId: z.string().trim().max(120).optional(),
  message: z.string().trim().min(1).max(2000),
  context: z
    .object({
      restaurantId: z.string().trim().max(20).optional(),
      explicitUserApproval: z.boolean().optional(),
      confirmationId: z.string().trim().max(120).optional(),
    })
    .optional(),
});

export const createChatSchema = z.object({
  title: z.string().trim().min(1).max(120).default('New chat with Genie'),
});

export const updateChatSchema = z.object({
  title: z.string().trim().min(1).max(120),
});

export const adminSettingsSchema = z.object({
  simulatorEnabled: z.boolean(),
});

export const adminOrderStatusSchema = z.object({
  status: orderStatusSchema,
  note: z.string().trim().max(240).optional(),
});

export const adminSupportUpdateSchema = z.object({
  status: z.enum(['OPEN', 'IN_PROGRESS', 'RESOLVED']),
  adminResponse: z.string().trim().min(1).max(1000),
});

// MCP Tool Zod input schemas
export const mcpSearchSchema = z.object({
  query: z.string().trim().max(120).optional().describe('Dish, restaurant, or cuisine keyword'),
  city: z.string().trim().optional().describe('City override (must match user city for ordering)'),
  cuisine: z.string().trim().optional().describe('Filter by cuisine type'),
  min_price: z.number().min(0).optional().describe('Minimum dish price in INR'),
  max_price: z.number().min(0).optional().describe('Maximum dish price in INR'),
  max_eta_mins: z.number().min(5).max(180).optional().describe('Maximum estimated delivery time in minutes'),
  limit: z.number().int().min(1).max(20).optional().describe('Max number of matching restaurants to return'),
});

export const mcpMenuSchema = z.object({
  restaurant_id: z.string().trim().min(1).describe('Restaurant ID such as R001'),
  query: z.string().trim().optional().describe('Optional dish keyword filter'),
  max_price: z.number().min(0).optional().describe('Maximum dish price in INR'),
});

export const mcpAddToCartSchema = z.object({
  dish_id: z.string().trim().min(1).describe('Dish ID such as D0001'),
  quantity: z.number().int().min(1).max(20).default(1).describe('Quantity to add'),
  budget_limit: z.number().positive().optional().describe('Optional explicit request budget limit in INR'),
});

export const mcpUpdateCartItemSchema = z.object({
  dish_id: z.string().trim().min(1).describe('Dish ID to update'),
  quantity: z.number().int().min(0).max(20).describe('New quantity (0 removes item)'),
  budget_limit: z.number().positive().optional().describe('Optional explicit request budget limit in INR'),
});

export const mcpPreviewOrderSchema = z.object({
  budget_limit: z.number().positive().optional().describe('Optional explicit request budget limit in INR'),
});

export const mcpPlaceOrderSchema = z.object({
  confirmation_id: z.string().trim().min(1).describe('Unused confirmation_id returned by preview_order'),
  high_value_confirmed: z.boolean().optional().default(false).describe('Must be true when order total > ₹2,000'),
  payment_method: z.enum(['UPI', 'CARD', 'COD']).optional().default('UPI'),
});

export const mcpTrackOrderSchema = z.object({
  order_id: z.string().trim().min(1).describe('Order ID to inspect'),
});

export const mcpCancelOrderSchema = z.object({
  order_id: z.string().trim().min(1).describe('Order ID to cancel'),
  reason: z.string().trim().max(240).optional().describe('Cancellation reason'),
});

export const mcpUpdateProfileSchema = profileUpdateSchema;
