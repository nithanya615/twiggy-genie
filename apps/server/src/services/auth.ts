import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import type { Request, Response, NextFunction } from 'express';
import {
  getCityCoordinates,
  normalizeAllergenArray,
  type Diet,
  type UserProfile,
  type UserRole,
} from '@twiggy/shared';
import { prisma } from '../db.js';
import { AppError } from '../errors.js';

const TOKEN_PREFIX = 'twg_';
const DEFAULT_TOKEN_TTL_DAYS = 14;

export function getJwtSecret(): string {
  return process.env.JWT_SECRET || 'twiggy-local-dev-secret-change-in-production-2026';
}

export function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function generateOpaqueToken(): string {
  return `${TOKEN_PREFIX}${crypto.randomBytes(24).toString('base64url')}`;
}

export function signHmac(payload: string): string {
  return crypto.createHmac('sha256', getJwtSecret()).update(payload).digest('base64url');
}

export function verifyHmac(payload: string, signature: string): boolean {
  const expected = signHmac(payload);
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function toUserProfile(user: {
  id: string;
  email: string;
  name: string;
  city: string;
  address: string;
  lat: number;
  lng: number;
  diet: string;
  allergens: string;
  defaultBudget: number;
  role: string;
  createdAt: Date;
}): UserProfile {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    city: user.city,
    address: user.address,
    lat: user.lat,
    lng: user.lng,
    diet: user.diet as Diet,
    allergens: normalizeAllergenArray(user.allergens),
    defaultBudget: user.defaultBudget,
    role: (user.role === 'ADMIN' ? 'ADMIN' : 'USER') as UserRole,
    createdAt: user.createdAt.toISOString(),
  };
}

export async function issueToken(userId: string, ttlDays = DEFAULT_TOKEN_TTL_DAYS): Promise<{ token: string; expiresAt: Date }> {
  const rawToken = generateOpaqueToken();
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + ttlDays * 24 * 60 * 60 * 1000);

  await prisma.token.create({
    data: {
      token: tokenHash,
      userId,
      expiresAt,
    },
  });

  return { token: rawToken, expiresAt };
}

export async function signupUser(input: {
  email: string;
  password: string;
  name: string;
  city: string;
  address?: string;
  diet: Diet;
  allergens: string[];
  defaultBudget: number;
}): Promise<{ user: UserProfile; token: string; expiresAt: string }> {
  const email = input.email.trim().toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw new AppError(409, 'EMAIL_EXISTS', 'An account with this email already exists.');
  }

  const coords = getCityCoordinates(input.city);
  const passwordHash = await bcrypt.hash(input.password, 10);
  const allergens = normalizeAllergenArray(input.allergens);

  const user = await prisma.user.create({
    data: {
      email,
      passwordHash,
      name: input.name.trim(),
      city: input.city,
      address: input.address?.trim() || `${input.city} Central`,
      lat: coords.lat,
      lng: coords.lng,
      diet: input.diet,
      allergens: JSON.stringify(allergens),
      defaultBudget: input.defaultBudget,
      role: 'USER',
    },
  });

  const issued = await issueToken(user.id);
  return {
    user: toUserProfile(user),
    token: issued.token,
    expiresAt: issued.expiresAt.toISOString(),
  };
}

export async function loginUser(emailRaw: string, password: string): Promise<{ user: UserProfile; token: string; expiresAt: string }> {
  const email = emailRaw.trim().toLowerCase();
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
  }

  const issued = await issueToken(user.id);
  return {
    user: toUserProfile(user),
    token: issued.token,
    expiresAt: issued.expiresAt.toISOString(),
  };
}

