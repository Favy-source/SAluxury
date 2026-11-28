# SA Luxury — Cloud-First, White-Label Luxury E-Commerce Platform Plan

A complete blueprint for building **SA Luxury** (Web + Mobile + Merchant Admin Studio) as a **lightweight, cloud-first, white-label luxury clothing & accessories platform**:

- **Built first for SA Luxury** — Nigerian luxury clothing & accessories, Lululemon-caliber editorial polish.
- **Turnkey "Container" for the Business** — Non-technical staff log into the Merchant Admin Studio to upload products, colorways, photos, sizes, prices, descriptions, shipping zones, and homepage campaign banners with zero code changes.
- **White-Label & Replicable** — Architected with zero hardcoded brand strings so you can launch a brand-new instance for any future boutique or clothing store by editing a single brand config + environment variables and deploying.
- **Zero Local Docker** — Uses lightweight serverless cloud services so your Linux PC stays fast and responsive.

---

## 1. Zero-Docker Cloud Infrastructure (Keeps Your Linux PC Light)

Instead of running heavy Docker containers locally, your PC only runs lightweight Node.js dev servers while data & media live on generous free-tier cloud services:

| Service | Cloud Choice (Free-Tier Friendly) | Why It Beats Local Docker Here |
| :--- | :--- | :--- |
| **Database (PostgreSQL)** | **Neon** or **Supabase Postgres** | Instant serverless Postgres via one `DATABASE_URL` in `.env`; works natively with Prisma, zero local RAM overhead. |
| **Product & Lookbook Media** | **Cloudflare R2** (or **Cloudinary** / Supabase Storage) | S3-compatible presigned uploads directly from Admin Studio, fast global CDN delivery, 10GB free & zero egress fees on R2. |
| **Search & Faceted Filtering** | **PostgreSQL Full-Text Search + `pg_trgm`** (built into your DB) | Fast typo-tolerant search & multi-facet filtering (category, color, size, price) with **zero extra server** to run or pay for. Behind a `SearchService` interface so Meilisearch Cloud / Algolia can be swapped in later if ever needed. |
| **Caching (Optional)** | **In-memory dev cache → Upstash Redis** (serverless HTTP) | Zero local Redis daemon; drop in an Upstash URL whenever you're ready for production scale. |
| **Hosting (When Deploying)** | **Vercel** (Web + Admin) · **Render / Railway / Fly.io** (API) · **Expo EAS** (iOS & Android builds) | Simple Git-push deployments per client instance. |

