import fs from "node:fs";
import Fastify from "fastify";
import cors from "@fastify/cors";
import jwt from "@fastify/jwt";
import multipart from "@fastify/multipart";
import fastifyStatic from "@fastify/static";
import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import {
  serializerCompiler,
  validatorCompiler,
  jsonSchemaTransform,
} from "fastify-type-provider-zod";
import { brandConfig } from "@saluxury/brand-config";
import { env } from "./env";
import { registerHealthRoutes } from "./routes/health";
import { registerAuthRoutes } from "./routes/auth";
import { registerStorefrontRoutes } from "./routes/storefront";
import { registerCatalogRoutes } from "./routes/catalog";
import { registerAdminRoutes } from "./routes/admin";
import { registerCheckoutRoutes } from "./routes/checkout";

export async function buildServer() {
  const app = Fastify({
    logger: true,
  });

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  await app.register(cors, {
    origin: env.corsOrigins.length > 0 ? env.corsOrigins : true,
    credentials: true,
  });

  await app.register(jwt, {
    secret: env.jwtSecret,
  });

  await app.register(multipart, {
    limits: {
      fileSize: 10 * 1024 * 1024, // 10MB max per luxury product photo
      files: 1,
    },
  });

  // Local media fallback serving at /uploads/* when STORAGE_DRIVER=local
  fs.mkdirSync(env.uploadsDir, { recursive: true });
  await app.register(fastifyStatic, {
    root: env.uploadsDir,
    prefix: "/uploads/",
    decorateReply: false,
  });

  await app.register(swagger, {
    openapi: {
      info: {
        title: `${brandConfig.name} Commerce API`,
        description:
          "White-label luxury clothing & accessories commerce, CMS, media, and Merchant Studio API",
        version: "0.2.0",
      },
    },
    transform: jsonSchemaTransform,
  });

  await app.register(swaggerUi, {
    routePrefix: "/docs",
  });

  await registerHealthRoutes(app);
  await registerAuthRoutes(app);
  await registerStorefrontRoutes(app);
  await registerCatalogRoutes(app);
  await registerCheckoutRoutes(app);
  await registerAdminRoutes(app);

  return app;
}
