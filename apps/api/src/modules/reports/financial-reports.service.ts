import type { PrismaClient } from "@muhasebe/db";
import { NotFoundError } from "../../lib/errors";
import { Decimal } from "../../lib/money";
import { replayStockState } from "../inventory/stock-costing";

async function accountBalances(
  prisma: PrismaClient,
  companyId: string,
  types: ("ASSET" | "LIABILITY" | "EQUITY" | "REVENUE" | "EXPENSE")[],
  range: { from?: Date; to?: Date },
) {
  const accounts = await prisma.account.findMany({
    where: { companyId, type: { in: types } },
    orderBy: { code: "asc" },
  });

  const lines = await prisma.journalEntryLine.findMany({
    where: {
      account: { companyId, type: { in: types } },
      journalEntry: { companyId, status: "POSTED", entryDate: { gte: range.from, lte: range.to } },
    },
    select: { accountId: true, functionalDebit: true, functionalCredit: true },
  });

  const totals = new Map<string, Decimal>();
  for (const line of lines) {
    const current = totals.get(line.accountId) ?? new Decimal(0);
    totals.set(line.accountId, current.plus(line.functionalDebit).minus(line.functionalCredit));
  }

  return accounts
    .map((account) => {
      const netDebit = totals.get(account.id) ?? new Decimal(0);
      const balance = account.normalBalance === "DEBIT" ? netDebit : netDebit.negated();
      return { accountId: account.id, code: account.code, name: account.name, type: account.type, balance };
    })
    .filter((row) => !row.balance.isZero());
}

export class FinancialReportsService {
  constructor(private prisma: PrismaClient) {}

  // Bilanço: bir tarih itibarıyla kümülatif bakiyeler. Kapanış kaydı
  // yapılmadığı için cari dönem net kârı hesaplanıp Özkaynak'a otomatik
  // eklenir (Varlıklar = Borçlar + Özkaynak eşitliği her zaman korunur).
  async getBalanceSheet(companyId: string, asOf: Date = new Date()) {
    const [assets, liabilities, equity, revenue, expense] = await Promise.all([
      accountBalances(this.prisma, companyId, ["ASSET"], { to: asOf }),
      accountBalances(this.prisma, companyId, ["LIABILITY"], { to: asOf }),
      accountBalances(this.prisma, companyId, ["EQUITY"], { to: asOf }),
      accountBalances(this.prisma, companyId, ["REVENUE"], { to: asOf }),
      accountBalances(this.prisma, companyId, ["EXPENSE"], { to: asOf }),
    ]);

    const totalRevenue = revenue.reduce((acc, r) => acc.plus(r.balance), new Decimal(0));
    const totalExpense = expense.reduce((acc, r) => acc.plus(r.balance), new Decimal(0));
    const currentEarnings = totalRevenue.minus(totalExpense);

    const totalAssets = assets.reduce((acc, r) => acc.plus(r.balance), new Decimal(0));
    const totalLiabilities = liabilities.reduce((acc, r) => acc.plus(r.balance), new Decimal(0));
    const totalEquity = equity.reduce((acc, r) => acc.plus(r.balance), new Decimal(0)).plus(currentEarnings);

    return {
      asOf,
      assets,
      liabilities,
      equity: [...equity, { accountId: null, code: null, name: "Current Year Earnings", type: "EQUITY", balance: currentEarnings }],
      totalAssets,
      totalLiabilities,
      totalEquity,
      isBalanced: totalAssets.equals(totalLiabilities.plus(totalEquity)),
    };
  }

  // Gelir tablosu: bir dönem aralığındaki akış (gelir/gider), bakiye değil.
  async getIncomeStatement(companyId: string, range: { fiscalPeriodId?: string; from?: Date; to?: Date }) {
    let from = range.from;
    let to = range.to;

    if (range.fiscalPeriodId) {
      const period = await this.prisma.fiscalPeriod.findFirst({ where: { id: range.fiscalPeriodId, companyId } });
      if (!period) throw new NotFoundError("Fiscal period not found");
      from = period.startDate;
      to = period.endDate;
    }

    const [revenue, expense] = await Promise.all([
      accountBalances(this.prisma, companyId, ["REVENUE"], { from, to }),
      accountBalances(this.prisma, companyId, ["EXPENSE"], { from, to }),
    ]);

    const totalRevenue = revenue.reduce((acc, r) => acc.plus(r.balance), new Decimal(0));
    const totalExpense = expense.reduce((acc, r) => acc.plus(r.balance), new Decimal(0));

    return { from, to, revenue, expense, totalRevenue, totalExpense, netIncome: totalRevenue.minus(totalExpense) };
  }

  async getStockValuation(companyId: string, warehouseId?: string) {
    const items = await this.prisma.item.findMany({ where: { companyId }, orderBy: { sku: "asc" } });

    const rows = [];
    for (const item of items) {
      const movements = await this.prisma.stockMovement.findMany({
        where: { itemId: item.id, warehouseId },
        select: { type: true, quantity: true, unitCost: true, movementDate: true, createdAt: true },
      });
      const state = replayStockState(movements);
      if (state.quantityOnHand.isZero()) continue;

      rows.push({
        itemId: item.id,
        sku: item.sku,
        name: item.name,
        quantityOnHand: state.quantityOnHand,
        averageUnitCost: state.averageUnitCost,
        totalValue: state.totalValue,
      });
    }

    const totalValue = rows.reduce((acc, r) => acc.plus(r.totalValue), new Decimal(0));
    return { warehouseId: warehouseId ?? null, rows, totalValue };
  }
}
