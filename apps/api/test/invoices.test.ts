import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../src/app";
import { createItem, createWarehouse, setupCompany } from "./helpers/fixtures";
import { resetDb } from "./helpers/reset-db";

describe("invoicing: sales/purchase posting, stock, cari, and cancellation", () => {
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

  async function createPartner(
    accessToken: string,
    companyId: string,
    type: "CUSTOMER" | "VENDOR",
    controlAccountId: string,
  ) {
    const res = await app.inject({
      method: "POST",
      url: `/companies/${companyId}/partners`,
      headers: { authorization: `Bearer ${accessToken}` },
      payload: { type, name: type === "CUSTOMER" ? "Buyer Co" : "Supplier Co", controlAccountId },
    });
    expect(res.statusCode).toBe(201);
    return res.json();
  }

  async function createTaxRate(accessToken: string, companyId: string, taxAccountId: string) {
    const res = await app.inject({
      method: "POST",
      url: `/companies/${companyId}/tax-rates`,
      headers: { authorization: `Bearer ${accessToken}` },
      payload: { name: "VAT 20%", rate: 0.2, taxAccountId },
    });
    expect(res.statusCode).toBe(201);
    return res.json();
  }

  async function ledgerBalance(accessToken: string, companyId: string, accountId: string) {
    const res = await app.inject({
      method: "GET",
      url: `/companies/${companyId}/ledger/accounts/${accountId}`,
      headers: { authorization: `Bearer ${accessToken}` },
    });
    return res.json().endingBalance as string;
  }

  it("posts a purchase invoice: receives stock, debits inventory, credits AP, and posts tax", async () => {
    const { accessToken, companyId, accountsByCode } = await setupCompany(app);
    const warehouse = await createWarehouse(app, accessToken, companyId);
    const item = await createItem(app, accessToken, companyId, accountsByCode);
    const vendor = await createPartner(accessToken, companyId, "VENDOR", accountsByCode["2000"]);
    const taxRate = await createTaxRate(accessToken, companyId, accountsByCode["2100"]);

    const createRes = await app.inject({
      method: "POST",
      url: `/companies/${companyId}/invoices`,
      headers: { authorization: `Bearer ${accessToken}` },
      payload: {
        type: "PURCHASE",
        partnerId: vendor.id,
        issueDate: "2026-03-01",
        warehouseId: warehouse.id,
        lines: [{ itemId: item.id, description: "Widgets", quantity: 10, unitPrice: 20, taxRateId: taxRate.id }],
      },
    });
    expect(createRes.statusCode).toBe(201);
    const invoice = createRes.json();
    expect(invoice.status).toBe("DRAFT");
    expect(invoice.number).toMatch(/^PI-/);

    const postRes = await app.inject({
      method: "POST",
      url: `/companies/${companyId}/invoices/${invoice.id}/post`,
      headers: { authorization: `Bearer ${accessToken}` },
    });
    expect(postRes.statusCode).toBe(200);
    expect(postRes.json().status).toBe("POSTED");

    expect(await ledgerBalance(accessToken, companyId, accountsByCode["1200"])).toBe("200"); // 10 * 20
    expect(await ledgerBalance(accessToken, companyId, accountsByCode["2000"])).toBe("240"); // 200 + 20% tax
    expect(await ledgerBalance(accessToken, companyId, accountsByCode["2100"])).toBe("-40"); // debited (input tax)

    const stockRes = await app.inject({
      method: "GET",
      url: `/companies/${companyId}/items/${item.id}/stock`,
      headers: { authorization: `Bearer ${accessToken}` },
    });
    expect(stockRes.json().quantityOnHand).toBe("10");
  });

  it("posts a sales invoice: issues stock at costed COGS, credits revenue, debits AR, and posts tax", async () => {
    const { accessToken, companyId, accountsByCode } = await setupCompany(app);
    const warehouse = await createWarehouse(app, accessToken, companyId);
    const item = await createItem(app, accessToken, companyId, accountsByCode);
    const vendor = await createPartner(accessToken, companyId, "VENDOR", accountsByCode["2000"]);
    const customer = await createPartner(accessToken, companyId, "CUSTOMER", accountsByCode["1100"]);
    const taxRate = await createTaxRate(accessToken, companyId, accountsByCode["2100"]);

    // Stock the warehouse first via a purchase invoice
    const purchaseRes = await app.inject({
      method: "POST",
      url: `/companies/${companyId}/invoices`,
      headers: { authorization: `Bearer ${accessToken}` },
      payload: {
        type: "PURCHASE",
        partnerId: vendor.id,
        issueDate: "2026-03-01",
        warehouseId: warehouse.id,
        lines: [{ itemId: item.id, description: "Widgets", quantity: 10, unitPrice: 20 }],
      },
    });
    await app.inject({
      method: "POST",
      url: `/companies/${companyId}/invoices/${purchaseRes.json().id}/post`,
      headers: { authorization: `Bearer ${accessToken}` },
    });

    const saleRes = await app.inject({
      method: "POST",
      url: `/companies/${companyId}/invoices`,
      headers: { authorization: `Bearer ${accessToken}` },
      payload: {
        type: "SALES",
        partnerId: customer.id,
        issueDate: "2026-03-05",
        warehouseId: warehouse.id,
        lines: [{ itemId: item.id, description: "Widgets", quantity: 4, unitPrice: 50, taxRateId: taxRate.id }],
      },
    });
    const sale = saleRes.json();

    const postRes = await app.inject({
      method: "POST",
      url: `/companies/${companyId}/invoices/${sale.id}/post`,
      headers: { authorization: `Bearer ${accessToken}` },
    });
    expect(postRes.statusCode).toBe(200);

    expect(await ledgerBalance(accessToken, companyId, accountsByCode["4000"])).toBe("200"); // 4 * 50 revenue
    expect(await ledgerBalance(accessToken, companyId, accountsByCode["1100"])).toBe("240"); // 200 + 20% tax
    expect(await ledgerBalance(accessToken, companyId, accountsByCode["5000"])).toBe("80"); // 4 units @ cost 20
    // Inventory: +200 from purchase, -80 COGS from sale = 120
    expect(await ledgerBalance(accessToken, companyId, accountsByCode["1200"])).toBe("120");

    const stockRes = await app.inject({
      method: "GET",
      url: `/companies/${companyId}/items/${item.id}/stock`,
      headers: { authorization: `Bearer ${accessToken}` },
    });
    expect(stockRes.json().quantityOnHand).toBe("6");

    const statementRes = await app.inject({
      method: "GET",
      url: `/companies/${companyId}/partners/${customer.id}/statement`,
      headers: { authorization: `Bearer ${accessToken}` },
    });
    expect(statementRes.json().endingBalance).toBe("240");
  });

  it("rejects posting a sales invoice that would oversell available stock", async () => {
    const { accessToken, companyId, accountsByCode } = await setupCompany(app);
    const warehouse = await createWarehouse(app, accessToken, companyId);
    const item = await createItem(app, accessToken, companyId, accountsByCode);
    const customer = await createPartner(accessToken, companyId, "CUSTOMER", accountsByCode["1100"]);

    const saleRes = await app.inject({
      method: "POST",
      url: `/companies/${companyId}/invoices`,
      headers: { authorization: `Bearer ${accessToken}` },
      payload: {
        type: "SALES",
        partnerId: customer.id,
        issueDate: "2026-03-05",
        warehouseId: warehouse.id,
        lines: [{ itemId: item.id, description: "Widgets", quantity: 1, unitPrice: 50 }],
      },
    });
    const sale = saleRes.json();

    const postRes = await app.inject({
      method: "POST",
      url: `/companies/${companyId}/invoices/${sale.id}/post`,
      headers: { authorization: `Bearer ${accessToken}` },
    });
    expect(postRes.statusCode).toBe(409);

    const stockRes = await app.inject({
      method: "GET",
      url: `/companies/${companyId}/items/${item.id}/stock`,
      headers: { authorization: `Bearer ${accessToken}` },
    });
    expect(stockRes.json().quantityOnHand).toBe("0"); // no partial movement leaked from the failed transaction
  });

  it("cancels a posted sales invoice: reverses the journal entry and restores stock", async () => {
    const { accessToken, companyId, accountsByCode } = await setupCompany(app);
    const warehouse = await createWarehouse(app, accessToken, companyId);
    const item = await createItem(app, accessToken, companyId, accountsByCode);
    const vendor = await createPartner(accessToken, companyId, "VENDOR", accountsByCode["2000"]);
    const customer = await createPartner(accessToken, companyId, "CUSTOMER", accountsByCode["1100"]);

    const purchaseRes = await app.inject({
      method: "POST",
      url: `/companies/${companyId}/invoices`,
      headers: { authorization: `Bearer ${accessToken}` },
      payload: {
        type: "PURCHASE",
        partnerId: vendor.id,
        issueDate: "2026-03-01",
        warehouseId: warehouse.id,
        lines: [{ itemId: item.id, description: "Widgets", quantity: 10, unitPrice: 20 }],
      },
    });
    await app.inject({
      method: "POST",
      url: `/companies/${companyId}/invoices/${purchaseRes.json().id}/post`,
      headers: { authorization: `Bearer ${accessToken}` },
    });

    const saleRes = await app.inject({
      method: "POST",
      url: `/companies/${companyId}/invoices`,
      headers: { authorization: `Bearer ${accessToken}` },
      payload: {
        type: "SALES",
        partnerId: customer.id,
        issueDate: "2026-03-05",
        warehouseId: warehouse.id,
        lines: [{ itemId: item.id, description: "Widgets", quantity: 4, unitPrice: 50 }],
      },
    });
    const sale = saleRes.json();
    await app.inject({
      method: "POST",
      url: `/companies/${companyId}/invoices/${sale.id}/post`,
      headers: { authorization: `Bearer ${accessToken}` },
    });

    const cancelRes = await app.inject({
      method: "POST",
      url: `/companies/${companyId}/invoices/${sale.id}/cancel`,
      headers: { authorization: `Bearer ${accessToken}` },
    });
    expect(cancelRes.statusCode).toBe(200);
    expect(cancelRes.json().status).toBe("CANCELLED");

    expect(await ledgerBalance(accessToken, companyId, accountsByCode["1100"])).toBe("0");
    expect(await ledgerBalance(accessToken, companyId, accountsByCode["4000"])).toBe("0");
    expect(await ledgerBalance(accessToken, companyId, accountsByCode["1200"])).toBe("200"); // back to post-purchase level

    const stockRes = await app.inject({
      method: "GET",
      url: `/companies/${companyId}/items/${item.id}/stock`,
      headers: { authorization: `Bearer ${accessToken}` },
    });
    expect(stockRes.json().quantityOnHand).toBe("10");

    const secondCancel = await app.inject({
      method: "POST",
      url: `/companies/${companyId}/invoices/${sale.id}/cancel`,
      headers: { authorization: `Bearer ${accessToken}` },
    });
    expect(secondCancel.statusCode).toBe(409);
  });
});
