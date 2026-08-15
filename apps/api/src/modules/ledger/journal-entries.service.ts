import type { Prisma } from "@muhasebe/db";
import type { PrismaOrTx } from "../../lib/db";
import { ConflictError, NotFoundError } from "../../lib/errors";
import { Decimal } from "../../lib/money";
import type { CreateJournalEntryInput, JournalEntryLineInput } from "./ledger.schemas";

const ZERO = new Decimal(0);

export class JournalEntriesService {
  constructor(private prisma: PrismaOrTx) {}

  async create(companyId: string, createdById: string, input: CreateJournalEntryInput) {
    const company = await this.prisma.company.findUniqueOrThrow({ where: { id: companyId } });
    const period = await this.resolveOpenPeriod(companyId, input.entryDate);
    const preparedLines = this.prepareLines(input.lines, company.functionalCurrency);

    return this.prisma.journalEntry.create({
      data: {
        companyId,
        fiscalPeriodId: period.id,
        entryDate: input.entryDate,
        reference: input.reference ?? null,
        description: input.description ?? null,
        status: "DRAFT",
        sourceType: "MANUAL",
        createdById,
        lines: { create: preparedLines },
      },
      include: { lines: true },
    });
  }

  async update(companyId: string, entryId: string, input: CreateJournalEntryInput) {
    const entry = await this.getById(companyId, entryId);
    if (entry.status !== "DRAFT") throw new ConflictError("Only draft entries can be edited");

    const company = await this.prisma.company.findUniqueOrThrow({ where: { id: companyId } });
    const period = await this.resolveOpenPeriod(companyId, input.entryDate);
    const preparedLines = this.prepareLines(input.lines, company.functionalCurrency);

    await this.prisma.journalEntryLine.deleteMany({ where: { journalEntryId: entryId } });
    return this.prisma.journalEntry.update({
      where: { id: entryId },
      data: {
        fiscalPeriodId: period.id,
        entryDate: input.entryDate,
        reference: input.reference ?? null,
        description: input.description ?? null,
        lines: { create: preparedLines },
      },
      include: { lines: true },
    });
  }

  async post(companyId: string, entryId: string, postedById: string) {
    const entry = await this.getById(companyId, entryId);
    if (entry.status !== "DRAFT") throw new ConflictError("Only draft entries can be posted");

    const period = await this.prisma.fiscalPeriod.findUniqueOrThrow({ where: { id: entry.fiscalPeriodId } });
    if (period.status !== "OPEN") throw new ConflictError("Cannot post into a closed fiscal period");

    return this.prisma.journalEntry.update({
      where: { id: entryId },
      data: { status: "POSTED", postedById, postedAt: new Date() },
      include: { lines: true },
    });
  }

  async reverse(
    companyId: string,
    entryId: string,
    postedById: string,
    options: { reversalDate?: Date; description?: string | null },
  ) {
    const entry = await this.getById(companyId, entryId, { include: { lines: true, reversedBy: true } });
    if (entry.status !== "POSTED") throw new ConflictError("Only posted entries can be reversed");
    if (entry.reversedBy) throw new ConflictError("This entry has already been reversed");

    const reversalDate = options.reversalDate ?? new Date();
    const period = await this.resolveOpenPeriod(companyId, reversalDate);

    return this.prisma.journalEntry.create({
      data: {
        companyId,
        fiscalPeriodId: period.id,
        entryDate: reversalDate,
        reference: entry.reference,
        description: options.description ?? `Reversal of entry ${entry.id}`,
        status: "POSTED",
        sourceType: "REVERSAL",
        sourceId: entry.id,
        reversalOfId: entry.id,
        createdById: postedById,
        postedById,
        postedAt: new Date(),
        lines: {
          create: entry.lines.map((line, index) => ({
            accountId: line.accountId,
            partnerId: line.partnerId,
            currency: line.currency,
            exchangeRate: line.exchangeRate,
            debit: line.credit,
            credit: line.debit,
            functionalDebit: line.functionalCredit,
            functionalCredit: line.functionalDebit,
            description: line.description,
            lineNumber: index + 1,
          })),
        },
      },
      include: { lines: true },
    });
  }

  async list(companyId: string, filters: { status?: "DRAFT" | "POSTED" } = {}) {
    return this.prisma.journalEntry.findMany({
      where: { companyId, status: filters.status },
      orderBy: [{ entryDate: "desc" }, { createdAt: "desc" }],
      include: { lines: true },
    });
  }

  async getById(
    companyId: string,
    entryId: string,
    opts: { include?: Prisma.JournalEntryInclude } = { include: { lines: true } },
  ) {
    const entry = await this.prisma.journalEntry.findFirst({
      where: { id: entryId, companyId },
      include: opts.include ?? { lines: true },
    });
    if (!entry) throw new NotFoundError("Journal entry not found");
    return entry;
  }

  private prepareLines(lines: JournalEntryLineInput[], functionalCurrency: string) {
    let runningDebit = ZERO;
    let runningCredit = ZERO;

    const prepared = lines.map((line, index) => {
      const debit = new Decimal(line.debit);
      const credit = new Decimal(line.credit);
      const exchangeRate = new Decimal(line.exchangeRate);

      const hasDebit = debit.greaterThan(0);
      const hasCredit = credit.greaterThan(0);
      if (hasDebit === hasCredit) {
        throw new ConflictError(
          `Line ${index + 1}: exactly one of debit or credit must be greater than zero`,
        );
      }

      const functionalDebit = debit.times(exchangeRate);
      const functionalCredit = credit.times(exchangeRate);
      runningDebit = runningDebit.plus(functionalDebit);
      runningCredit = runningCredit.plus(functionalCredit);

      return {
        accountId: line.accountId,
        partnerId: line.partnerId ?? null,
        currency: line.currency ?? functionalCurrency,
        exchangeRate,
        debit,
        credit,
        functionalDebit,
        functionalCredit,
        description: line.description ?? null,
        lineNumber: index + 1,
      };
    });

    if (!runningDebit.equals(runningCredit)) {
      throw new ConflictError(
        `Journal entry is not balanced: total debit ${runningDebit.toString()} != total credit ${runningCredit.toString()}`,
      );
    }

    return prepared;
  }

  private async resolveOpenPeriod(companyId: string, date: Date) {
    const period = await this.prisma.fiscalPeriod.findFirst({
      where: { companyId, startDate: { lte: date }, endDate: { gte: date } },
    });
    if (!period) throw new NotFoundError("No fiscal period covers this entry date");
    if (period.status !== "OPEN") throw new ConflictError("Cannot write into a closed fiscal period");
    return period;
  }
}
