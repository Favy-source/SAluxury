import fs from "node:fs";
import Fastify from "fastify";
import cookie from "@fastify/cookie";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import jwt from "@fastify/jwt";
import multipart from "@fastify/multipart";
import rateLimit from "@fastify/rate-limit";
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
import { redactUrlForLogs } from "./utils/security";
import { registerHealthRoutes } from "./routes/health";
import { registerAuthRoutes } from "./routes/auth";
import { registerStorefrontRoutes } from "./routes/storefront";
import { registerCatalogRoutes } from "./routes/catalog";
import { registerAdminRoutes } from "./routes/admin";
import { registerCheckoutRoutes } from "./routes/checkout";

declare module "fastify" {
  interface FastifyRequest {
    rawBody?: string;
  }
}

export async function buildServer(opts?: { trustProxyHops?: number }) {
  const hops = opts?.trustProxyHops ?? env.trustProxyHops;
  const app = Fastify({
    // Exact hop count prevents attackers from spoofing leftmost X-Forwarded-For values
    // to bypass IP rate limits (1 hop behind Render in production, false in local dev).
    trustProxy: hops > 0 ? (_address: string, hop: number) => hop < hops : false,
    logger: {
      redact: [
        "req.headers.authorization",
        "req.headers.cookie",
        "req.headers['x-order-token']",
        "req.headers['x-order-email']",
      ],
      serializers: {
        req(request) {
          return {
            method: request.method,
            url: redactUrlForLogs(request.url),
            host: request.host,
            remoteAddress: request.ip,
          };
        },
      },
    },
  });

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  // Preserve exact raw JSON body string for cryptographic webhook signature verification
  app.addContentTypeParser("application/json", { parseAs: "string" }, (req, body, done) => {
    const raw = typeof body === "string" ? body : body.toString("utf8");
    req.rawBody = raw;
    if (!raw) {
      done(null, {});
      return;
    }
    try {
      done(null, JSON.parse(raw));
    } catch (err) {
      done(err as Error, undefined);
    }
  });

  await app.register(helmet, {
    contentSecurityPolicy: env.enableApiDocs ? false : undefined,
    crossOriginResourcePolicy: { policy: "cross-origin" },
  });

  // Fail closed when CORS_ORIGINS is empty instead of reflecting arbitrary origins
  await app.register(cors, {
    origin: env.corsOrigins.length > 0 ? env.corsOrigins : false,
    credentials: true,
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "X-Requested-With",
      "X-Session-Scope",
      "X-Order-Token",
      "X-Order-Email",
    ],
  });

  await app.register(rateLimit, {
    global: true,
    max: 120,
    timeWindow: "1 minute",
  });

  await app.register(cookie);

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
    list: false,
  });

  if (env.enableApiDocs) {
    await app.register(swagger, {
      openapi: {
        info: {
          title: `${brandConfig.name} Commerce API`,
          description:
            "White-label luxury clothing & accessories commerce, CMS, media, and Merchant Studio API",
          version: "0.4.0",
        },
      },
      transform: jsonSchemaTransform,
    });

    await app.register(swaggerUi, {
      routePrefix: "/docs",
    });
  }

  await registerHealthRoutes(app);
  await registerAuthRoutes(app);
  await registerStorefrontRoutes(app);
  await registerCatalogRoutes(app);
  await registerCheckoutRoutes(app);
  await registerAdminRoutes(app);

  return app;
}
