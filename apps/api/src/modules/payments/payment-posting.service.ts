import type { PrismaClient } from "@muhasebe/db";
import { ConflictError, NotFoundError } from "../../lib/errors";
import { JournalEntriesService } from "../ledger/journal-entries.service";

export class PaymentPostingService {
  constructor(private prisma: PrismaClient) {}

  async post(companyId: string, paymentId: string, userId: string) {
    return this.prisma.$transaction(async (tx) => {
      const payment = await tx.payment.findFirst({
        where: { id: paymentId, companyId },
        include: { partner: true, cashBankAccount: true },
      });
      if (!payment) throw new NotFoundError("Payment not found");
      if (payment.status !== "DRAFT") throw new ConflictError("Only draft payments can be posted");

      const journalEntries = new JournalEntriesService(tx);
      const amount = payment.amount.toNumber();

      const lines =
        payment.direction === "RECEIPT"
          ? [
              { accountId: payment.cashBankAccount.accountId, debit: amount, credit: 0, exchangeRate: 1 },
              {
                accountId: payment.partner.controlAccountId,
                partnerId: payment.partnerId,
                debit: 0,
                credit: amount,
                exchangeRate: 1,
              },
            ]
          : [
              {
                accountId: payment.partner.controlAccountId,
                partnerId: payment.partnerId,
                debit: amount,
                credit: 0,
                exchangeRate: 1,
              },
              { accountId: payment.cashBankAccount.accountId, debit: 0, credit: amount, exchangeRate: 1 },
            ];

      const entry = await journalEntries.create(companyId, userId, {
        entryDate: payment.paymentDate,
        reference: payment.reference,
        description: `${payment.direction === "RECEIPT" ? "Receipt from" : "Payment to"} partner ${payment.partnerId}`,
        lines,
      });
      const posted = await journalEntries.post(companyId, entry.id, userId);

      return tx.payment.update({
        where: { id: payment.id },
        data: { status: "POSTED", journalEntryId: posted.id, postedById: userId, postedAt: new Date() },
        include: { allocations: true, partner: true, cashBankAccount: { include: { account: true } } },
      });
    });
  }

  async cancel(companyId: string, paymentId: string, userId: string) {
    return this.prisma.$transaction(async (tx) => {
      const payment = await tx.payment.findFirst({ where: { id: paymentId, companyId } });
      if (!payment) throw new NotFoundError("Payment not found");
      if (payment.status !== "POSTED") throw new ConflictError("Only posted payments can be cancelled");
      if (!payment.journalEntryId) throw new ConflictError("Posted payment is missing its journal entry");

      const journalEntries = new JournalEntriesService(tx);
      const reversal = await journalEntries.reverse(companyId, payment.journalEntryId, userId, {
        description: `Cancellation of payment ${payment.id}`,
      });

      return tx.payment.update({
        where: { id: payment.id },
        data: {
          status: "CANCELLED",
          cancellationEntryId: reversal.id,
          cancelledById: userId,
          cancelledAt: new Date(),
        },
        include: { allocations: true, partner: true, cashBankAccount: { include: { account: true } } },
      });
    });
  }
}
