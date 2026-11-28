import type { FastifyReply, FastifyRequest } from "fastify";
import type { UserRole } from "@saluxury/types";

export interface JwtPayload {
  sub: string;
  email: string;
  role: UserRole;
  storeSlug: string;
}

declare module "@fastify/jwt" {
  interface FastifyJWT {
    payload: JwtPayload;
    user: JwtPayload;
  }
}

export async function requireAuth(request: FastifyRequest, reply: FastifyReply) {
  try {
    await request.jwtVerify();
  } catch {
    return reply.status(401).send({ message: "Authentication required." });
  }
}

export async function requireAdmin(request: FastifyRequest, reply: FastifyReply) {
  try {
    await request.jwtVerify();
  } catch {
    return reply.status(401).send({ message: "Admin authentication required." });
  }

  if (request.user.role !== "OWNER" && request.user.role !== "STAFF") {
    return reply.status(403).send({ message: "Merchant staff privileges required." });
  }
}
