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
3. Once your API is deployed (e.g. `https://saluxury-api.onrender.com`), set **Paystack Webhook URL** to:
   `https://saluxury-api.onrender.com/api/v1/webhooks/paystack`

### C. Resend (Optional Luxury Order & Invite Emails — Free 3,000/month)
1. Go to **https://resend.com** → **API Keys → Create API Key**.
2. Paste into `.env`:
   ```env
   RESEND_API_KEY="re_..."
   EMAIL_FROM="SA Luxury <concierge@yourdomain.com>"
   ```

---

## 2. CI/CD Pipeline (`.github/workflows/`)

- **`ci.yml`** runs automatically on every push and Pull Request to `main`:
  - `pnpm install --frozen-lockfile`
  - `pnpm db:generate`
  - `turbo run typecheck` across all 8 workspace packages
  - `pnpm test` (Fastify API + OpenAPI + RBAC integration tests)
  - Full production builds for `apps/api`, `apps/web`, and `apps/admin`
- **`deploy.yml`** runs automatically on every push to `main`:
  - Syncs `schema.prisma` to Supabase (`prisma db push`) if `DATABASE_URL` + `DIRECT_URL` secrets are set
  - Triggers your Render API redeploy via `RENDER_DEPLOY_HOOK_URL`
  - Supports one-click **Expo EAS Mobile builds** from GitHub Actions → **Run workflow → `build_mobile: true`** (requires `EXPO_TOKEN` secret)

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
   - Fill in the secret env vars (`DATABASE_URL`, `DIRECT_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `PAYSTACK_SECRET_KEY`, `CORS_ORIGINS`).
   - Copy your live API URL (e.g. `https://saluxury-api.onrender.com`).
3. **Deploy Web Storefront & Admin Studio to Vercel (2 Projects, 1 Repo):**
   - **Project 1 (Web Storefront):** Import `Favy-source/SAluxury`, set Root Directory = `apps/web`, add env `NEXT_PUBLIC_API_URL=https://saluxury-api.onrender.com`.
   - **Project 2 (Admin Studio):** Import `Favy-source/SAluxury`, set Root Directory = `apps/admin`, add env `NEXT_PUBLIC_API_URL=https://saluxury-api.onrender.com`.
   - Update `CORS_ORIGINS` on Render to include both Vercel URLs (or custom domains like `https://saluxury.com,https://admin.saluxury.com`).
4. **Build Installable Android APK & iOS App (Expo EAS from Linux):**
   - Update `EXPO_PUBLIC_API_URL` in `apps/mobile/eas.json` to your live Render API URL.
   - Run `cd apps/mobile && npx eas login && npx eas build --platform android --profile preview`.
