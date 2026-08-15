import type { FastifyRequest } from "fastify";
import fp from "fastify-plugin";
import { UnauthorizedError } from "../lib/errors";
import { verifyAccessToken } from "../lib/tokens";

declare module "fastify" {
  interface FastifyRequest {
    user?: { id: string; email: string };
  }
  interface FastifyInstance {
    authenticate: (request: FastifyRequest) => Promise<void>;
  }
}

export const authPlugin = fp(async (fastify) => {
  fastify.decorate("authenticate", async (request: FastifyRequest) => {
    const header = request.headers.authorization;
    if (!header?.startsWith("Bearer ")) {
      throw new UnauthorizedError("Missing bearer token");
    }

    const token = header.slice("Bearer ".length);
    try {
      const payload = await verifyAccessToken(token);
      request.user = { id: payload.sub, email: payload.email };
    } catch {
      throw new UnauthorizedError("Invalid or expired token");
    }
  });
});
