"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Badge, Button, Card, ErrorText, Field, Input, PageHeader, Select, Spinner, Table } from "@/components/ui";
import { api } from "@/lib/api";
import { useCompany } from "@/lib/company-context";
import { rawErrorMessage } from "@/lib/format-error";
import { useT } from "@/lib/i18n";
import type { BusinessPartner, CashBankAccount, Invoice, Payment, PaymentDirection } from "@/lib/types";

const STATUS_TONE = { DRAFT: "neutral", POSTED: "success", CANCELLED: "danger" } as const;

interface AllocationDraft {
  invoiceId: string;
  amount: string;
}

export default function PaymentsPage() {
  const t = useT();
  const { currentCompany } = useCompany();
  const [tab, setTab] = useState<"payments" | "accounts">("payments");

  const [payments, setPayments] = useState<Payment[]>([]);
  const [cashBankAccounts, setCashBankAccounts] = useState<CashBankAccount[]>([]);
  const [partners, setPartners] = useState<BusinessPartner[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showPaymentForm, setShowPaymentForm] = useState(false);
  const [direction, setDirection] = useState<PaymentDirection>("RECEIPT");
  const [partnerId, setPartnerId] = useState("");
  const [cashBankAccountId, setCashBankAccountId] = useState("");
  const [amount, setAmount] = useState("");
  const [paymentDate, setPaymentDate] = useState("");
  const [allocations, setAllocations] = useState<AllocationDraft[]>([]);

  const [showAccountForm, setShowAccountForm] = useState(false);
  const [accountKind, setAccountKind] = useState<"CASH" | "BANK">("CASH");
  const [accountName, setAccountName] = useState("");
  const [accountCode, setAccountCode] = useState("");
  const [accountGlName, setAccountGlName] = useState("");

  async function load() {
    if (!currentCompany) return;
    setIsLoading(true);
    const [paymentList, cashBankList, partnerList] = await Promise.all([
      api.get<Payment[]>(`/companies/${currentCompany.id}/payments`),
      api.get<CashBankAccount[]>(`/companies/${currentCompany.id}/cash-bank-accounts`),
      api.get<BusinessPartner[]>(`/companies/${currentCompany.id}/partners`),
    ]);
    setPayments(paymentList);
    setCashBankAccounts(cashBankList);
    setPartners(partnerList);
    setIsLoading(false);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentCompany]);

  useEffect(() => {
    if (!currentCompany || !partnerId) {
      setInvoices([]);
      return;
    }
    const invoiceType = direction === "RECEIPT" ? "SALES" : "PURCHASE";
    api
      .get<Invoice[]>(`/companies/${currentCompany.id}/invoices?type=${invoiceType}&status=POSTED`)
      .then((list) => setInvoices(list.filter((inv) => inv.partnerId === partnerId)));
  }, [currentCompany, partnerId, direction]);

  async function handleCreateAccount(e: FormEvent) {
    e.preventDefault();
    if (!currentCompany) return;
    setError(null);
    try {
      await api.post(`/companies/${currentCompany.id}/cash-bank-accounts`, {
        type: accountKind,
        name: accountName,
        accountCode,
        accountName: accountGlName,
      });
      setAccountName("");
      setAccountCode("");
      setAccountGlName("");
      setShowAccountForm(false);
      await load();
    } catch (err) {
      setError(rawErrorMessage(err));
    }
  }

  async function handleCreatePayment(e: FormEvent) {
    e.preventDefault();
    if (!currentCompany) return;
    setError(null);
    try {
      await api.post(`/companies/${currentCompany.id}/payments`, {
        direction,
        partnerId,
        cashBankAccountId,
        amount: Number(amount),
        paymentDate,
        allocations: allocations.filter((a) => a.invoiceId && a.amount).map((a) => ({ invoiceId: a.invoiceId, amount: Number(a.amount) })),
      });
      setPartnerId("");
      setAmount("");
      setAllocations([]);
      setShowPaymentForm(false);
      await load();
    } catch (err) {
      setError(rawErrorMessage(err));
    }
  }

  async function handlePost(paymentId: string) {
    if (!currentCompany) return;
    setError(null);
    try {
      await api.post(`/companies/${currentCompany.id}/payments/${paymentId}/post`);
      await load();
    } catch (err) {
      setError(rawErrorMessage(err));
    }
  }

  async function handleCancelPayment(paymentId: string) {
    if (!currentCompany) return;
    setError(null);
    try {
      await api.post(`/companies/${currentCompany.id}/payments/${paymentId}/cancel`);
      await load();
    } catch (err) {
      setError(rawErrorMessage(err));
    }
  }

  if (!currentCompany) return null;

  return (
    <>
      <PageHeader
        title={t("payments.title")}
        actions={
          tab === "payments" ? (
            <Button onClick={() => setShowPaymentForm((v) => !v)}>{t("payments.newPayment")}</Button>
          ) : (
            <Button onClick={() => setShowAccountForm((v) => !v)}>{t("payments.newAccount")}</Button>
          )
        }
      />

      <div className="tabs">
        <button type="button" className={`tab ${tab === "payments" ? "active" : ""}`} onClick={() => setTab("payments")}>
          {t("payments.title")}
        </button>
        <button type="button" className={`tab ${tab === "accounts" ? "active" : ""}`} onClick={() => setTab("accounts")}>
          {t("payments.accountsTitle")}
        </button>
      </div>

      {tab === "accounts" && (
        <>
          {showAccountForm && (
            <Card>
              <form onSubmit={handleCreateAccount}>
                <div className="form-row">
                  <Field label={t("common.type")}>
                    <Select value={accountKind} onChange={(e) => setAccountKind(e.target.value as "CASH" | "BANK")}>
                      <option value="CASH">{t("payments.cash")}</option>
                      <option value="BANK">{t("payments.bank")}</option>
                    </Select>
                  </Field>
                  <Field label={t("common.name")}>
                    <Input required value={accountName} onChange={(e) => setAccountName(e.target.value)} />
                  </Field>
                  <Field label={t("common.code")} hint={t("payments.autoCreateAccount")}>
                    <Input required value={accountCode} onChange={(e) => setAccountCode(e.target.value)} />
                  </Field>
                  <Field label={`GL ${t("common.name")}`}>
                    <Input required value={accountGlName} onChange={(e) => setAccountGlName(e.target.value)} />
                  </Field>
                </div>
                <ErrorText>{error}</ErrorText>
                <Button type="submit">{t("common.create")}</Button>
              </form>
            </Card>
          )}
          {isLoading ? (
            <Spinner />
          ) : (
            <Card>
              <Table>
                <thead>
                  <tr>
                    <th>{t("common.name")}</th>
                    <th>{t("common.type")}</th>
                    <th>{t("journalEntries.account")}</th>
                  </tr>
                </thead>
                <tbody>
                  {cashBankAccounts.map((acc) => (
                    <tr key={acc.id}>
                      <td>{acc.name}</td>
                      <td>
                        <Badge>{acc.type === "CASH" ? t("payments.cash") : t("payments.bank")}</Badge>
                      </td>
                      <td>
                        {acc.account?.code} · {acc.account?.name}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </Card>
          )}
        </>
      )}

      {tab === "payments" && (
        <>
          {showPaymentForm && (
            <Card>
              <form onSubmit={handleCreatePayment}>
                <div className="form-row">
                  <Field label={t("payments.direction")}>
                    <Select value={direction} onChange={(e) => setDirection(e.target.value as PaymentDirection)}>
                      <option value="RECEIPT">{t("payments.receipt")}</option>
                      <option value="DISBURSEMENT">{t("payments.disbursement")}</option>
                    </Select>
                  </Field>
                  <Field label={t("invoices.partner")}>
                    <Select required value={partnerId} onChange={(e) => setPartnerId(e.target.value)}>
                      <option value="">—</option>
                      {partners.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label={t("payments.cashBankAccount")}>
                    <Select required value={cashBankAccountId} onChange={(e) => setCashBankAccountId(e.target.value)}>
                      <option value="">—</option>
                      {cashBankAccounts.map((acc) => (
                        <option key={acc.id} value={acc.id}>
                          {acc.name}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label={t("common.amount")}>
                    <Input type="number" step="0.01" min="0" required value={amount} onChange={(e) => setAmount(e.target.value)} />
                  </Field>
                  <Field label={t("payments.paymentDate")}>
                    <Input type="date" required value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} />
                  </Field>
                </div>

                {invoices.length > 0 && (
                  <>
                    <h3>{t("payments.allocations")}</h3>
                    {allocations.map((alloc, i) => (
                      <div key={i} className="line-item-row" style={{ gridTemplateColumns: "2fr 1fr auto" }}>
                        <Field label={t("payments.allocateInvoice")}>
                          <Select
                            value={alloc.invoiceId}
                            onChange={(e) =>
                              setAllocations((prev) => prev.map((a, idx) => (idx === i ? { ...a, invoiceId: e.target.value } : a)))
                            }
                          >
                            <option value="">—</option>
                            {invoices.map((inv) => (
                              <option key={inv.id} value={inv.id}>
                                {inv.number} ({inv.total})
                              </option>
                            ))}
                          </Select>
                        </Field>
                        <Field label={t("payments.allocateAmount")}>
                          <Input
                            type="number"
                            step="0.01"
                            min="0"
                            value={alloc.amount}
                            onChange={(e) => setAllocations((prev) => prev.map((a, idx) => (idx === i ? { ...a, amount: e.target.value } : a)))}
                          />
                        </Field>
                        <Button type="button" variant="ghost" onClick={() => setAllocations((prev) => prev.filter((_, idx) => idx !== i))}>
                          {t("journalEntries.removeLine")}
                        </Button>
                      </div>
                    ))}
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => setAllocations((prev) => [...prev, { invoiceId: "", amount: "" }])}
                      style={{ marginTop: 10 }}
                    >
                      {t("common.add")}
                    </Button>
                    <p className="hint" style={{ marginTop: 10 }}>{t("payments.unallocated")}</p>
                  </>
                )}

                <ErrorText>{error}</ErrorText>
                <Button type="submit" style={{ marginTop: 12 }}>
                  {t("common.save")}
                </Button>
              </form>
            </Card>
          )}

          {isLoading ? (
            <Spinner />
          ) : (
            <Card>
              <Table>
                <thead>
                  <tr>
                    <th>{t("common.date")}</th>
                    <th>{t("invoices.partner")}</th>
                    <th>{t("payments.direction")}</th>
                    <th className="num">{t("common.amount")}</th>
                    <th>{t("common.status")}</th>
                    <th>{t("common.actions")}</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((p) => (
                    <tr key={p.id}>
                      <td>{p.paymentDate.slice(0, 10)}</td>
                      <td>{partners.find((partner) => partner.id === p.partnerId)?.name ?? "—"}</td>
                      <td>{p.direction === "RECEIPT" ? t("payments.receipt") : t("payments.disbursement")}</td>
                      <td className="num">{Number(p.amount).toFixed(2)}</td>
                      <td>
                        <Badge tone={STATUS_TONE[p.status]}>{p.status}</Badge>
                      </td>
                      <td className="select-inline">
                        {p.status === "DRAFT" && (
                          <Button variant="ghost" onClick={() => handlePost(p.id)}>
                            {t("common.post")}
                          </Button>
                        )}
                        {p.status === "POSTED" && (
                          <Button variant="ghost" onClick={() => handleCancelPayment(p.id)}>
                            {t("common.cancel")}
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </Card>
          )}
        </>
      )}
    </>
  );
}