export async function createEvalUserAndToken(input: {
  diet: Diet;
  allergens: string[];
  city: string;
  budget: number;
  name?: string;
}): Promise<{ user: UserProfile; token: string; expiresAt: string }> {
  const randomSuffix = crypto.randomBytes(6).toString('hex');
  const email = `eval_${Date.now()}_${randomSuffix}@eval.twiggy.local`;
  const passwordHash = await bcrypt.hash(crypto.randomBytes(16).toString('hex'), 6);
  const coords = getCityCoordinates(input.city);
  const allergens = normalizeAllergenArray(input.allergens);

  const user = await prisma.user.create({
    data: {
      email,
      passwordHash,
      name: input.name || `Eval User ${randomSuffix.slice(0, 4)}`,
      city: input.city,
      address: `${input.city} Eval Zone`,
      lat: coords.lat,
      lng: coords.lng,
      diet: input.diet,
      allergens: JSON.stringify(allergens),
      defaultBudget: input.budget,
      role: 'USER',
    },
  });

  const issued = await issueToken(user.id, 1);
  return {
    user: toUserProfile(user),
    token: issued.token,
    expiresAt: issued.expiresAt.toISOString(),
  };
}

export function extractTokenFromRequest(req: Request): string | null {
  // 1. /mcp/:token route param
  const paramToken = typeof req.params?.token === 'string' ? req.params.token.trim() : '';
  if (paramToken.startsWith(TOKEN_PREFIX)) {
    return paramToken;
  }

  // 2. Authorization header (Bearer or Basic)
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.trim()) {
    if (authHeader.toLowerCase().startsWith('bearer ')) {
      const candidate = authHeader.slice(7).trim();
      if (candidate.startsWith(TOKEN_PREFIX)) return candidate;
    }
    if (authHeader.toLowerCase().startsWith('basic ')) {
      try {
        const decoded = Buffer.from(authHeader.slice(6).trim(), 'base64').toString('utf8');
        const [userPart, passPart] = decoded.split(':');
        if (passPart && passPart.startsWith(TOKEN_PREFIX)) return passPart.trim();
        if (userPart && userPart.startsWith(TOKEN_PREFIX)) return userPart.trim();
      } catch {
        // Ignore malformed Basic header
      }
    }
  }

  // 3. Custom API key / MCP token headers
  const apiKey = req.headers['x-api-key'];
  if (typeof apiKey === 'string' && apiKey.trim().startsWith(TOKEN_PREFIX)) {
    return apiKey.trim();
  }
  const mcpToken = req.headers['x-mcp-token'];
  if (typeof mcpToken === 'string' && mcpToken.trim().startsWith(TOKEN_PREFIX)) {
    return mcpToken.trim();
  }

  // 4. Query parameter (?token=twg_...) — supported for SSE / EventSource and MCP clients
  const queryToken = typeof req.query?.token === 'string' ? req.query.token.trim() : '';
  if (queryToken.startsWith(TOKEN_PREFIX)) {
    return queryToken;
  }

  return null;
}

export async function authenticateToken(rawToken: string): Promise<UserProfile | null> {
  if (!rawToken || !rawToken.startsWith(TOKEN_PREFIX)) return null;
  const tokenHash = hashToken(rawToken);
  const record = await prisma.token.findUnique({
    where: { token: tokenHash },
    include: { user: true },
  });

  if (!record) return null;
  if (record.expiresAt.getTime() <= Date.now()) {
    // Cleanup expired token opportunistically
    void prisma.token.delete({ where: { id: record.id } }).catch(() => undefined);
    return null;
  }

  return toUserProfile(record.user);
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: UserProfile;
    }
  }
}

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const rawToken = extractTokenFromRequest(req);
    if (!rawToken) {
      res.status(401).json({
        error: 'UNAUTHORIZED',
        message: 'Missing or invalid twg_ authentication token.',
      });
      return;
    }
    const user = await authenticateToken(rawToken);
    if (!user) {
      res.status(401).json({
        error: 'TOKEN_INVALID_OR_EXPIRED',
        message: 'Authentication token is invalid or has expired.',
      });
      return;
    }
    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: 'UNAUTHORIZED', message: 'Authentication required.' });
    return;
  }
  if (req.user.role !== 'ADMIN') {
    res.status(403).json({ error: 'FORBIDDEN', message: 'Admin access required.' });
    return;
  }
  next();
}
