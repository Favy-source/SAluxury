import { PrismaClient } from "@prisma/client";
import { env } from "./env";

let prismaInstance: PrismaClient | null = null;

export function getDb(): PrismaClient | null {
  if (!env.databaseUrl) {
    return null;
  }
  if (!prismaInstance) {
    prismaInstance = new PrismaClient();
  }
  return prismaInstance;
}

export async function checkDbStatus(): Promise<"connected" | "unconfigured" | "error"> {
  const db = getDb();
  if (!db) return "unconfigured";
  try {
    await db.$queryRaw`SELECT 1`;
    return "connected";
  } catch {
    return "error";
  }
}
