import type { FastifyInstance } from "fastify";
import { JournalEntriesService } from "./journal-entries.service";
import { LedgerReportsService } from "./ledger-reports.service";
import {
  createJournalEntrySchema,
  ledgerQuerySchema,
  reverseJournalEntrySchema,
  trialBalanceQuerySchema,
  updateJournalEntrySchema,
} from "./ledger.schemas";

export async function ledgerRoutes(fastify: FastifyInstance) {
  const journalEntries = new JournalEntriesService(fastify.prisma);
  const reports = new LedgerReportsService(fastify.prisma);

  fastify.post(
    "/companies/:companyId/journal-entries",
    { preHandler: [fastify.authenticate, fastify.requireCompanyRole("ACCOUNTANT")] },
    async (request, reply) => {
      const { companyId } = request.params as { companyId: string };
      const input = createJournalEntrySchema.parse(request.body);
      const entry = await journalEntries.create(companyId, request.user!.id, input);
      return reply.status(201).send(entry);
    },
  );

  fastify.get(
    "/companies/:companyId/journal-entries",
    { preHandler: [fastify.authenticate, fastify.requireCompanyRole("VIEWER")] },
    async (request) => {
      const { companyId } = request.params as { companyId: string };
      const { status } = request.query as { status?: "DRAFT" | "POSTED" };
      return journalEntries.list(companyId, { status });
    },
  );

  fastify.get(
    "/companies/:companyId/journal-entries/:entryId",
    { preHandler: [fastify.authenticate, fastify.requireCompanyRole("VIEWER")] },
    async (request) => {
      const { companyId, entryId } = request.params as { companyId: string; entryId: string };
      return journalEntries.getById(companyId, entryId);
    },
  );

  fastify.patch(
    "/companies/:companyId/journal-entries/:entryId",
    { preHandler: [fastify.authenticate, fastify.requireCompanyRole("ACCOUNTANT")] },
    async (request) => {
      const { companyId, entryId } = request.params as { companyId: string; entryId: string };
      const input = updateJournalEntrySchema.parse(request.body);
      return journalEntries.update(companyId, entryId, input);
    },
  );

  fastify.post(
    "/companies/:companyId/journal-entries/:entryId/post",
    { preHandler: [fastify.authenticate, fastify.requireCompanyRole("ACCOUNTANT")] },
    async (request) => {
      const { companyId, entryId } = request.params as { companyId: string; entryId: string };
      return journalEntries.post(companyId, entryId, request.user!.id);
    },
  );

  fastify.post(
    "/companies/:companyId/journal-entries/:entryId/reverse",
    { preHandler: [fastify.authenticate, fastify.requireCompanyRole("ACCOUNTANT")] },
    async (request) => {
      const { companyId, entryId } = request.params as { companyId: string; entryId: string };
      const input = reverseJournalEntrySchema.parse(request.body ?? {});
      return journalEntries.reverse(companyId, entryId, request.user!.id, {
        reversalDate: input.reversalDate,
        description: input.description,
      });
    },
  );

  fastify.get(
    "/companies/:companyId/ledger/accounts/:accountId",
    { preHandler: [fastify.authenticate, fastify.requireCompanyRole("VIEWER")] },
    async (request) => {
      const { companyId, accountId } = request.params as { companyId: string; accountId: string };
      const query = ledgerQuerySchema.parse(request.query);
      return reports.getAccountLedger(companyId, accountId, query);
    },
  );

  fastify.get(
    "/companies/:companyId/reports/trial-balance",
    { preHandler: [fastify.authenticate, fastify.requireCompanyRole("VIEWER")] },
    async (request) => {
      const { companyId } = request.params as { companyId: string };
      const query = trialBalanceQuerySchema.parse(request.query);
      return reports.getTrialBalance(companyId, query);
    },
  );
}
