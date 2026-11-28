import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { brandConfig } from "@saluxury/brand-config";
import { env } from "../env";

const ALLOWED_MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
};

let r2Client: S3Client | null = null;

function getR2Client(): S3Client {
  if (!r2Client) {
    r2Client = new S3Client({
      region: "auto",
      endpoint: `https://${env.r2.accountId}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: env.r2.accessKeyId,
        secretAccessKey: env.r2.secretAccessKey,
      },
    });
  }
  return r2Client;
}

export async function storeUploadedImage(params: {
  buffer: Buffer;
  mimetype: string;
  originalName?: string;
}): Promise<{ url: string; filename: string; driver: "local" | "r2" | "supabase" }> {
  const ext = ALLOWED_MIME_TO_EXT[params.mimetype];
  if (!ext) {
    throw new Error("Unsupported image format. Please upload JPG, PNG, WebP, or AVIF.");
  }

  const filename = `${brandConfig.storeSlug}-${Date.now()}-${crypto.randomBytes(6).toString("hex")}.${ext}`;

  // 1. Supabase Storage (uses your existing Supabase project — zero extra account!)
  const canUseSupabase =
    env.storageDriver === "supabase" &&
    Boolean(env.supabase.url && env.supabase.serviceRoleKey && env.supabase.bucketName);

  if (canUseSupabase) {
    const objectPath = `${brandConfig.storeSlug}/${filename}`;
    const uploadEndpoint = `${env.supabase.url}/storage/v1/object/${encodeURIComponent(
      env.supabase.bucketName
    )}/${objectPath}`;

    const res = await fetch(uploadEndpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.supabase.serviceRoleKey}`,
        apikey: env.supabase.serviceRoleKey,
        "Content-Type": params.mimetype,
        "cache-control": "31536000",
        "x-upsert": "true",
      },
      body: new Uint8Array(params.buffer),
    });

    if (!res.ok) {
      const detail = await res.text();
      throw new Error(`Supabase Storage upload failed (${res.status}): ${detail}`);
    }

    return {
      url: `${env.supabase.url}/storage/v1/object/public/${encodeURIComponent(
        env.supabase.bucketName
      )}/${objectPath}`,
      filename,
      driver: "supabase",
    };
  }

  // 2. Cloudflare R2 (S3-compatible, zero egress fees)
  const canUseR2 =
    env.storageDriver === "r2" &&
    Boolean(env.r2.accountId && env.r2.accessKeyId && env.r2.secretAccessKey && env.r2.publicUrl);

  if (canUseR2) {
    const key = `${brandConfig.storeSlug}/${filename}`;
    await getR2Client().send(
      new PutObjectCommand({
        Bucket: env.r2.bucketName,
        Key: key,
        Body: params.buffer,
        ContentType: params.mimetype,
        CacheControl: "public, max-age=31536000, immutable",
      })
    );
    return {
      url: `${env.r2.publicUrl}/${key}`,
      filename,
      driver: "r2",
    };
  }

  // 3. Local Dev Fallback
  await fs.mkdir(env.uploadsDir, { recursive: true });
  await fs.writeFile(path.join(env.uploadsDir, filename), params.buffer);

  return {
    url: `${env.publicApiUrl}/uploads/${filename}`,
    filename,
    driver: "local",
  };
}
