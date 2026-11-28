import { config as loadEnv } from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Load root monorepo .env first, then app-local .env if present
loadEnv({ path: path.resolve(__dirname, "../../../.env") });
loadEnv({ path: path.resolve(__dirname, "../.env") });

const port = Number(process.env.API_PORT ?? 4000);

export const env = {
  port,
  host: process.env.API_HOST ?? "0.0.0.0",
  publicApiUrl: (process.env.PUBLIC_API_URL ?? `http://localhost:${port}`).replace(/\/$/, ""),
  databaseUrl: process.env.DATABASE_URL?.trim() || "",
  jwtSecret: process.env.JWT_SECRET?.trim() || "saluxury-dev-jwt-secret-change-in-prod",
  corsOrigins: (process.env.CORS_ORIGINS ?? "http://localhost:3000,http://localhost:3001")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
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
};
