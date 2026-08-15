import type { FastifyInstance } from "fastify";
import { loginSchema, refreshSchema, registerSchema, updateProfileSchema } from "./auth.schemas";
import { AuthService } from "./auth.service";

export async function authRoutes(fastify: FastifyInstance) {
  const service = new AuthService(fastify.prisma);

  fastify.post("/auth/register", async (request, reply) => {
    const input = registerSchema.parse(request.body);
    const result = await service.register(input);
    return reply.status(201).send(result);
  });

  fastify.post("/auth/login", async (request, reply) => {
    const input = loginSchema.parse(request.body);
    const result = await service.login(input);
    return reply.send(result);
  });

  fastify.post("/auth/refresh", async (request, reply) => {
    const input = refreshSchema.parse(request.body);
    const result = await service.refresh(input.refreshToken);
    return reply.send(result);
  });

  fastify.post("/auth/logout", async (request, reply) => {
    const input = refreshSchema.parse(request.body);
    await service.logout(input.refreshToken);
    return reply.status(204).send();
  });

  fastify.get("/auth/me", { preHandler: [fastify.authenticate] }, async (request) => {
    const user = await service.getProfile(request.user!.id);
    return { user };
  });

  fastify.patch("/auth/me", { preHandler: [fastify.authenticate] }, async (request) => {
    const input = updateProfileSchema.parse(request.body);
    const user = await service.updateProfile(request.user!.id, input);
    return { user };
  });
}
