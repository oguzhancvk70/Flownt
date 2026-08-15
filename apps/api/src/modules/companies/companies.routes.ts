import type { FastifyInstance } from "fastify";
import { addMemberSchema, createCompanySchema } from "./companies.schemas";
import { CompaniesService } from "./companies.service";

export async function companiesRoutes(fastify: FastifyInstance) {
  const service = new CompaniesService(fastify.prisma);

  fastify.post("/companies", { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const input = createCompanySchema.parse(request.body);
    const company = await service.create(request.user!.id, input);
    return reply.status(201).send(company);
  });

  fastify.get("/companies", { preHandler: [fastify.authenticate] }, async (request) => {
    return service.listForUser(request.user!.id);
  });

  fastify.post(
    "/companies/:companyId/members",
    { preHandler: [fastify.authenticate, fastify.requireCompanyRole("ADMIN")] },
    async (request, reply) => {
      const { companyId } = request.params as { companyId: string };
      const input = addMemberSchema.parse(request.body);
      const member = await service.addMember(companyId, input);
      return reply.status(201).send(member);
    },
  );

  fastify.get(
    "/companies/:companyId/members",
    { preHandler: [fastify.authenticate, fastify.requireCompanyRole("VIEWER")] },
    async (request) => {
      const { companyId } = request.params as { companyId: string };
      return service.listMembers(companyId);
    },
  );
}
