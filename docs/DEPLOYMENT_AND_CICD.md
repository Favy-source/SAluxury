# SA Luxury — Cloud Keys, CI/CD & Production Launch Guide

## 1. Activate Cloud Keys (Step 3 Checklist)

Open your local `.env` (and add the same values to **Render** & **GitHub Secrets** for production):

### A. Supabase Storage (Permanent Cloud Images — Already in Your Supabase Project)
1. Open your Supabase dashboard → **Storage** → **New bucket**.
2. Name it `saluxury-media` and toggle **Public bucket = ON** → **Save**.
3. Go to **Project Settings → API** and copy the **`service_role`** secret key.
4. Update `.env`:
   ```env
   STORAGE_DRIVER="supabase"
   SUPABASE_URL="https://eqezsfbbtzdignxpzwur.supabase.co"
   SUPABASE_SERVICE_ROLE_KEY="eyJhbG..."
   SUPABASE_STORAGE_BUCKET="saluxury-media"
   ```

### B. Paystack (Live/Test NGN Cards, Bank Transfer, USSD & Apple Pay)
1. Go to **https://dashboard.paystack.com** → **Settings → API Keys & Webhooks**.
2. Copy **Test Secret Key** (`sk_test_...`) and **Test Public Key** (`pk_test_...`) into `.env`:
   ```env
   PAYSTACK_SECRET_KEY="sk_test_..."
   PAYSTACK_PUBLIC_KEY="pk_test_..."
   ```
3. Once your API is deployed (e.g. `https://api.yourdomain.com`), set **Paystack Webhook URL** to:
   `https://api.yourdomain.com/api/v1/webhooks/paystack`

### C. Stripe (Optional International USD / GBP Cards)
1. Go to **https://dashboard.stripe.com** → **Developers → API keys** and copy your Secret Key (`sk_live_...` or `sk_test_...`) into `STRIPE_SECRET_KEY`.
2. Go to **Developers → Webhooks → Add endpoint**:
   - Endpoint URL: `https://api.yourdomain.com/api/v1/webhooks/stripe`
   - Events to listen to: **`checkout.session.completed`** and **`checkout.session.async_payment_succeeded`**
3. Copy the endpoint **Signing secret** (`whsec_...`) into `STRIPE_WEBHOOK_SECRET` in Render / `.env`.

### D. Resend (Luxury Order, Invite & Alert Emails — Free 3,000/month)
1. Go to **https://resend.com** → **API Keys → Create API Key**.
2. Paste into `.env`:
   ```env
   RESEND_API_KEY="re_..."
   EMAIL_FROM="SA Luxury <concierge@yourdomain.com>"
   ```
   *(Late-payment owner alerts are automatically delivered to all active `OWNER` account emails plus the `supportEmail` configured in Admin Studio.)*

---

## Pre-Launch Security Checklist
- [ ] Attach your custom domain so Web (`yourdomain.com`), Admin (`admin.yourdomain.com`), and API (`api.yourdomain.com`) share one site, then switch `COOKIE_SAME_SITE="lax"` on Render (required for iOS Safari & Firefox shoppers).
- [ ] Set a 24+ character `SETUP_TOKEN`, create your first Owner account in Admin Studio, then **delete `SETUP_TOKEN`** from Render.
- [ ] Register both `/api/v1/webhooks/paystack` and `/api/v1/webhooks/stripe` (`STRIPE_WEBHOOK_SECRET`).
- [ ] If any test orders exist from before the `paidAt` migration, delete test orders or backfill only actually-paid orders (`UPDATE "Order" SET "paidAt" = "createdAt" WHERE status IN ('PAID','PROCESSING','DISPATCHED','DELIVERED','REFUNDED') AND "paidAt" IS NULL;`).
- [ ] Confirm your Owner login email and Admin `supportEmail` inbox are monitored for `[ACTION REQUIRED]` late-payment alerts.
- [ ] After your first Render deploy, inspect one log line to confirm `remoteAddress` shows your real client IP (confirming `TRUST_PROXY_HOPS="1"`).

---

## 2. CI/CD Pipeline (`.github/workflows/`)

- **`ci.yml`** runs automatically on every push and Pull Request to `main`:
  - `pnpm install --frozen-lockfile`
  - `pnpm db:generate`
  - `turbo run typecheck` across all 8 workspace packages
  - `pnpm test` (Fastify API + OpenAPI + RBAC integration tests)
  - Full production builds for `apps/api`, `apps/web`, and `apps/admin`
