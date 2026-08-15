import type { PrismaClient } from "@muhasebe/db";
import { NotFoundError } from "../../lib/errors";
import { Decimal } from "../../lib/money";

export class LedgerReportsService {
  constructor(private prisma: PrismaClient) {}

  async getAccountLedger(companyId: string, accountId: string, range: { from?: Date; to?: Date }) {
    const account = await this.prisma.account.findFirst({ where: { id: accountId, companyId } });
    if (!account) throw new NotFoundError("Account not found");

    const lines = await this.prisma.journalEntryLine.findMany({
      where: {
        accountId,
        journalEntry: {
          companyId,
          status: "POSTED",
          entryDate: { gte: range.from, lte: range.to },
        },
      },
      include: { journalEntry: { select: { entryDate: true, reference: true, description: true, id: true } } },
      orderBy: [{ journalEntry: { entryDate: "asc" } }, { journalEntry: { createdAt: "asc" } }, { lineNumber: "asc" }],
    });

    const isDebitNormal = account.normalBalance === "DEBIT";
    let runningBalance = new Decimal(0);

    const entries = lines.map((line) => {
      const delta = isDebitNormal
        ? line.functionalDebit.minus(line.functionalCredit)
        : line.functionalCredit.minus(line.functionalDebit);
      runningBalance = runningBalance.plus(delta);

      return {
        journalEntryId: line.journalEntry.id,
        entryDate: line.journalEntry.entryDate,
        reference: line.journalEntry.reference,
        description: line.description ?? line.journalEntry.description,
        debit: line.functionalDebit,
        credit: line.functionalCredit,
        runningBalance,
      };
    });

    return { account, entries, endingBalance: runningBalance };
  }

  async getTrialBalance(companyId: string, filters: { fiscalPeriodId?: string; from?: Date; to?: Date }) {
    let from = filters.from;
    let to = filters.to;

    if (filters.fiscalPeriodId) {
      const period = await this.prisma.fiscalPeriod.findFirst({
        where: { id: filters.fiscalPeriodId, companyId },
      });
      if (!period) throw new NotFoundError("Fiscal period not found");
      from = period.startDate;
      to = period.endDate;
    }

    const accounts = await this.prisma.account.findMany({ where: { companyId }, orderBy: { code: "asc" } });

    const lines = await this.prisma.journalEntryLine.findMany({
      where: {
        journalEntry: { companyId, status: "POSTED", entryDate: { gte: from, lte: to } },
      },
      select: { accountId: true, functionalDebit: true, functionalCredit: true },
    });

    const totalsByAccount = new Map<string, { debit: Decimal; credit: Decimal }>();
    for (const line of lines) {
      const current = totalsByAccount.get(line.accountId) ?? { debit: new Decimal(0), credit: new Decimal(0) };
      current.debit = current.debit.plus(line.functionalDebit);
      current.credit = current.credit.plus(line.functionalCredit);
      totalsByAccount.set(line.accountId, current);
    }

    const rows = accounts
      .map((account) => {
        const totals = totalsByAccount.get(account.id) ?? { debit: new Decimal(0), credit: new Decimal(0) };
        return {
          accountId: account.id,
          code: account.code,
          name: account.name,
          type: account.type,
          debit: totals.debit,
          credit: totals.credit,
        };
      })
      .filter((row) => !row.debit.isZero() || !row.credit.isZero());

    const totalDebit = rows.reduce((acc, row) => acc.plus(row.debit), new Decimal(0));
    const totalCredit = rows.reduce((acc, row) => acc.plus(row.credit), new Decimal(0));

    return { rows, totalDebit, totalCredit, isBalanced: totalDebit.equals(totalCredit) };
  }
}
