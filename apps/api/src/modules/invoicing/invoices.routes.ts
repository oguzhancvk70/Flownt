import type { FastifyInstance } from "fastify";
import { InvoicePostingService } from "./invoice-posting.service";
import { createInvoiceSchema, updateInvoiceSchema } from "./invoices.schemas";
import { InvoicesService } from "./invoices.service";
import { createTaxRateSchema, updateTaxRateSchema } from "./tax-rates.schemas";
import { TaxRatesService } from "./tax-rates.service";

export async function invoicingRoutes(fastify: FastifyInstance) {
  const invoices = new InvoicesService(fastify.prisma);
  const posting = new InvoicePostingService(fastify.prisma);
  const taxRates = new TaxRatesService(fastify.prisma);

  // ── Tax rates ─────────────────────────────────────────────────────────
  fastify.post(
    "/companies/:companyId/tax-rates",
    { preHandler: [fastify.authenticate, fastify.requireCompanyRole("ACCOUNTANT")] },
    async (request, reply) => {
      const { companyId } = request.params as { companyId: string };
      const input = createTaxRateSchema.parse(request.body);
      const taxRate = await taxRates.create(companyId, input);
      return reply.status(201).send(taxRate);
    },
  );

  fastify.get(
    "/companies/:companyId/tax-rates",
    { preHandler: [fastify.authenticate, fastify.requireCompanyRole("VIEWER")] },
    async (request) => {
      const { companyId } = request.params as { companyId: string };
      return taxRates.list(companyId);
    },
  );

  fastify.patch(
    "/companies/:companyId/tax-rates/:taxRateId",
    { preHandler: [fastify.authenticate, fastify.requireCompanyRole("ACCOUNTANT")] },
    async (request) => {
      const { companyId, taxRateId } = request.params as { companyId: string; taxRateId: string };
      const input = updateTaxRateSchema.parse(request.body);
      return taxRates.update(companyId, taxRateId, input);
    },
  );

  // ── Invoices ──────────────────────────────────────────────────────────
  fastify.post(
    "/companies/:companyId/invoices",
    { preHandler: [fastify.authenticate, fastify.requireCompanyRole("ACCOUNTANT")] },
    async (request, reply) => {
      const { companyId } = request.params as { companyId: string };
      const input = createInvoiceSchema.parse(request.body);
      const invoice = await invoices.create(companyId, request.user!.id, input);
      return reply.status(201).send(invoice);
    },
  );

  fastify.get(
    "/companies/:companyId/invoices",
    { preHandler: [fastify.authenticate, fastify.requireCompanyRole("VIEWER")] },
    async (request) => {
      const { companyId } = request.params as { companyId: string };
      const { type, status } = request.query as { type?: "SALES" | "PURCHASE"; status?: string };
      return invoices.list(companyId, { type, status });
    },
  );

  fastify.get(
    "/companies/:companyId/invoices/:invoiceId",
    { preHandler: [fastify.authenticate, fastify.requireCompanyRole("VIEWER")] },
    async (request) => {
      const { companyId, invoiceId } = request.params as { companyId: string; invoiceId: string };
      return invoices.getById(companyId, invoiceId);
    },
  );

  fastify.patch(
    "/companies/:companyId/invoices/:invoiceId",
    { preHandler: [fastify.authenticate, fastify.requireCompanyRole("ACCOUNTANT")] },
    async (request) => {
      const { companyId, invoiceId } = request.params as { companyId: string; invoiceId: string };
      const input = updateInvoiceSchema.parse(request.body);
      return invoices.update(companyId, invoiceId, input);
    },
  );

  fastify.post(
    "/companies/:companyId/invoices/:invoiceId/post",
    { preHandler: [fastify.authenticate, fastify.requireCompanyRole("ACCOUNTANT")] },
    async (request) => {
      const { companyId, invoiceId } = request.params as { companyId: string; invoiceId: string };
      return posting.post(companyId, invoiceId, request.user!.id);
    },
  );

  fastify.post(
    "/companies/:companyId/invoices/:invoiceId/cancel",
    { preHandler: [fastify.authenticate, fastify.requireCompanyRole("ACCOUNTANT")] },
    async (request) => {
      const { companyId, invoiceId } = request.params as { companyId: string; invoiceId: string };
      return posting.cancel(companyId, invoiceId, request.user!.id);
    },
  );
}
