import type { FastifyInstance } from "fastify";
import { PartnerReportsService } from "./partner-reports.service";
import { agingQuerySchema, createPartnerSchema, statementQuerySchema, updatePartnerSchema } from "./partners.schemas";
import { PartnersService } from "./partners.service";

export async function partnersRoutes(fastify: FastifyInstance) {
  const service = new PartnersService(fastify.prisma);
  const reports = new PartnerReportsService(fastify.prisma);

  fastify.post(
    "/companies/:companyId/partners",
    { preHandler: [fastify.authenticate, fastify.requireCompanyRole("ACCOUNTANT")] },
    async (request, reply) => {
      const { companyId } = request.params as { companyId: string };
      const input = createPartnerSchema.parse(request.body);
      const partner = await service.create(companyId, input);
      return reply.status(201).send(partner);
    },
  );

  fastify.get(
    "/companies/:companyId/partners",
    { preHandler: [fastify.authenticate, fastify.requireCompanyRole("VIEWER")] },
    async (request) => {
      const { companyId } = request.params as { companyId: string };
      const { type } = request.query as { type?: "CUSTOMER" | "VENDOR" | "BOTH" };
      return service.list(companyId, { type });
    },
  );

  fastify.get(
    "/companies/:companyId/partners/balances",
    { preHandler: [fastify.authenticate, fastify.requireCompanyRole("VIEWER")] },
    async (request) => {
      const { companyId } = request.params as { companyId: string };
      const { type } = request.query as { type?: "CUSTOMER" | "VENDOR" | "BOTH" };
      return reports.listBalances(companyId, { type });
    },
  );

  fastify.get(
    "/companies/:companyId/partners/aging",
    { preHandler: [fastify.authenticate, fastify.requireCompanyRole("VIEWER")] },
    async (request) => {
      const { companyId } = request.params as { companyId: string };
      const query = agingQuerySchema.parse(request.query);
      return reports.getAgingReport(companyId, query.asOf);
    },
  );

  fastify.get(
    "/companies/:companyId/partners/:partnerId",
    { preHandler: [fastify.authenticate, fastify.requireCompanyRole("VIEWER")] },
    async (request) => {
      const { companyId, partnerId } = request.params as { companyId: string; partnerId: string };
      return service.getById(companyId, partnerId);
    },
  );

  fastify.patch(
    "/companies/:companyId/partners/:partnerId",
    { preHandler: [fastify.authenticate, fastify.requireCompanyRole("ACCOUNTANT")] },
    async (request) => {
      const { companyId, partnerId } = request.params as { companyId: string; partnerId: string };
      const input = updatePartnerSchema.parse(request.body);
      return service.update(companyId, partnerId, input);
    },
  );

  fastify.get(
    "/companies/:companyId/partners/:partnerId/statement",
    { preHandler: [fastify.authenticate, fastify.requireCompanyRole("VIEWER")] },
    async (request) => {
      const { companyId, partnerId } = request.params as { companyId: string; partnerId: string };
      const query = statementQuerySchema.parse(request.query);
      return reports.getStatement(companyId, partnerId, query);
    },
  );
}
