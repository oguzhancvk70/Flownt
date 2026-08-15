import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../src/app";
import { postManualEntry, setupCompany } from "./helpers/fixtures";
import { resetDb } from "./helpers/reset-db";

describe("business partners: cari statements and aging", () => {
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

  async function createCustomer(accessToken: string, companyId: string, controlAccountId: string) {
    const res = await app.inject({
      method: "POST",
      url: `/companies/${companyId}/partners`,
      headers: { authorization: `Bearer ${accessToken}` },
      payload: { type: "CUSTOMER", name: "Acme Buyer", controlAccountId },
    });
    expect(res.statusCode).toBe(201);
    return res.json();
  }

  it("computes a partner statement running balance from posted entries against the control account", async () => {
    const { accessToken, companyId, accountsByCode } = await setupCompany(app);
    const customer = await createCustomer(accessToken, companyId, accountsByCode["1100"]);

    // Charge (invoice-like): debit AR, credit revenue
    await postManualEntry(app, accessToken, companyId, {
      entryDate: "2026-03-01",
      description: "Invoice 1",
      lines: [
        { accountId: accountsByCode["1100"], partnerId: customer.id, debit: 1000 },
        { accountId: accountsByCode["4000"], credit: 1000 },
      ],
    });

    // Partial payment: credit AR, debit cash
    await postManualEntry(app, accessToken, companyId, {
      entryDate: "2026-03-15",
      description: "Payment 1",
      lines: [
        { accountId: accountsByCode["1000"], debit: 400 },
        { accountId: accountsByCode["1100"], partnerId: customer.id, credit: 400 },
      ],
    });

    const res = await app.inject({
      method: "GET",
      url: `/companies/${companyId}/partners/${customer.id}/statement`,
      headers: { authorization: `Bearer ${accessToken}` },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.entries).toHaveLength(2);
    expect(body.endingBalance).toBe("600");
  });

  it("lists partner balances", async () => {
    const { accessToken, companyId, accountsByCode } = await setupCompany(app);
    const customer = await createCustomer(accessToken, companyId, accountsByCode["1100"]);

    await postManualEntry(app, accessToken, companyId, {
      entryDate: "2026-03-01",
      lines: [
        { accountId: accountsByCode["1100"], partnerId: customer.id, debit: 250 },
        { accountId: accountsByCode["4000"], credit: 250 },
      ],
    });

    const res = await app.inject({
      method: "GET",
      url: `/companies/${companyId}/partners/balances`,
      headers: { authorization: `Bearer ${accessToken}` },
    });
    expect(res.statusCode).toBe(200);
    const balances = res.json();
    expect(balances).toHaveLength(1);
    expect(balances[0].balance).toBe("250");
  });

  it("buckets open charges into aging periods relative to asOf date", async () => {
    const { accessToken, companyId, accountsByCode } = await setupCompany(app);
    const customer = await createCustomer(accessToken, companyId, accountsByCode["1100"]);

    // Old, unpaid charge -> should land in the 90+ bucket relative to asOf
    await postManualEntry(app, accessToken, companyId, {
      entryDate: "2026-01-01",
      lines: [
        { accountId: accountsByCode["1100"], partnerId: customer.id, debit: 800 },
        { accountId: accountsByCode["4000"], credit: 800 },
      ],
    });

    // Recent charge -> should land in the 0-30 bucket
    await postManualEntry(app, accessToken, companyId, {
      entryDate: "2026-04-20",
      lines: [
        { accountId: accountsByCode["1100"], partnerId: customer.id, debit: 200 },
        { accountId: accountsByCode["4000"], credit: 200 },
      ],
    });

    const res = await app.inject({
      method: "GET",
      url: `/companies/${companyId}/partners/aging?asOf=2026-04-30`,
      headers: { authorization: `Bearer ${accessToken}` },
    });
    expect(res.statusCode).toBe(200);
    const [row] = res.json();
    expect(row.totalOpen).toBe("1000");
    expect(row.buckets.days_over_90).toBe("800");
    expect(row.buckets.current_0_30).toBe("200");
  });
});
