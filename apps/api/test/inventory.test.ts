import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../src/app";
import { createItem, createWarehouse, setupCompany } from "./helpers/fixtures";
import { resetDb } from "./helpers/reset-db";

describe("inventory: costing, stock guard, and automatic GL postings", () => {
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

  async function receive(
    accessToken: string,
    companyId: string,
    itemId: string,
    warehouseId: string,
    quantity: number,
    unitCost: number,
    date: string,
    contraAccountId: string,
  ) {
    const res = await app.inject({
      method: "POST",
      url: `/companies/${companyId}/stock-movements`,
      headers: { authorization: `Bearer ${accessToken}` },
      payload: { itemId, warehouseId, type: "RECEIPT", quantity, unitCost, movementDate: date, contraAccountId },
    });
    expect(res.statusCode).toBe(201);
    return res.json();
  }

  it("computes weighted-average cost on issue", async () => {
    const { accessToken, companyId, accountsByCode } = await setupCompany(app);
    const warehouse = await createWarehouse(app, accessToken, companyId);
    const item = await createItem(app, accessToken, companyId, accountsByCode, { costingMethod: "WEIGHTED_AVERAGE" });

    // 10 units @ 10 = 100, then 10 units @ 20 = 200 -> total 20 units, value 300, avg = 15
    await receive(accessToken, companyId, item.id, warehouse.id, 10, 10, "2026-02-01", accountsByCode["2000"]);
    await receive(accessToken, companyId, item.id, warehouse.id, 10, 20, "2026-02-02", accountsByCode["2000"]);

    const issueRes = await app.inject({
      method: "POST",
      url: `/companies/${companyId}/stock-movements`,
      headers: { authorization: `Bearer ${accessToken}` },
      payload: { itemId: item.id, warehouseId: warehouse.id, type: "ISSUE", quantity: 5, movementDate: "2026-02-03" },
    });
    expect(issueRes.statusCode).toBe(201);
    expect(issueRes.json().movement.unitCost).toBe("15");

    const levelRes = await app.inject({
      method: "GET",
      url: `/companies/${companyId}/items/${item.id}/stock`,
      headers: { authorization: `Bearer ${accessToken}` },
    });
    expect(levelRes.json().quantityOnHand).toBe("15");
  });

  it("computes FIFO cost on issue, consuming the oldest layer first", async () => {
    const { accessToken, companyId, accountsByCode } = await setupCompany(app);
    const warehouse = await createWarehouse(app, accessToken, companyId);
    const item = await createItem(app, accessToken, companyId, accountsByCode, { costingMethod: "FIFO" });

    await receive(accessToken, companyId, item.id, warehouse.id, 10, 10, "2026-02-01", accountsByCode["2000"]);
    await receive(accessToken, companyId, item.id, warehouse.id, 10, 20, "2026-02-02", accountsByCode["2000"]);

    // Issuing 12 consumes all 10 of the first layer (@10) + 2 of the second (@20)
    // -> total cost 100 + 40 = 140, unit cost = 140/12 = 11.6667
    const issueRes = await app.inject({
      method: "POST",
      url: `/companies/${companyId}/stock-movements`,
      headers: { authorization: `Bearer ${accessToken}` },
      payload: { itemId: item.id, warehouseId: warehouse.id, type: "ISSUE", quantity: 12, movementDate: "2026-02-03" },
    });
    expect(issueRes.statusCode).toBe(201);
    expect(issueRes.json().movement.unitCost).toBe("11.6667");
  });

  it("rejects an issue that exceeds quantity on hand", async () => {
    const { accessToken, companyId, accountsByCode } = await setupCompany(app);
    const warehouse = await createWarehouse(app, accessToken, companyId);
    const item = await createItem(app, accessToken, companyId, accountsByCode);

    await receive(accessToken, companyId, item.id, warehouse.id, 5, 10, "2026-02-01", accountsByCode["2000"]);

    const issueRes = await app.inject({
      method: "POST",
      url: `/companies/${companyId}/stock-movements`,
      headers: { authorization: `Bearer ${accessToken}` },
      payload: { itemId: item.id, warehouseId: warehouse.id, type: "ISSUE", quantity: 6, movementDate: "2026-02-02" },
    });
    expect(issueRes.statusCode).toBe(409);
  });

  it("posts a balanced journal entry to the inventory and contra accounts on receipt", async () => {
    const { accessToken, companyId, accountsByCode } = await setupCompany(app);
    const warehouse = await createWarehouse(app, accessToken, companyId);
    const item = await createItem(app, accessToken, companyId, accountsByCode);

    const result = await receive(accessToken, companyId, item.id, warehouse.id, 10, 25, "2026-02-01", accountsByCode["2000"]);
    expect(result.journalEntry.status).toBe("POSTED");

    const inventoryLedger = await app.inject({
      method: "GET",
      url: `/companies/${companyId}/ledger/accounts/${accountsByCode["1200"]}`,
      headers: { authorization: `Bearer ${accessToken}` },
    });
    expect(inventoryLedger.json().endingBalance).toBe("250");

    const payableLedger = await app.inject({
      method: "GET",
      url: `/companies/${companyId}/ledger/accounts/${accountsByCode["2000"]}`,
      headers: { authorization: `Bearer ${accessToken}` },
    });
    // Accounts Payable is CREDIT-normal, so a credit of 250 shows as +250
    expect(payableLedger.json().endingBalance).toBe("250");
  });
});
