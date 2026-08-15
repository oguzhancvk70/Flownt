import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../src/app";
import { postManualEntry, setupCompany } from "./helpers/fixtures";
import { resetDb } from "./helpers/reset-db";

describe("financial reports: balance sheet, income statement, stock valuation", () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildApp();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await resetDb(app.prisma);
  });

  it("keeps the balance sheet balanced (assets = liabilities + equity) including current-year earnings", async () => {
    const { accessToken, companyId, accountsByCode } = await setupCompany(app);

    // Owner invests cash -> Dr Cash / Cr Share Capital
    await postManualEntry(app, accessToken, companyId, {
      entryDate: "2026-01-05",
      lines: [
        { accountId: accountsByCode["1000"], debit: 5000 },
        { accountId: accountsByCode["3000"], credit: 5000 },
      ],
    });

    // A sale on credit -> Dr AR / Cr Revenue
    await postManualEntry(app, accessToken, companyId, {
      entryDate: "2026-02-01",
      lines: [
        { accountId: accountsByCode["1100"], debit: 800 },
        { accountId: accountsByCode["4000"], credit: 800 },
      ],
    });

    // An expense paid in cash -> Dr Opex / Cr Cash
    await postManualEntry(app, accessToken, companyId, {
      entryDate: "2026-02-10",
      lines: [
        { accountId: accountsByCode["6000"], debit: 300 },
        { accountId: accountsByCode["1000"], credit: 300 },
      ],
    });

    const res = await app.inject({
      method: "GET",
      url: `/companies/${companyId}/reports/balance-sheet?asOf=2026-12-31`,
      headers: { authorization: `Bearer ${accessToken}` },
    });
    expect(res.statusCode).toBe(200);
    const bs = res.json();
    expect(bs.isBalanced).toBe(true);
    // 5000 (capital) - 300 (cash out) + 800 (AR) = 5500 assets; equity = 5000 capital + 500 net income = 5500
    expect(bs.totalAssets).toBe("5500");
    expect(bs.totalEquity).toBe("5500");
  });

  it("computes an income statement for a date range matching posted revenue and expense", async () => {
    const { accessToken, companyId, accountsByCode } = await setupCompany(app);

    await postManualEntry(app, accessToken, companyId, {
      entryDate: "2026-02-01",
      lines: [
        { accountId: accountsByCode["1100"], debit: 1000 },
        { accountId: accountsByCode["4000"], credit: 1000 },
      ],
    });
    await postManualEntry(app, accessToken, companyId, {
      entryDate: "2026-02-15",
      lines: [
        { accountId: accountsByCode["6000"], debit: 400 },
        { accountId: accountsByCode["1000"], credit: 400 },
      ],
    });

    const res = await app.inject({
      method: "GET",
      url: `/companies/${companyId}/reports/income-statement?from=2026-01-01&to=2026-12-31`,
      headers: { authorization: `Bearer ${accessToken}` },
    });
    expect(res.statusCode).toBe(200);
    const is = res.json();
    expect(is.totalRevenue).toBe("1000");
    expect(is.totalExpense).toBe("400");
    expect(is.netIncome).toBe("600");
  });

  it("reports stock valuation reflecting on-hand quantity and weighted-average cost", async () => {
    const { accessToken, companyId, accountsByCode } = await setupCompany(app);

    const warehouseRes = await app.inject({
      method: "POST",
      url: `/companies/${companyId}/warehouses`,
      headers: { authorization: `Bearer ${accessToken}` },
      payload: { code: "MAIN", name: "Main" },
    });
    const warehouse = warehouseRes.json();

    const itemRes = await app.inject({
      method: "POST",
      url: `/companies/${companyId}/items`,
      headers: { authorization: `Bearer ${accessToken}` },
      payload: {
        sku: "GADGET",
        name: "Gadget",
        unit: "pcs",
        costingMethod: "WEIGHTED_AVERAGE",
        inventoryAccountId: accountsByCode["1200"],
        cogsAccountId: accountsByCode["5000"],
        revenueAccountId: accountsByCode["4000"],
      },
    });
    const item = itemRes.json();

    await app.inject({
      method: "POST",
      url: `/companies/${companyId}/stock-movements`,
      headers: { authorization: `Bearer ${accessToken}` },
      payload: {
        itemId: item.id,
        warehouseId: warehouse.id,
        type: "RECEIPT",
        quantity: 20,
        unitCost: 5,
        movementDate: "2026-02-01",
        contraAccountId: accountsByCode["2000"],
      },
    });

    const res = await app.inject({
      method: "GET",
      url: `/companies/${companyId}/reports/stock-valuation`,
      headers: { authorization: `Bearer ${accessToken}` },
    });
    expect(res.statusCode).toBe(200);
    const report = res.json();
    expect(report.rows).toHaveLength(1);
    expect(report.rows[0].quantityOnHand).toBe("20");
    expect(report.rows[0].totalValue).toBe("100");
    expect(report.totalValue).toBe("100");
  });
});
