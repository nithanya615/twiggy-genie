# Twiggy Genie

**Twiggy Genie** is a full-stack, AI-native food ordering and Remote MCP platform spanning **6 Indian cities** (Bengaluru, Mumbai, Delhi, Hyderabad, Chennai, Pune) with **120 synthetic kitchens** and **3,000 dishes** (`R001`–`R120`, `D0001`–`D3000`).

Built with **deterministic code-level safety guardrails**, the signature **Genie Order Passport**, real-time **SSE order dispatch simulation**, and a **stateless Streamable HTTP Remote MCP server with OAuth 2.1 + PKCE S256**.

---

## Architecture

```mermaid
flowchart LR
  Web["Next.js 15 Web App (apps/web)"] -->|REST + SSE| API["Express 4 API (apps/server)"]
  MCPClient["External MCP Client"] -->|Streamable HTTP /mcp + OAuth 2.1 PKCE| API
  API --> Shared["@twiggy/shared Guardrails & Geo"]
  API --> Services["Commerce, Auth, Memory, Simulator"]
  API --> Genie["Genie Agent (Gemini -> Groq -> OpenRouter -> Demo)"]
  Genie --> Services
  Services --> DB[("PostgreSQL (Supabase) / SQLite (Local)")]
```

---

## Monorepo Structure

- `packages/shared` — Pure TypeScript domain contracts, Zod schemas, `CITY_COORDINATES`, Haversine ETA calculation, diet & allergen guardrails, `> ₹2,000` high-value threshold, `sanitizeUntrustedText()`, and separate restaurant/dish photography helpers.
- `apps/server` — Express REST API, SSE streams, Genie streaming AI agent (`src/agent/genie.ts`), Remote MCP server (`src/mcp/server.ts`), OAuth 2.1 + PKCE (`src/mcp/oauth.ts`), Prisma schemas (`prisma/schema.prisma` & `prisma/schema.sqlite.prisma`), idempotent seeds, and core services (`auth.ts`, `commerce.ts`, `orderFlow.ts`, `memory.ts`, `orderInsights.ts`, `simulator.ts`).
- `apps/web` — Next.js 15.2 App Router UI (`/`, `/orders`, `/admin`), **Bright & Vibrant Kitchen Ledger** theme, Order Passport verification panel, interactive chat cards, live SSE notifications, and MCP Connect modal.
- `api/index.ts` — Vercel serverless entrypoint wrapping `createApp()` from `apps/server/dist/app.js`.
- `evals/run-evals.ts` — Automated evaluation suite testing diet, allergen, budget, confirmation, Hinglish, clarification, and prompt-injection scenarios.
- `scripts/` — `dev.mjs`, `generate-prisma.mjs`, `db-setup.mjs`, `generate-seed-data.mjs`, `local-evaluation.mjs`, `smoke-web.mjs`.

---

## Signature Feature: Genie Order Passport

Every checkout preview (`POST /api/orders/preview` or MCP `preview_order`) runs deterministic backend checks and returns a compact **Order Passport** displaying:
1. **Diet compatibility** (`veg`, `jain`, `eggetarian`, `nonveg`)
2. **Allergen screen** (alias-normalized: `peanuts/groundnut → peanut`, `milk/butter/cheese → dairy`, `soya/soybean → soy`, `wheat → gluten`, `prawns/shrimp → shellfish`, conservative block for unknown metadata)
3. **Budget compliance** (request budget or saved default budget)
4. **Kitchen availability & ETA** (`max(prepMinutes) + Haversine km × 2.5 + 3 min pickup buffer`)
5. **Single-use explicit approval token** tied to canonical `cartHash`
6. **High-value gate** requiring explicit confirmation when `totalAmount > ₹2,000`

Includes a cross-contamination notice stating dishes cannot be medically guaranteed allergen-free.

---

## Quick Start (Windows PowerShell)

