import type { FastifyInstance } from "fastify";
import { createCashBankAccountSchema } from "./cash-bank-accounts.schemas";
import { CashBankAccountsService } from "./cash-bank-accounts.service";
import { PaymentPostingService } from "./payment-posting.service";
import { createPaymentSchema } from "./payments.schemas";
import { PaymentsService } from "./payments.service";

export async function paymentsRoutes(fastify: FastifyInstance) {
  const cashBankAccounts = new CashBankAccountsService(fastify.prisma);
  const payments = new PaymentsService(fastify.prisma);
  const posting = new PaymentPostingService(fastify.prisma);

  // ── Cash/bank accounts ───────────────────────────────────────────────
  fastify.post(
    "/companies/:companyId/cash-bank-accounts",
    { preHandler: [fastify.authenticate, fastify.requireCompanyRole("ACCOUNTANT")] },
    async (request, reply) => {
      const { companyId } = request.params as { companyId: string };
      const input = createCashBankAccountSchema.parse(request.body);
      const account = await cashBankAccounts.create(companyId, input);
      return reply.status(201).send(account);
    },
  );

  fastify.get(
    "/companies/:companyId/cash-bank-accounts",
    { preHandler: [fastify.authenticate, fastify.requireCompanyRole("VIEWER")] },
    async (request) => {
      const { companyId } = request.params as { companyId: string };
      return cashBankAccounts.list(companyId);
    },
  );

  // ── Payments ──────────────────────────────────────────────────────────
  fastify.post(
    "/companies/:companyId/payments",
    { preHandler: [fastify.authenticate, fastify.requireCompanyRole("ACCOUNTANT")] },
    async (request, reply) => {
      const { companyId } = request.params as { companyId: string };
      const input = createPaymentSchema.parse(request.body);
      const payment = await payments.create(companyId, request.user!.id, input);
      return reply.status(201).send(payment);
    },
  );

  fastify.get(
    "/companies/:companyId/payments",
    { preHandler: [fastify.authenticate, fastify.requireCompanyRole("VIEWER")] },
    async (request) => {
      const { companyId } = request.params as { companyId: string };
      const { status } = request.query as { status?: string };
      return payments.list(companyId, { status });
    },
  );

  fastify.get(
    "/companies/:companyId/payments/:paymentId",
    { preHandler: [fastify.authenticate, fastify.requireCompanyRole("VIEWER")] },
    async (request) => {
      const { companyId, paymentId } = request.params as { companyId: string; paymentId: string };
      return payments.getById(companyId, paymentId);
    },
  );

  fastify.post(
    "/companies/:companyId/payments/:paymentId/post",
    { preHandler: [fastify.authenticate, fastify.requireCompanyRole("ACCOUNTANT")] },
    async (request) => {
      const { companyId, paymentId } = request.params as { companyId: string; paymentId: string };
      return posting.post(companyId, paymentId, request.user!.id);
    },
  );

  fastify.post(
    "/companies/:companyId/payments/:paymentId/cancel",
    { preHandler: [fastify.authenticate, fastify.requireCompanyRole("ACCOUNTANT")] },
    async (request) => {
      const { companyId, paymentId } = request.params as { companyId: string; paymentId: string };
      return posting.cancel(companyId, paymentId, request.user!.id);
    },
  );
}
