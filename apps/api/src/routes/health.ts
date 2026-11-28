import type { FastifyInstance } from "fastify";
import { brandConfig } from "@saluxury/brand-config";
import { HealthResponseSchema } from "@saluxury/types";
import { checkDbStatus } from "../db";

export async function registerHealthRoutes(app: FastifyInstance) {
  app.get("/", async () => ({
    service: `${brandConfig.name} Commerce API`,
    status: "ok",
    docs: "/docs",
    health: "/health",
  }));

  app.get(
    "/health",
    {
      schema: {
        tags: ["System"],
        summary: "API & Cloud Database health check",
        response: {
          200: HealthResponseSchema,
        },
      },
    },
    async () => {
      const database = await checkDbStatus();
      return {
        status: database === "error" ? ("degraded" as const) : ("ok" as const),
        service: "saluxury-api",
        storeSlug: brandConfig.storeSlug,
        brandName: brandConfig.name,
        database,
        timestamp: new Date().toISOString(),
      };
    }
  );
}
