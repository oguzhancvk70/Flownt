import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../src/app";
import { setupCompany } from "./helpers/fixtures";
import { resetDb } from "./helpers/reset-db";

describe("accounting core: chart of accounts, journal entries, ledger, trial balance", () => {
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

  it("seeds a default chart of accounts for a new company", async () => {
    const { accessToken, companyId } = await setupCompany(app);
    const res = await app.inject({
      method: "GET",
      url: `/companies/${companyId}/accounts`,
      headers: { authorization: `Bearer ${accessToken}` },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().length).toBeGreaterThanOrEqual(10);
  });

  it("rejects an unbalanced journal entry", async () => {
    const { accessToken, companyId, accountsByCode } = await setupCompany(app);

    const res = await app.inject({
      method: "POST",
      url: `/companies/${companyId}/journal-entries`,
      headers: { authorization: `Bearer ${accessToken}` },
      payload: {
        entryDate: "2026-03-01",
        description: "Unbalanced test",
        lines: [
          { accountId: accountsByCode["1000"], debit: 100 },
          { accountId: accountsByCode["4000"], credit: 90 },
        ],
      },
    });

    expect(res.statusCode).toBe(409);
  });

  it("creates a balanced draft entry, posts it, and reflects it in the ledger and trial balance", async () => {
    const { accessToken, companyId, accountsByCode } = await setupCompany(app);

    const createRes = await app.inject({
      method: "POST",
      url: `/companies/${companyId}/journal-entries`,
      headers: { authorization: `Bearer ${accessToken}` },
      payload: {
        entryDate: "2026-03-01",
        description: "Cash sale",
        lines: [
          { accountId: accountsByCode["1000"], debit: 500 },
          { accountId: accountsByCode["4000"], credit: 500 },
        ],
      },
    });
    expect(createRes.statusCode).toBe(201);
    const entry = createRes.json();
    expect(entry.status).toBe("DRAFT");

    const postRes = await app.inject({
      method: "POST",
      url: `/companies/${companyId}/journal-entries/${entry.id}/post`,
      headers: { authorization: `Bearer ${accessToken}` },
    });
    expect(postRes.statusCode).toBe(200);
    expect(postRes.json().status).toBe("POSTED");

    const ledgerRes = await app.inject({
      method: "GET",
      url: `/companies/${companyId}/ledger/accounts/${accountsByCode["1000"]}`,
      headers: { authorization: `Bearer ${accessToken}` },
    });
    expect(ledgerRes.statusCode).toBe(200);
    expect(ledgerRes.json().endingBalance).toBe("500");

    const trialBalanceRes = await app.inject({
      method: "GET",
      url: `/companies/${companyId}/reports/trial-balance`,
      headers: { authorization: `Bearer ${accessToken}` },
    });
    expect(trialBalanceRes.statusCode).toBe(200);
    const tb = trialBalanceRes.json();
    expect(tb.isBalanced).toBe(true);
    expect(tb.totalDebit).toBe(tb.totalCredit);
  });

  it("prevents posting into a closed fiscal period", async () => {
    const { accessToken, companyId, accountsByCode, fiscalPeriodId } = await setupCompany(app);

    const createRes = await app.inject({
      method: "POST",
      url: `/companies/${companyId}/journal-entries`,
      headers: { authorization: `Bearer ${accessToken}` },
      payload: {
        entryDate: "2026-03-01",
        lines: [
          { accountId: accountsByCode["1000"], debit: 10 },
          { accountId: accountsByCode["4000"], credit: 10 },
        ],
      },
    });
    const entry = createRes.json();

    await app.inject({
      method: "POST",
      url: `/companies/${companyId}/fiscal-periods/${fiscalPeriodId}/close`,
      headers: { authorization: `Bearer ${accessToken}` },
    });

    const postRes = await app.inject({
      method: "POST",
      url: `/companies/${companyId}/journal-entries/${entry.id}/post`,
      headers: { authorization: `Bearer ${accessToken}` },
    });
    expect(postRes.statusCode).toBe(409);
  });

  it("reverses a posted entry and nets its ledger effect to zero", async () => {
    const { accessToken, companyId, accountsByCode } = await setupCompany(app);

    const createRes = await app.inject({
      method: "POST",
      url: `/companies/${companyId}/journal-entries`,
      headers: { authorization: `Bearer ${accessToken}` },
      payload: {
        entryDate: "2026-03-01",
        lines: [
          { accountId: accountsByCode["1000"], debit: 250 },
          { accountId: accountsByCode["4000"], credit: 250 },
        ],
      },
    });
    const entry = createRes.json();

    await app.inject({
      method: "POST",
      url: `/companies/${companyId}/journal-entries/${entry.id}/post`,
      headers: { authorization: `Bearer ${accessToken}` },
    });

    const reverseRes = await app.inject({
      method: "POST",
      url: `/companies/${companyId}/journal-entries/${entry.id}/reverse`,
      headers: { authorization: `Bearer ${accessToken}` },
      payload: { reversalDate: "2026-03-02" },
    });
    expect(reverseRes.statusCode).toBe(200);
    expect(reverseRes.json().status).toBe("POSTED");

    const secondReverseRes = await app.inject({
      method: "POST",
      url: `/companies/${companyId}/journal-entries/${entry.id}/reverse`,
      headers: { authorization: `Bearer ${accessToken}` },
    });
    expect(secondReverseRes.statusCode).toBe(409);

    const ledgerRes = await app.inject({
      method: "GET",
      url: `/companies/${companyId}/ledger/accounts/${accountsByCode["1000"]}`,
      headers: { authorization: `Bearer ${accessToken}` },
    });
    expect(ledgerRes.json().endingBalance).toBe("0");
  });
});