- **`deploy.yml`** runs **only after `ci.yml` passes** on `main` (via `workflow_run` with `conclusion == 'success'`, deploying the exact tested SHA, with `autoDeploy: false` in `render.yaml` so untested commits never ship and Render never double-deploys):
  - Runs `prisma migrate deploy` once `apps/api/prisma/migrations` is baselined (falls back to `prisma db push --skip-generate` during initial pre-launch setup)
  - Triggers your Render API redeploy via `RENDER_DEPLOY_HOOK_URL`
  - Supports one-click **Expo EAS Mobile builds** from GitHub Actions → **Run workflow → `build_mobile: true`** (requires `EXPO_TOKEN` secret)

> **Before real customer data arrives:** Switch from `db push` to versioned SQL migrations by running `pnpm --filter @saluxury/api exec prisma migrate dev --name init` locally and committing `apps/api/prisma/migrations/`. Once committed, `deploy.yml` automatically switches to `prisma migrate deploy`.

### GitHub Repository Secrets to Add (`Settings → Secrets and variables → Actions`)
| Secret | Required For |
| :--- | :--- |
| `DATABASE_URL` | Auto schema sync on deploy |
| `DIRECT_URL` | Auto schema sync on deploy |
| `RENDER_DEPLOY_HOOK_URL` | Auto-redeploy API on push to `main` |
| `EXPO_TOKEN` | Triggering Android/iOS cloud builds from GitHub Actions |

---

## 3. Cloud Hosting Setup (Zero Local Docker)

1. **Push to GitHub (`Favy-source/SAluxury`):**
   ```bash
   git add .
   git commit -m "Launch SA Luxury turnkey e-commerce platform"
   git remote add origin https://github.com/Favy-source/SAluxury.git
   git push -u origin main
   ```
2. **Deploy API to Render:**
   - New → **Blueprint** → select `Favy-source/SAluxury` (reads `render.yaml` automatically).
   - Fill in the secret env vars (`DATABASE_URL`, `DIRECT_URL`, `PUBLIC_API_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `PAYSTACK_SECRET_KEY`, `RESEND_API_KEY`, `CORS_ORIGINS`, `WEB_APP_URL`, `ADMIN_APP_URL`).
   - For first-time Owner creation, set a temporary 24+ character `SETUP_TOKEN`, sign up your Owner in Admin Studio, and **delete `SETUP_TOKEN`** immediately afterward.
   - Copy your live API URL (e.g. `https://saluxury-api.onrender.com`, or better, bind `https://api.yourdomain.com`).
3. **Deploy Web Storefront & Admin Studio to Vercel (2 Projects, 1 Repo):**
   - **Project 1 (Web Storefront):** Import `Favy-source/SAluxury`, set Root Directory = `apps/web`, add env `NEXT_PUBLIC_API_URL` pointing to your API URL.
   - **Project 2 (Admin Studio):** Import `Favy-source/SAluxury`, set Root Directory = `apps/admin`, add env `NEXT_PUBLIC_API_URL` pointing to your API URL.
   - Update `CORS_ORIGINS`, `WEB_APP_URL`, and `ADMIN_APP_URL` on Render to match your exact Web & Admin origins.
   - **Important — Session Cookies & Custom Domains (Safari / Firefox):**
     - While using split preview hosts (`*.onrender.com` + `*.vercel.app`), keep `COOKIE_SAME_SITE="none"` (the default in `render.yaml`) so cross-site login cookies work in Chrome.
     - **Before public launch (strongly recommended for iPhone Safari & Firefox shoppers):** attach your own domain so all three apps share one site (`https://yourdomain.com`, `https://admin.yourdomain.com`, `https://api.yourdomain.com`) and switch `COOKIE_SAME_SITE="lax"` on Render.
   - After your first deploy, verify from a Render log line that `remoteAddress` shows your real client IP (confirming Render adds 1 proxy hop matching `TRUST_PROXY_HOPS="1"`).
4. **Build Installable Android APK & iOS App (Expo EAS from Linux):**
   - Update `EXPO_PUBLIC_API_URL` in `apps/mobile/eas.json` to your live Render API URL.
   - Run `cd apps/mobile && npx eas login && npx eas build --platform android --profile preview`.
