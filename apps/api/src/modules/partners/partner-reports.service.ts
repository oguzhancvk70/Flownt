import type { PrismaClient } from "@muhasebe/db";
import { NotFoundError } from "../../lib/errors";
import { Decimal } from "../../lib/money";

const AGING_BUCKETS = ["current_0_30", "days_31_60", "days_61_90", "days_over_90"] as const;
type AgingBucket = (typeof AGING_BUCKETS)[number];

export class PartnerReportsService {
  constructor(private prisma: PrismaClient) {}

  async getStatement(companyId: string, partnerId: string, range: { from?: Date; to?: Date }) {
    const partner = await this.getPartnerWithAccount(companyId, partnerId);
    const isDebitNormal = partner.controlAccount.normalBalance === "DEBIT";

    const lines = await this.prisma.journalEntryLine.findMany({
      where: {
        partnerId,
        journalEntry: { companyId, status: "POSTED", entryDate: { gte: range.from, lte: range.to } },
      },
      include: { journalEntry: { select: { id: true, entryDate: true, reference: true, description: true } } },
      orderBy: [{ journalEntry: { entryDate: "asc" } }, { journalEntry: { createdAt: "asc" } }],
    });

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

    return { partner, entries, endingBalance: runningBalance };
  }

  async listBalances(companyId: string, filters: { type?: "CUSTOMER" | "VENDOR" | "BOTH" } = {}) {
    const partners = await this.prisma.businessPartner.findMany({
      where: { companyId, type: filters.type },
      include: { controlAccount: true },
      orderBy: { name: "asc" },
    });

    const results = [];
    for (const partner of partners) {
      const isDebitNormal = partner.controlAccount.normalBalance === "DEBIT";
      const lines = await this.prisma.journalEntryLine.findMany({
        where: { partnerId: partner.id, journalEntry: { companyId, status: "POSTED" } },
        select: { functionalDebit: true, functionalCredit: true },
      });

      const balance = lines.reduce((acc, line) => {
        const delta = isDebitNormal
          ? line.functionalDebit.minus(line.functionalCredit)
          : line.functionalCredit.minus(line.functionalDebit);
        return acc.plus(delta);
      }, new Decimal(0));

      results.push({ partnerId: partner.id, name: partner.name, type: partner.type, balance });
    }

    return results;
  }

  // Açık kalem yaşlandırması: ödemeler FIFO mantığıyla en eski borç
  // kalemlerine düşülür, kalan açık tutar tarihe göre kovalara ayrılır.
  async getAgingReport(companyId: string, asOf: Date = new Date()) {
    const partners = await this.prisma.businessPartner.findMany({
      where: { companyId },
      include: { controlAccount: true },
      orderBy: { name: "asc" },
    });

    const results = [];
    for (const partner of partners) {
      const isDebitNormal = partner.controlAccount.normalBalance === "DEBIT";

      const lines = await this.prisma.journalEntryLine.findMany({
        where: {
          partnerId: partner.id,
          journalEntry: { companyId, status: "POSTED", entryDate: { lte: asOf } },
        },
        include: { journalEntry: { select: { entryDate: true } } },
        orderBy: [{ journalEntry: { entryDate: "asc" } }, { journalEntry: { createdAt: "asc" } }],
      });

      const openCharges: { date: Date; remaining: Decimal }[] = [];
      let unappliedCredit = new Decimal(0);

      for (const line of lines) {
        const signed = isDebitNormal
          ? line.functionalDebit.minus(line.functionalCredit)
          : line.functionalCredit.minus(line.functionalDebit);

        if (signed.greaterThan(0)) {
          openCharges.push({ date: line.journalEntry.entryDate, remaining: signed });
          continue;
        }

        let settlement = signed.abs();
        for (const charge of openCharges) {
          if (settlement.isZero()) break;
          if (charge.remaining.isZero()) continue;
          const applied = Decimal.min(charge.remaining, settlement);
          charge.remaining = charge.remaining.minus(applied);
          settlement = settlement.minus(applied);
        }
        if (settlement.greaterThan(0)) unappliedCredit = unappliedCredit.plus(settlement);
      }

      const buckets: Record<AgingBucket, Decimal> = {
        current_0_30: new Decimal(0),
        days_31_60: new Decimal(0),
        days_61_90: new Decimal(0),
        days_over_90: new Decimal(0),
      };

      for (const charge of openCharges) {
        if (charge.remaining.isZero()) continue;
        const ageDays = Math.floor((asOf.getTime() - charge.date.getTime()) / (1000 * 60 * 60 * 24));
        const bucket: AgingBucket =
          ageDays <= 30 ? "current_0_30" : ageDays <= 60 ? "days_31_60" : ageDays <= 90 ? "days_61_90" : "days_over_90";
        buckets[bucket] = buckets[bucket].plus(charge.remaining);
      }

      const totalOpen = AGING_BUCKETS.reduce((acc, bucket) => acc.plus(buckets[bucket]), new Decimal(0));
      if (totalOpen.isZero() && unappliedCredit.isZero()) continue;

      results.push({
        partnerId: partner.id,
        name: partner.name,
        type: partner.type,
        totalOpen,
        unappliedCredit,
        buckets,
      });
    }

    return results;
  }

  private async getPartnerWithAccount(companyId: string, partnerId: string) {
    const partner = await this.prisma.businessPartner.findFirst({
      where: { id: partnerId, companyId },
      include: { controlAccount: true },
    });
    if (!partner) throw new NotFoundError("Business partner not found");
    return partner;
  }
}
