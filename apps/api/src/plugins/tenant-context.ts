import { ROLE_RANK, type CompanyRoleName } from "@muhasebe/shared";
import type { FastifyRequest } from "fastify";
import fp from "fastify-plugin";
import { ForbiddenError, UnauthorizedError } from "../lib/errors";

declare module "fastify" {
  interface FastifyRequest {
    tenant?: { companyId: string; role: CompanyRoleName };
  }
  interface FastifyInstance {
    requireCompanyRole: (minRole: CompanyRoleName) => (request: FastifyRequest) => Promise<void>;
  }
}

// companyId route param'ından okunur; kullanıcının o şirkete üyeliği ve
// rolü doğrulanır. Sonraki tüm iş modülleri (hesap planı, fatura, stok...)
// bu context üzerinden çalışır, böylece tenant izolasyonu tek yerden garanti edilir.
export const tenantContextPlugin = fp(async (fastify) => {
  fastify.decorate("requireCompanyRole", (minRole: CompanyRoleName) => {
    return async (request: FastifyRequest) => {
      if (!request.user) throw new UnauthorizedError();

      const { companyId } = request.params as { companyId?: string };
      if (!companyId) throw new ForbiddenError("Company not specified");

      const membership = await fastify.prisma.companyUser.findUnique({
        where: { userId_companyId: { userId: request.user.id, companyId } },
      });

      if (!membership) throw new ForbiddenError("Not a member of this company");

      const role = membership.role as CompanyRoleName;
      if (ROLE_RANK[role] < ROLE_RANK[minRole]) {
        throw new ForbiddenError(`Requires role ${minRole} or higher`);
      }

      request.tenant = { companyId, role };
    };
  });
});
