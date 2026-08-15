import type { FastifyInstance } from "fastify";
import { createFiscalPeriodSchema } from "./fiscal-periods.schemas";
import { FiscalPeriodsService } from "./fiscal-periods.service";

export async function fiscalPeriodsRoutes(fastify: FastifyInstance) {
  const service = new FiscalPeriodsService(fastify.prisma);

  fastify.post(
    "/companies/:companyId/fiscal-periods",
    { preHandler: [fastify.authenticate, fastify.requireCompanyRole("ACCOUNTANT")] },
    async (request, reply) => {
      const { companyId } = request.params as { companyId: string };
      const input = createFiscalPeriodSchema.parse(request.body);
      const period = await service.create(companyId, input);
      return reply.status(201).send(period);
    },
  );

  fastify.get(
    "/companies/:companyId/fiscal-periods",
    { preHandler: [fastify.authenticate, fastify.requireCompanyRole("VIEWER")] },
    async (request) => {
      const { companyId } = request.params as { companyId: string };
      return service.list(companyId);
    },
  );

  fastify.post(
    "/companies/:companyId/fiscal-periods/:periodId/close",
    { preHandler: [fastify.authenticate, fastify.requireCompanyRole("ACCOUNTANT")] },
    async (request) => {
      const { companyId, periodId } = request.params as { companyId: string; periodId: string };
      return service.close(companyId, periodId);
    },
  );

  fastify.post(
    "/companies/:companyId/fiscal-periods/:periodId/reopen",
    { preHandler: [fastify.authenticate, fastify.requireCompanyRole("ACCOUNTANT")] },
    async (request) => {
      const { companyId, periodId } = request.params as { companyId: string; periodId: string };
      return service.reopen(companyId, periodId);
    },
  );
}
