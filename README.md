# SA Luxury — White-Label Luxury Commerce Platform

A cloud-first, white-label e-commerce monorepo built for **SA Luxury** (Nigerian luxury clothing & accessories), designed so non-technical brand teams run the entire storefront from the **Merchant Admin Studio** and so future boutique clients can be spun up by swapping `packages/brand-config` and `.env`.

## Workspace Structure

- `apps/api` — Fastify + Prisma + Cloud PostgreSQL commerce, CMS, media & auth API (`:4000`, Swagger at `/docs`)
- `apps/web` — Next.js App Router luxury customer web storefront (`:3000`)
- `apps/admin` — Next.js Merchant Admin Studio (`:3001`)
- `apps/mobile` — Expo (React Native + Expo Router + NativeWind) iOS & Android app
- `packages/brand-config` — Single-file white-label brand identity, currency & theme presets
- `packages/ui-tokens` — Shared luxury design tokens & Tailwind/NativeWind preset
- `packages/types` — Shared Zod schemas & domain TypeScript models
- `packages/api-client` — Shared typed API client & TanStack Query hooks
- `packages/config` — Shared TypeScript configs

## Quick Start (Zero Docker)

1. Copy `.env.example` to `.env` and add your Cloud PostgreSQL `DATABASE_URL` (Neon or Supabase).
2. Install dependencies:
   ```bash
   pnpm install
   ```
3. Generate Prisma client & push schema (once `DATABASE_URL` is configured):
   ```bash
   pnpm db:generate
   pnpm db:push
   ```
4. Run apps:
   ```bash
   pnpm dev:api     # http://localhost:4000 (OpenAPI docs at /docs)
   pnpm dev:web     # http://localhost:3000
   pnpm dev:admin   # http://localhost:3001
   pnpm dev:mobile  # Expo Metro (Android Emulator / Expo Go)
   ```