> [!TIP]
> **Local Development Fallback**: During Phase 1 scaffolding, before you paste in your Neon/Supabase & R2 credentials, the platform ships with a clean `.env.example` and pluggable storage adapter (supports local disk upload in `dev` if R2 keys aren't set yet) so you can start building immediately and plug in cloud keys whenever you're ready.

---

## 2. White-Label & Replicable Architecture

To make replicating the platform for another boutique or clothing brand effortless—without over-engineering—branding and business rules are cleanly separated into two layers:

1. **Compile-Time Brand Kit (`packages/brand-config`)** — One file per client deployment (`brand.config.ts`):
   - Brand name (`SA Luxury`), tagline, legal entity, support email & WhatsApp concierge number.
   - Mobile app identity (Expo app name, slug, iOS bundle ID `com.saluxury.app`, Android package, app icon & splash paths).
   - Default typography & visual theme preset (e.g., *Minimalist Monochrome*, *Warm Editorial*, *Noir Luxury*) exported into Tailwind (Web/Admin) and NativeWind (Mobile).
   - Enabled payment providers & default currency (`NGN`, plus optional `USD`/`GBP`).
2. **Runtime Storefront Config (`StoreConfig` + `StorefrontSection` in Postgres)** — Editable live in the Merchant Admin Studio:
   - Uploaded brand logo, favicon, accent color overrides, announcement bar copy, social links.
   - Dynamic navigation categories (Women, Men, Accessories, New Arrivals, Collections, Sale).
   - Homepage hero banners, lookbook grids, featured rails, shipping zones, and tax/currency rates.
3. **Zero Hardcoded Brand Copy**: Every page title, navbar, footer, checkout screen, and mobile header reads from `@saluxury/brand-config` and the live `StoreConfig` API.
4. **How You Clone for Client #2 (e.g., "Lagos Atelier")**:
   - Fork/branch the repo → update `packages/brand-config/src/brand.config.ts` + icon/splash assets → provision a fresh Neon DB, R2 bucket & Paystack account in `.env` → deploy Web/Admin/API + run `eas build` for their branded iOS & Android apps. Zero rewrite required!

---

## 3. Confirmed Tech Stack & Monorepo Layout

| Layer | Choice | Purpose |
| :--- | :--- | :--- |
| **Monorepo** | **Turborepo + `pnpm` workspaces** | Unified TypeScript workspace (`Node v24.21` + `pnpm 10.13` already installed). |
| **Web Storefront** | **Next.js (App Router) + Tailwind CSS** | Editorial luxury storefront (SSR/ISR, SEO, instant swatch switching, bag drawer). |
| **Merchant Admin Studio** | **Next.js (`apps/admin`) + Tailwind CSS** | Self-serve portal for business staff: products, colorway galleries, sizes, prices, CMS banners, orders, delivery zones. |
| **Mobile App** | **React Native + Expo (Expo Router) + NativeWind** | Side-by-side iOS & Android app sharing types, tokens, and API hooks. Uses your existing Android SDK locally + Expo Go / EAS Build for iOS. |
| **Backend API** | **Fastify + Prisma + Cloud PostgreSQL** | Typed REST/OpenAPI API with Zod validation, RBAC auth (`OWNER`, `STAFF`, `CUSTOMER`), media uploads, and payment webhooks. |
| **State & Data** | **TanStack Query + Zustand** | Shared caching and optimistic bag/wishlist state across Web, Mobile, and Admin. |
| **Payments & Currency** | **NGN (`₦`) Primary + Multi-Currency (`USD` / `GBP`)**<br>**Paystack (Primary) + Pluggable Stripe Adapter** | Cards, bank transfer, USSD & Apple Pay in Nigeria via Paystack, plus optional diaspora/international checkout via Stripe. |

```text
SAluxury/
├── apps/
│   ├── web/                  # Next.js — Customer Luxury Web Storefront (localhost:3000)
│   ├── admin/                # Next.js — Merchant Admin Studio (localhost:3001)
│   ├── mobile/               # Expo (React Native) — iOS & Android Customer App
│   └── api/                  # Fastify + Prisma — Commerce, CMS, Media & Auth API (localhost:4000)
├── packages/
│   ├── brand-config/         # Single-file white-label brand identity & theme presets (SA Luxury default)
│   ├── ui-tokens/            # Shared design tokens (palette, typography, spacing) driven by brand-config
│   ├── types/                # Shared Zod schemas & TS models (Product, Colorway, SKU, CMS, Order, StoreConfig)
│   ├── api-client/           # Typed API client & TanStack Query hooks shared across Web, Mobile & Admin
│   └── config/               # Shared TypeScript & tooling configs
├── package.json
├── pnpm-workspace.yaml
└── turbo.json
```

```mermaid
flowchart TB
    Brand["packages/brand-config\n(SA Luxury Identity & Theme Preset\nSwappable for Future Clients)"]
    Brand --> Web["apps/web\nNext.js Luxury Storefront"]
    Brand --> Mobile["apps/mobile\nExpo iOS & Android App"]
    Brand --> Admin["apps/admin\nMerchant Admin Studio"]

    Web & Mobile & Admin --> Shared["packages/api-client · types · ui-tokens"]
    Shared --> API["apps/api\nFastify + Prisma API"]

    API --> CloudDB[("Cloud PostgreSQL\nNeon / Supabase\n(Catalog + CMS + FTS Search)")]
    API --> CloudMedia[("Cloud Media Storage\nCloudflare R2 / Cloudinary")]
    API --> Pay["Payment Adapter\nPaystack (NGN) · Stripe (Global)"]
```

---

## 4. Core Features (Merchant-First & Nigerian Luxury Ready)

1. **Merchant Admin Studio (`apps/admin`)**
   - **Guided Product Studio**: Add clothing & accessories with title, story/description, *"Fabric & Care"*, *"Fit & Sizing"*, categories & collections, **Draft / Published / Archived** workflow.
   - **Colorways & Drag-and-Drop Galleries**: Add multiple color swatches per item, each with its own ordered photo gallery uploaded directly to Cloud R2 (or local dev storage).
   - **Size Matrix & Inventory**: Quick-generate sizes (`XS`–`XXL`, numeric, or `One Size`) with per-SKU stock counts, NGN price, and compare-at sale price.
   - **Storefront CMS & Branding**: Edit hero campaign banners (desktop + mobile artwork), announcement bar, featured collections, logo, WhatsApp concierge number, and currency rates—instantly synced to Web & Mobile.
   - **Orders, Fulfillment & Delivery Zones**: Configure Nigerian & international shipping zones (e.g., Lagos Island Express, Lagos Mainland, Abuja, Nationwide Courier, International DHL, Boutique Pickup), issue promo codes, and track order statuses.
   - **Demo Seed vs. Clean Handoff**: One command (`pnpm db:seed:demo`) populates realistic luxury sample data for previews; one command (`pnpm db:reset:clean`) wipes sample products while keeping admin accounts and store settings ready for real inventory.

2. **Customer Experience (Web + Mobile Side by Side)**
   - **Lululemon-Caliber Editorial UX**: Minimalist luxury layout, generous whitespace, high-contrast typography, full-bleed campaign imagery, instant colorway swatch switching on product cards, sticky quick-add.
   - **Product Detail Page (PDP)**: Full-bleed swipeable colorway gallery, interactive size picker + size guide modal, expandable fabric/care specs, wishlist heart, WhatsApp stylist inquiry button.
   - **Nigeria-Aware Luxury Checkout**: Slide-over shopping bag (Web) / Bag tab (Mobile), promo codes, Admin-defined delivery zone selector, landmark/gate delivery notes + WhatsApp phone field, Paystack checkout + optional Stripe, and live order status timeline.

---

## 5. Phased Implementation Roadmap

### Phase 1 — Lightweight Monorepo, White-Label Config & All 4 App Shells (Starting Here)
- Scaffold `pnpm` + Turborepo workspace: `apps/api`, `apps/web`, `apps/admin`, `apps/mobile`, and `packages/*` (`brand-config`, `ui-tokens`, `types`, `api-client`, `config`) with **zero Docker dependency**.
- Configure `packages/brand-config` with **SA Luxury** as the default flagship brand (easily cloned/swapped for future clients).
- Author the complete Prisma schema (`StoreConfig`, `StorefrontSection`, `Category`, `Collection`, `Product`, `Colorway`, `ProductMedia`, `Variant`, `User`, `Cart`, `Order`, `ShippingZone`, `PromoCode`) ready for Neon/Supabase Cloud Postgres.
- Verify `pnpm install`, `pnpm typecheck`, and all 4 apps (`api`, `web`, `admin`, `mobile`) boot cleanly together on your Linux machine.

### Phase 2 — Cloud DB, Media Uploads & Merchant Admin Studio (MVP)
- Connect your Cloud PostgreSQL (`DATABASE_URL`) and Cloud Media Storage (Cloudflare R2, with local dev fallback) + run initial Prisma migration.
- Build Auth & RBAC (`OWNER` / `STAFF` / `CUSTOMER`), presigned media uploads, and Admin CRUD APIs for Products, Colorways, SKUs, Categories, Storefront CMS, and Shipping Zones.
- Build the functional **Merchant Admin Studio (`apps/admin`)** so products, photos, prices, and homepage banners can be created and published right away (plus optional demo seed & clean reset scripts).

### Phase 3 — Luxury Web & Mobile Storefronts (Side by Side)
- Build dynamic **Home** (100% CMS-driven), **Mega-Menu / Mobile Drawer**, **Shop / Category (PLP)** with faceted filtering & live swatch switching, and **Product Detail (PDP)** simultaneously across `apps/web` and `apps/mobile`.

### Phase 4 — Cart, Checkout, Paystack/Stripe & Order Fulfillment
- Persistent Bag drawer (Web) & Bag tab (Mobile) with live stock validation, promo codes, and free-shipping progress bar.
- Checkout with Admin-configured Nigerian/international shipping zones, **Paystack** (and pluggable **Stripe**) integration with verified webhooks, customer order history, and Admin fulfillment management.

### Phase 5 — Search, Analytics, Polish & White-Label Replication Guide
- PostgreSQL full-text + trigram instant search with live suggestions on Web & Mobile.
- Admin dashboard overview (revenue in ₦, orders, low-stock alerts).
- End-to-end testing, SEO metadata, Expo EAS build setup, and a concise `WHITE_LABEL_GUIDE.md` documenting how to clone and launch the platform for new clients in minutes.

---

## 6. Ready to Begin Phase 1?

Click **Proceed** whenever you're ready and I will scaffold **Phase 1** in `/home/favour-nwachukwu/SAluxury` (no Docker needed—pure lightweight monorepo ready for your cloud Postgres & R2 keys!).
