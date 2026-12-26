# Twiggy Genie — Implementation Status

Updated: 2026-12-26

## Completed
- [x] npm workspaces monorepo (`packages/shared`, `apps/server`, `apps/web`, `evals`) and root `api/index.ts` Vercel entrypoint.
- [x] `packages/shared`: Zod schemas, `CITY_COORDINATES`, Haversine distance & ETA (`maxPrep + 2.5 min/km + 3`), diet & alias-normalized allergen guardrails (conservative unknown-metadata blocking), `> ₹2,000` high-value threshold, `sanitizeUntrustedText()`, and separate restaurant/dish image helpers.
- [x] Dual-provider Prisma 6 setup (`schema.prisma` PostgreSQL -> `generated/client` with `native` + `rhel-openssl-3.0.x`, `schema.sqlite.prisma` SQLite -> `generated/sqlite-client`) with all 12 required models + 3 durable auxiliary models (`AppSetting`, `OAuthClient`, `OAuthAuthCode`).
- [x] Deterministic reproducible dataset in `data/twiggy_genie_v1/` (120 synthetic restaurants, 20 per city, `R001`–`R120`; 3,000 dishes, 25 each, `D0001`–`D3000`) plus idempotent `seed.ts`, `seed-demo-user.ts`, and `backfill-support.ts`.
- [x] Core server services: `auth.ts` (multi-source hashed `twg_` token auth, RBAC, HMAC signing), `orderFlow.ts` (`checkAddBudget`, `checkUpdateBudget`, `computeCartHash`, totals), `commerce.ts` (single deterministic mutation layer + **Genie Order Passport**), `memory.ts`, `orderInsights.ts`, `simulator.ts` (idempotent timestamp-based ETA progression + SSE).
- [x] Complete Express REST API with rate limiting (`/api/auth`, `/api/eval/token`, `/api/chat`), SSE streams (`/api/orders/stream`, `/api/admin/orders/stream`, `/api/chat/stream`), and all consumer & admin endpoints.
- [x] Genie streaming AI agent (`apps/server/src/agent/genie.ts`) with Gemini -> Groq -> OpenRouter fallback and explicitly labeled Deterministic Local Demo mode using real DB/services.
- [x] Remote MCP stateless Streamable HTTP server (`POST/GET/DELETE /mcp` and `/mcp/:token`) with 13 typed tools + `twiggy://profile` resource, and OAuth 2.1 + PKCE S256 with DB-persisted dynamic client registration and single-use HMAC-signed auth codes.
- [x] Next.js 15.2 App Router UI (`/`, `/orders`, `/admin`), generated brand assets (`/logo.png`, `/login-bg.jpg`), Bright & Vibrant Kitchen Ledger theme, **Genie Order Passport**, `ToolCallCard`, `InChatDishCards`, `InChatOrderCard`, `ExploreDrawer`, `ExploreChatPopup`, `ProfileModal`, `McpConnectModal`, `PaymentGatewayModal`, `NotificationCenter`, and Admin Dispatch console.
- [x] Vitest + Supertest integration suite (`apps/server/src/__tests__/twiggy.test.ts`), automated evaluation harness (`evals/run-evals.ts`), scripts (`dev.mjs`, `generate-prisma.mjs`, `db-setup.mjs`, `local-evaluation.mjs`, `smoke-web.mjs`), `vercel.json`, `.env.example`, `README.md`, and `DEMO_SCRIPT.md`.

## Verified
- [x] `npm install` + dual Prisma client generation (`generated/client` & `generated/sqlite-client`) — exited 0.
- [x] `npm run db:setup` — SQLite schema synced, 120 restaurants, 3,000 dishes, `demo@twiggy.app`, `admin@twiggy.app`, and support ticket seeded.
- [x] `npm run test:local` — **11/11** Vitest + Supertest tests passed on isolated temporary SQLite DB (cleanup verified).
- [x] `npm run eval:local` — **8/8** Genie eval scenarios passed on isolated temporary SQLite DB (`OFFLINE DETERMINISTIC DEMO` mode, cleanup verified).
- [x] `npm run build` — `@twiggy/shared`, `@twiggy/server`, and `@twiggy/web` (`next build` static/type/lint) all exited 0.
- [x] `npm run smoke:web` — **5/5** checks passed (`API Health`, `OAuth Discovery`, `/`, `/orders`, `/admin` — all HTTP 200).
- [x] Live browser verification on `http://localhost:3000` — login, brand assets, Jain discovery prompt, real tool call traces, 3 dish cards, MCP modal, and `/orders` passed with **0 console errors** and **0 failed network requests**.

## Notes / Known Limitations
- Live LLM provider keys (`GEMINI_API_KEY`, `GROQ_API_KEY`, `OPENROUTER_API_KEY`) are unset in local `.env`, so Genie ran in explicitly labeled **Deterministic Local Demo Mode** backed by live database search and real guardrails.
- Production Vercel + Supabase PostgreSQL deployment requires supplying `DATABASE_URL` (pooler 6543), `DIRECT_URL` (direct 5432), and `JWT_SECRET` in Vercel environment settings.
- Next.js `15.2.4` was installed per the required spec; npm emits a security advisory suggesting patching when upgrading outside the pinned spec.
