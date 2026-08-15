import type { FastifyInstance } from "fastify";
import { createAccountSchema, seedDefaultsSchema, updateAccountSchema } from "./accounts.schemas";
import { AccountsService } from "./accounts.service";

export async function accountsRoutes(fastify: FastifyInstance) {
  const service = new AccountsService(fastify.prisma);

  fastify.post(
    "/companies/:companyId/accounts",
    { preHandler: [fastify.authenticate, fastify.requireCompanyRole("ACCOUNTANT")] },
    async (request, reply) => {
      const { companyId } = request.params as { companyId: string };
      const input = createAccountSchema.parse(request.body);
      const account = await service.create(companyId, input);
      return reply.status(201).send(account);
    },
  );

  fastify.post(
    "/companies/:companyId/accounts/seed-defaults",
    { preHandler: [fastify.authenticate, fastify.requireCompanyRole("ACCOUNTANT")] },
    async (request, reply) => {
      const { companyId } = request.params as { companyId: string };
      const input = seedDefaultsSchema.parse(request.body ?? {});
      const accounts = await service.seedDefaults(companyId, input.locale);
      return reply.status(201).send(accounts);
    },
  );

  fastify.get(
    "/companies/:companyId/accounts",
    { preHandler: [fastify.authenticate, fastify.requireCompanyRole("VIEWER")] },
    async (request) => {
      const { companyId } = request.params as { companyId: string };
      return service.list(companyId);
    },
  );

  fastify.get(
    "/companies/:companyId/accounts/:accountId",
    { preHandler: [fastify.authenticate, fastify.requireCompanyRole("VIEWER")] },
    async (request) => {
      const { companyId, accountId } = request.params as { companyId: string; accountId: string };
      return service.getById(companyId, accountId);
    },
  );

  fastify.patch(
    "/companies/:companyId/accounts/:accountId",
    { preHandler: [fastify.authenticate, fastify.requireCompanyRole("ACCOUNTANT")] },
    async (request) => {
      const { companyId, accountId } = request.params as { companyId: string; accountId: string };
      const input = updateAccountSchema.parse(request.body);
      return service.update(companyId, accountId, input);
    },
  );
}