```powershell
# 1. Install dependencies & generate Prisma clients
npm install

# 2. Copy env example (defaults to SQLite local dev — no Postgres required)
Copy-Item .env.example .env

# 3. Push schema, generate/seed 120 restaurants & 3,000 dishes, seed demo accounts
npm run db:setup

# 4. Run full isolated tests and automated evals
npm run test:local
npm run eval:local

# 5. Build all workspaces
npm run build

# 6. Start API (port 4000) and Web (port 3000) concurrently
npm run dev

# 7. Run HTTP smoke check (in another terminal while dev is running)
npm run smoke:web
```

### Local Demo Credentials (local/demo mode only)
- **Consumer:** `demo@twiggy.app` / `TwiggyDemo2026!`
- **Admin Dispatch:** `admin@twiggy.app` / `TwiggyAdmin2026!`

Demo seeding is guarded behind `TWIGGY_ENABLE_DEMO_SEED="true"` and refused by default in `NODE_ENV=production`.

---

## AI Provider Fallback & Offline Demo Mode

Configure any of these server-side environment variables in `.env` (never exposed to the browser):
1. `GEMINI_API_KEY` (`gemini-2.5-flash` or `LLM_MODEL`)
2. `GROQ_API_KEY` (`openai/gpt-oss-120b`, `openai/gpt-oss-20b`, or `GROQ_MODEL`)
3. `OPENROUTER_API_KEY` (`google/gemini-2.5-flash` or `OPENROUTER_MODEL`)

When no API key is set, Twiggy Genie runs an explicitly labeled **Deterministic Local Demo Mode** that uses the exact same real Prisma database, commerce services, and `ToolCallTrace` events — zero fabricated responses.

---

## Remote MCP Server & OAuth 2.1 + PKCE

- **Endpoint:** `POST /mcp` (and `/mcp/:token` compatibility route) — stateless `StreamableHTTPServerTransport`
- **13 Typed Tools:** `search_restaurants`, `get_menu`, `add_to_cart`, `update_cart_item`, `view_cart`, `clear_cart`, `preview_order`, `place_order`, `list_orders`, `track_order`, `cancel_order`, `get_profile`, `update_profile`
- **1 Resource:** `twiggy://profile`
- **OAuth 2.1 + PKCE S256:**
  - `GET /.well-known/oauth-protected-resource`
  - `GET /.well-known/oauth-protected-resource/mcp`
  - `GET /.well-known/oauth-authorization-server`
  - `GET /.well-known/openid-configuration`
  - `POST /oauth/register` (Dynamic Client Registration persisted in DB)
  - `GET/POST /oauth/authorize` (styled login/signup & consent)
  - `POST /oauth/token` (HMAC-signed single-use auth code + `S256` PKCE verifier → `twg_` bearer token)

---

## Deployment (Vercel + Supabase PostgreSQL)

1. Provision a Supabase PostgreSQL project.
2. Set in Vercel Environment Variables:
   - `DATABASE_URL` (Transaction pooler, port `6543`)
   - `DIRECT_URL` (Direct connection, port `5432`)
   - `JWT_SECRET` (random 32+ char secret)
   - `MCP_BASE_URL` (your Vercel deployment URL)
   - `GEMINI_API_KEY` / `GROQ_API_KEY` / `OPENROUTER_API_KEY` (optional)
   - Keep `TWIGGY_ENABLE_DEMO_SEED` and `TWIGGY_ENABLE_EVAL_TOKEN` unset in production.
3. Run `npm run db:setup` once against Supabase to push schema & seed 120 restaurants and 3,000 dishes.
4. Deploy — `vercel.json` builds `packages/shared`, `apps/server`, and `apps/web` and routes `/api/*`, `/mcp`, `/.well-known/*`, and `/oauth/*` to `api/index.ts`.

---

## Known Limitations & Notes
- All 120 restaurants and 3,000 dishes are **synthetic demo data** generated deterministically in `data/twiggy_genie_v1/`.
- Payment checkout (`UPI`, `CARD`, `COD`) is **simulated** — no real card numbers or financial transactions are processed.
- In serverless production, order progression reconciles idempotently on reads/polling/SSE heartbeats using persisted timestamps instead of relying on long-lived in-memory timers.
