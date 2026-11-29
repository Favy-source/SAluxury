import { config as loadEnv } from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Load root monorepo .env first, then app-local .env if present
loadEnv({ path: path.resolve(__dirname, "../../../.env") });
loadEnv({ path: path.resolve(__dirname, "../.env") });

const port = Number(process.env.API_PORT ?? 4000);
const isProd = process.env.NODE_ENV === "production";

export function validateJwtSecret(secret: string | undefined): string {
  const trimmed = secret?.trim() || "";
  if (
    trimmed.length < 32 ||
    trimmed.includes("change-in-prod") ||
    trimmed === "saluxury-dev-jwt-secret-change-in-prod"
  ) {
    throw new Error(
      "FATAL: JWT_SECRET environment variable must be set to a strong random secret of at least 32 characters."
    );
  }
  return trimmed;
}

export function parseTrustProxyHops(raw: string | undefined, prod: boolean): number {
  if (raw === undefined || raw.trim() === "") {
    // 1 hop behind Render/reverse proxy in production; 0 in local dev
    return prod ? 1 : 0;
  }
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < 0 || parsed > 10) {
    throw new Error("FATAL: TRUST_PROXY_HOPS must be an integer between 0 and 10.");
  }
  return parsed;
}

const jwtSecret = validateJwtSecret(process.env.JWT_SECRET);
const trustProxyHops = parseTrustProxyHops(process.env.TRUST_PROXY_HOPS, isProd);

const rawSetupToken = process.env.SETUP_TOKEN?.trim() || "";
if (rawSetupToken && rawSetupToken.length < 24) {
  throw new Error(
    "FATAL: SETUP_TOKEN must be at least 24 characters long when set (remove it after owner setup)."
  );
}

const rawCorsOrigins = process.env.CORS_ORIGINS;
const parsedCorsOrigins =
  rawCorsOrigins !== undefined
    ? rawCorsOrigins
        .split(",")
        .map((origin) => origin.trim())
        .filter(Boolean)
    : isProd
      ? []
      : ["http://localhost:3000", "http://localhost:3001"];

const rawSameSite = process.env.COOKIE_SAME_SITE?.trim().toLowerCase();
const cookieSameSite: "lax" | "strict" | "none" =
  rawSameSite === "none" ? "none" : rawSameSite === "strict" ? "strict" : "lax";

export const env = {
  port,
  isProd,
  trustProxyHops,
  cookieSameSite,
  host: process.env.API_HOST ?? "0.0.0.0",
  publicApiUrl: (process.env.PUBLIC_API_URL ?? `http://localhost:${port}`).replace(/\/$/, ""),
  databaseUrl: process.env.DATABASE_URL?.trim() || "",
  jwtSecret,
  setupToken: rawSetupToken,
  enableApiDocs: process.env.ENABLE_API_DOCS === "true" || !isProd,
  corsOrigins: parsedCorsOrigins,
  storageDriver: (process.env.STORAGE_DRIVER === "r2"
    ? "r2"
    : process.env.STORAGE_DRIVER === "supabase"
      ? "supabase"
      : "local") as "local" | "r2" | "supabase",
  supabase: {
    url: (process.env.SUPABASE_URL?.trim() || "").replace(/\/$/, ""),
    serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || "",
    bucketName: process.env.SUPABASE_STORAGE_BUCKET?.trim() || "saluxury-media",
  },
  r2: {
    accountId: process.env.R2_ACCOUNT_ID?.trim() || "",
    accessKeyId: process.env.R2_ACCESS_KEY_ID?.trim() || "",
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY?.trim() || "",
    bucketName: process.env.R2_BUCKET_NAME?.trim() || "saluxury-media",
    publicUrl: (process.env.R2_PUBLIC_URL?.trim() || "").replace(/\/$/, ""),
  },
  uploadsDir: path.resolve(__dirname, "../uploads"),
  paystackSecretKey: process.env.PAYSTACK_SECRET_KEY?.trim() || "",
  paystackPublicKey: process.env.PAYSTACK_PUBLIC_KEY?.trim() || "",
  stripeSecretKey: process.env.STRIPE_SECRET_KEY?.trim() || "",
  stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET?.trim() || "",
  resendApiKey: process.env.RESEND_API_KEY?.trim() || "",
  emailFrom: process.env.EMAIL_FROM?.trim() || "SA Luxury <concierge@saluxury.com>",
  adminAppUrl: (process.env.ADMIN_APP_URL?.trim() || "http://localhost:3001").replace(/\/$/, ""),
  webAppUrl: (process.env.WEB_APP_URL?.trim() || "http://localhost:3000").replace(/\/$/, ""),
};
