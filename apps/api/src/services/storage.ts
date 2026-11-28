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
}): Promise<{ url: string; filename: string; driver: "local" | "r2" }> {
  const ext = ALLOWED_MIME_TO_EXT[params.mimetype];
  if (!ext) {
    throw new Error("Unsupported image format. Please upload JPG, PNG, WebP, or AVIF.");
  }

  const filename = `${brandConfig.storeSlug}-${Date.now()}-${crypto.randomBytes(6).toString("hex")}.${ext}`;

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

  await fs.mkdir(env.uploadsDir, { recursive: true });
  await fs.writeFile(path.join(env.uploadsDir, filename), params.buffer);

  return {
    url: `${env.publicApiUrl}/uploads/${filename}`,
    filename,
    driver: "local",
  };
}
