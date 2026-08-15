import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../src/app";
import { setupCompany } from "./helpers/fixtures";
import { resetDb } from "./helpers/reset-db";

describe("payments: cash/bank accounts, posting, allocation limits, cancellation", () => {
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

  async function createCashAccount(accessToken: string, companyId: string) {
    const res = await app.inject({
      method: "POST",
      url: `/companies/${companyId}/cash-bank-accounts`,
      headers: { authorization: `Bearer ${accessToken}` },
      payload: { type: "CASH", name: "Petty Cash", accountCode: "1010", accountName: "Petty Cash" },
    });
    expect(res.statusCode).toBe(201);
    return res.json();
  }

  async function createCustomer(accessToken: string, companyId: string, controlAccountId: string) {
    const res = await app.inject({
      method: "POST",
      url: `/companies/${companyId}/partners`,
      headers: { authorization: `Bearer ${accessToken}` },
      payload: { type: "CUSTOMER", name: "Buyer Co", controlAccountId },
    });
    return res.json();
  }

  async function createSalesInvoice(
    accessToken: string,
    companyId: string,
    partnerId: string,
    accountsByCode: Record<string, string>,
    amount: number,
  ) {
    const createRes = await app.inject({
      method: "POST",
      url: `/companies/${companyId}/invoices`,
      headers: { authorization: `Bearer ${accessToken}` },
      payload: {
        type: "SALES",
        partnerId,
        issueDate: "2026-03-01",
        lines: [{ accountId: accountsByCode["4000"], description: "Consulting", quantity: 1, unitPrice: amount }],
      },
    });
    const invoice = createRes.json();
    const postRes = await app.inject({
      method: "POST",
      url: `/companies/${companyId}/invoices/${invoice.id}/post`,
      headers: { authorization: `Bearer ${accessToken}` },
    });
    return postRes.json();
  }

  async function ledgerBalance(accessToken: string, companyId: string, accountId: string) {
    const res = await app.inject({
      method: "GET",
      url: `/companies/${companyId}/ledger/accounts/${accountId}`,
      headers: { authorization: `Bearer ${accessToken}` },
    });
    return res.json().endingBalance as string;
  }

  it("auto-creates the underlying GL account when creating a cash/bank account", async () => {
    const { accessToken, companyId } = await setupCompany(app);
    const cashAccount = await createCashAccount(accessToken, companyId);
    expect(cashAccount.account.code).toBe("1010");
    expect(cashAccount.account.normalBalance).toBe("DEBIT");
  });

  it("posts a receipt payment fully allocated to a sales invoice", async () => {
    const { accessToken, companyId, accountsByCode } = await setupCompany(app);
    const cashAccount = await createCashAccount(accessToken, companyId);
    const customer = await createCustomer(accessToken, companyId, accountsByCode["1100"]);
    const invoice = await createSalesInvoice(accessToken, companyId, customer.id, accountsByCode, 1000);

    const paymentRes = await app.inject({
      method: "POST",
      url: `/companies/${companyId}/payments`,
      headers: { authorization: `Bearer ${accessToken}` },
      payload: {
        direction: "RECEIPT",
        partnerId: customer.id,
        cashBankAccountId: cashAccount.id,
        amount: 1000,
        paymentDate: "2026-03-10",
        allocations: [{ invoiceId: invoice.id, amount: 1000 }],
      },
    });
    expect(paymentRes.statusCode).toBe(201);
    const payment = paymentRes.json();
    expect(payment.status).toBe("DRAFT");

    const postRes = await app.inject({
      method: "POST",
      url: `/companies/${companyId}/payments/${payment.id}/post`,
      headers: { authorization: `Bearer ${accessToken}` },
    });
    expect(postRes.statusCode).toBe(200);
    expect(postRes.json().status).toBe("POSTED");

    expect(await ledgerBalance(accessToken, companyId, cashAccount.accountId)).toBe("1000");
    expect(await ledgerBalance(accessToken, companyId, accountsByCode["1100"])).toBe("0"); // fully settled

    const statementRes = await app.inject({
      method: "GET",
      url: `/companies/${companyId}/partners/${customer.id}/statement`,
      headers: { authorization: `Bearer ${accessToken}` },
    });
    expect(statementRes.json().entries).toHaveLength(2); // invoice charge + payment settlement
  });

  it("rejects allocating more than an invoice's total across payments", async () => {
    const { accessToken, companyId, accountsByCode } = await setupCompany(app);
    const cashAccount = await createCashAccount(accessToken, companyId);
    const customer = await createCustomer(accessToken, companyId, accountsByCode["1100"]);
    const invoice = await createSalesInvoice(accessToken, companyId, customer.id, accountsByCode, 500);

    const overAllocated = await app.inject({
      method: "POST",
      url: `/companies/${companyId}/payments`,
      headers: { authorization: `Bearer ${accessToken}` },
      payload: {
        direction: "RECEIPT",
        partnerId: customer.id,
        cashBankAccountId: cashAccount.id,
        amount: 600,
        paymentDate: "2026-03-10",
        allocations: [{ invoiceId: invoice.id, amount: 600 }],
      },
    });
    expect(overAllocated.statusCode).toBe(409);
  });

  it("cancels a posted payment and reverses its GL effect", async () => {
    const { accessToken, companyId, accountsByCode } = await setupCompany(app);
    const cashAccount = await createCashAccount(accessToken, companyId);
    const customer = await createCustomer(accessToken, companyId, accountsByCode["1100"]);
    const invoice = await createSalesInvoice(accessToken, companyId, customer.id, accountsByCode, 300);

    const paymentRes = await app.inject({
      method: "POST",
      url: `/companies/${companyId}/payments`,
      headers: { authorization: `Bearer ${accessToken}` },
      payload: {
        direction: "RECEIPT",
        partnerId: customer.id,
        cashBankAccountId: cashAccount.id,
        amount: 300,
        paymentDate: "2026-03-10",
        allocations: [{ invoiceId: invoice.id, amount: 300 }],
      },
    });
    const payment = paymentRes.json();
    await app.inject({
      method: "POST",
      url: `/companies/${companyId}/payments/${payment.id}/post`,
      headers: { authorization: `Bearer ${accessToken}` },
    });

    const cancelRes = await app.inject({
      method: "POST",
      url: `/companies/${companyId}/payments/${payment.id}/cancel`,
      headers: { authorization: `Bearer ${accessToken}` },
    });
    expect(cancelRes.statusCode).toBe(200);
    expect(cancelRes.json().status).toBe("CANCELLED");

    expect(await ledgerBalance(accessToken, companyId, cashAccount.accountId)).toBe("0");
    expect(await ledgerBalance(accessToken, companyId, accountsByCode["1100"])).toBe("300"); // reopened
  });
});
