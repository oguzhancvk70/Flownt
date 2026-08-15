import { z } from "zod";
import type { FastifyInstance } from "fastify";
import { FinancialReportsService } from "./financial-reports.service";

const balanceSheetQuerySchema = z.object({ asOf: z.coerce.date().optional() });
const incomeStatementQuerySchema = z.object({
  fiscalPeriodId: z.string().uuid().optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
});
const stockValuationQuerySchema = z.object({ warehouseId: z.string().uuid().optional() });

export async function reportsRoutes(fastify: FastifyInstance) {
  const reports = new FinancialReportsService(fastify.prisma);

  fastify.get(
    "/companies/:companyId/reports/balance-sheet",
    { preHandler: [fastify.authenticate, fastify.requireCompanyRole("VIEWER")] },
    async (request) => {
      const { companyId } = request.params as { companyId: string };
      const query = balanceSheetQuerySchema.parse(request.query);
      return reports.getBalanceSheet(companyId, query.asOf);
    },
  );

  fastify.get(
    "/companies/:companyId/reports/income-statement",
    { preHandler: [fastify.authenticate, fastify.requireCompanyRole("VIEWER")] },
    async (request) => {
      const { companyId } = request.params as { companyId: string };
      const query = incomeStatementQuerySchema.parse(request.query);
      return reports.getIncomeStatement(companyId, query);
    },
  );

  fastify.get(
    "/companies/:companyId/reports/stock-valuation",
    { preHandler: [fastify.authenticate, fastify.requireCompanyRole("VIEWER")] },
    async (request) => {
      const { companyId } = request.params as { companyId: string };
      const query = stockValuationQuerySchema.parse(request.query);
      return reports.getStockValuation(companyId, query.warehouseId);
    },
  );
}
