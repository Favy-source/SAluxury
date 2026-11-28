# White-Label Replication & Cloud Deployment Guide

This platform is architected as a **turnkey luxury commerce container**. **SA Luxury** is the flagship deployment, and you can launch an independent Web + Mobile + Admin Studio instance for any new boutique or fashion brand without rewriting application code.

---

## 1. Replicating for a New Boutique Client (15-Minute Checklist)

1. **Fork or Branch the Repository**
   - Create a dedicated client repo or Git branch (e.g. `client/lagos-atelier`).

2. **Edit the Single White-Label Brand Kit**
   - Open `packages/brand-config/src/brand.config.ts` and update:
     - `storeSlug` (e.g. `"lagos-atelier"`)
     - `name`, `shortName`, `tagline`, `description`
     - `contact` (`email`, `whatsappNumber`, `city`, `country`)
     - `mobile` (`scheme`, `iosBundleIdentifier`, `androidPackage`)
     - `commerce` (`defaultCurrency`, `freeShippingThresholdMinor`)
     - `theme.preset` (`"monochrome-luxury"` | `"warm-editorial"` | `"noir-atelier"`)
   - Swap app icon & splash assets inside `apps/mobile/` if desired.

3. **Provision Cloud Services (Zero Local Docker)**
   - **Database + Cloud Images (Supabase Free Tier):**
     1. Create a Supabase project in **Europe** (disable *"Grant API access to new tables automatically"*).
     2. Copy Prisma `DATABASE_URL` (transaction pooler `:6543`) and `DIRECT_URL` (session pooler `:5432`) into `.env`.
     3. In **Supabase → Storage**, create a **Public** bucket named `<client>-media`.
     4. Copy Project URL (`SUPABASE_URL`) and `service_role` key (`SUPABASE_SERVICE_ROLE_KEY`) into `.env`, and set `STORAGE_DRIVER="supabase"`. *(Alternatively, set `STORAGE_DRIVER="r2"` and paste Cloudflare R2 keys.)*
   - **Payments:**
     - **Paystack** (Nigeria NGN): Copy `PAYSTACK_SECRET_KEY` & `PAYSTACK_PUBLIC_KEY` from `dashboard.paystack.com` → set Paystack Webhook URL to `https://<your-api-domain>/api/v1/webhooks/paystack`.
     - **Stripe** (Optional USD/GBP): Copy `STRIPE_SECRET_KEY`.

4. **Push Schema to Cloud Postgres**
   ```bash
   pnpm install
   pnpm db:push
   ```

5. **Hand Over to the Business Owner**
   - Send them their Admin Studio URL (`https://admin.<clientdomain>.com`).
   - On first visit, the studio automatically prompts them to create their **Owner Account** and walk through the **6-Step Store Setup Wizard** (`/setup`): Store details → Brand → Payments → Delivery zones → Catalogue → Launch.

---

## 2. Production Cloud Hosting (Recommended Stack)

| App | Platform | Root Directory | Key Environment Variables |
| :--- | :--- | :--- | :--- |
| **API (`apps/api`)** | **Render** (`render.yaml`) or **Railway / Fly.io** | Repo root (Docker) | `DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET`, `CORS_ORIGINS`, `STORAGE_DRIVER`, `SUPABASE_*` / `R2_*`, `PAYSTACK_*`, `STRIPE_*` |
| **Web Storefront (`apps/web`)** | **Vercel** | `apps/web` | `NEXT_PUBLIC_API_URL=https://api.<domain>` |
| **Admin Studio (`apps/admin`)** | **Vercel** | `apps/admin` | `NEXT_PUBLIC_API_URL=https://api.<domain>` |
| **Mobile App (`apps/mobile`)** | **Expo EAS Build** (from Linux — no Mac needed) | `apps/mobile` | Set `EXPO_PUBLIC_API_URL` in `apps/mobile/eas.json` |

### Building Android & iOS Apps from Linux
```bash
cd apps/mobile
npx eas login
npx eas build --platform android --profile preview     # Shareable .apk for Android testing
npx eas build --platform ios --profile production      # Cloud-compiled signed .ipa for App Store
npx eas build --platform android --profile production  # Signed .aab for Google Play
```
