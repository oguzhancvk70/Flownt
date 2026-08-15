"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { Badge, Button, Card, ErrorText, Field, Input, PageHeader, Select, Spinner, Table } from "@/components/ui";
import { api } from "@/lib/api";
import { useCompany } from "@/lib/company-context";
import { rawErrorMessage } from "@/lib/format-error";
import { useT } from "@/lib/i18n";
import type { Account, BusinessPartner, Invoice, InvoiceType, Item, TaxRate, Warehouse } from "@/lib/types";

interface DraftLine {
  itemId: string;
  accountId: string;
  description: string;
  quantity: string;
  unitPrice: string;
  taxRateId: string;
}

function emptyLine(): DraftLine {
  return { itemId: "", accountId: "", description: "", quantity: "1", unitPrice: "", taxRateId: "" };
}

const STATUS_TONE = { DRAFT: "neutral", POSTED: "success", CANCELLED: "danger" } as const;

export default function InvoicesPage() {
  const t = useT();
  const { currentCompany } = useCompany();
  const [tab, setTab] = useState<InvoiceType>("SALES");
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [partners, setPartners] = useState<BusinessPartner[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [taxRates, setTaxRates] = useState<TaxRate[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [partnerId, setPartnerId] = useState("");
  const [issueDate, setIssueDate] = useState("");
  const [warehouseId, setWarehouseId] = useState("");
  const [lines, setLines] = useState<DraftLine[]>([emptyLine()]);

  async function load() {
    if (!currentCompany) return;
    setIsLoading(true);
    const [invoiceList, partnerList, itemList, accountList, warehouseList, taxRateList] = await Promise.all([
      api.get<Invoice[]>(`/companies/${currentCompany.id}/invoices?type=${tab}`),
      api.get<BusinessPartner[]>(`/companies/${currentCompany.id}/partners`),
      api.get<Item[]>(`/companies/${currentCompany.id}/items`),
      api.get<Account[]>(`/companies/${currentCompany.id}/accounts`),
      api.get<Warehouse[]>(`/companies/${currentCompany.id}/warehouses`),
      api.get<TaxRate[]>(`/companies/${currentCompany.id}/tax-rates`),
    ]);
    setInvoices(invoiceList);
    setPartners(partnerList);
    setItems(itemList);
    setAccounts(accountList);
    setWarehouses(warehouseList);
    setTaxRates(taxRateList);
    setIsLoading(false);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentCompany, tab]);

  function updateLine(index: number, patch: Partial<DraftLine>) {
    setLines((prev) => prev.map((l, i) => (i === index ? { ...l, ...patch } : l)));
  }

  const visiblePartners = partners.filter((p) => (tab === "SALES" ? p.type !== "VENDOR" : p.type !== "CUSTOMER"));

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!currentCompany) return;
    setError(null);
    setIsSubmitting(true);
    try {
      await api.post(`/companies/${currentCompany.id}/invoices`, {
        type: tab,
        partnerId,
        issueDate,
        warehouseId: warehouseId || undefined,
        lines: lines.map((l) => ({
          itemId: l.itemId || undefined,
          accountId: l.itemId ? undefined : l.accountId,
          description: l.description || (l.itemId ? items.find((i) => i.id === l.itemId)?.name : "") || "",
          quantity: Number(l.quantity),
          unitPrice: Number(l.unitPrice),
          taxRateId: l.taxRateId || undefined,
        })),
      });
      setPartnerId("");
      setLines([emptyLine()]);
      setShowForm(false);
      await load();
    } catch (err) {
      setError(rawErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  }

  if (!currentCompany) return null;

  return (
    <>
      <PageHeader title={t("invoices.title")} actions={<Button onClick={() => setShowForm((v) => !v)}>{t("invoices.newInvoice")}</Button>} />

      <div className="tabs">
        <button type="button" className={`tab ${tab === "SALES" ? "active" : ""}`} onClick={() => setTab("SALES")}>
          {t("invoices.salesTab")}
        </button>
        <button type="button" className={`tab ${tab === "PURCHASE" ? "active" : ""}`} onClick={() => setTab("PURCHASE")}>
          {t("invoices.purchaseTab")}
        </button>
      </div>

      {showForm && (
        <Card>
          <form onSubmit={handleSubmit}>
            <div className="form-row">
              <Field label={t("invoices.partner")}>
                <Select required value={partnerId} onChange={(e) => setPartnerId(e.target.value)}>
                  <option value="">—</option>
                  {visiblePartners.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label={t("invoices.issueDate")}>
                <Input type="date" required value={issueDate} onChange={(e) => setIssueDate(e.target.value)} />
              </Field>
              <Field label={`${t("invoices.warehouse")} (${t("common.optional")})`}>
                <Select value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)}>
                  <option value="">—</option>
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>

            <h3>{t("invoices.lines")}</h3>
            {lines.map((line, i) => (
              <div key={i} className="line-item-row" style={{ gridTemplateColumns: "1.4fr 1.4fr 0.8fr 0.9fr 1fr auto" }}>
                <Field label={t("invoices.item")}>
                  <Select
                    value={line.itemId}
                    onChange={(e) => updateLine(i, { itemId: e.target.value, accountId: "" })}
                  >
                    <option value="">—</option>
                    {items.map((it) => (
                      <option key={it.id} value={it.id}>
                        {it.sku} · {it.name}
                      </option>
                    ))}
                  </Select>
                </Field>
                {!line.itemId && (
                  <Field label={t("invoices.account")}>
                    <Select value={line.accountId} onChange={(e) => updateLine(i, { accountId: e.target.value })}>
                      <option value="">—</option>
                      {accounts.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.code} · {a.name}
                        </option>
                      ))}
                    </Select>
                  </Field>
                )}
                <Field label={t("inventory.quantity")}>
                  <Input type="number" step="0.0001" min="0" required value={line.quantity} onChange={(e) => updateLine(i, { quantity: e.target.value })} />
                </Field>
                <Field label={t("invoices.unitPrice")}>
                  <Input type="number" step="0.01" min="0" required value={line.unitPrice} onChange={(e) => updateLine(i, { unitPrice: e.target.value })} />
                </Field>
                <Field label={t("invoices.tax")}>
                  <Select value={line.taxRateId} onChange={(e) => updateLine(i, { taxRateId: e.target.value })}>
                    <option value="">{t("invoices.noTax")}</option>
                    {taxRates.map((tr) => (
                      <option key={tr.id} value={tr.id}>
                        {tr.name} ({(Number(tr.rate) * 100).toFixed(0)}%)
                      </option>
                    ))}
                  </Select>
                </Field>
                <Button type="button" variant="ghost" onClick={() => setLines((prev) => prev.filter((_, idx) => idx !== i))} disabled={lines.length <= 1}>
                  {t("journalEntries.removeLine")}
                </Button>
              </div>
            ))}
            <Button type="button" variant="secondary" onClick={() => setLines((prev) => [...prev, emptyLine()])} style={{ marginTop: 10 }}>
              {t("invoices.addLine")}
            </Button>

            <ErrorText>{error}</ErrorText>
            <Button type="submit" disabled={isSubmitting} style={{ marginTop: 12 }}>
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
                <th>{t("invoices.number")}</th>
                <th>{t("invoices.partner")}</th>
                <th>{t("invoices.issueDate")}</th>
                <th className="num">{t("common.total")}</th>
                <th>{t("common.status")}</th>
                <th>{t("common.actions")}</th>
              </tr>
            </thead>
            <tbody>
              {invoices.map((invoice) => (
                <tr key={invoice.id}>
                  <td>{invoice.number}</td>
                  <td>{partners.find((p) => p.id === invoice.partnerId)?.name ?? "—"}</td>
                  <td>{invoice.issueDate.slice(0, 10)}</td>
                  <td className="num">{invoice.total ? Number(invoice.total).toFixed(2) : "—"}</td>
                  <td>
                    <Badge tone={STATUS_TONE[invoice.status]}>
                      {invoice.status === "DRAFT"
                        ? t("invoices.statusDraft")
                        : invoice.status === "POSTED"
                          ? t("invoices.statusPosted")
                          : t("invoices.statusCancelled")}
                    </Badge>
                  </td>
                  <td>
                    <Link href={`/invoices/${invoice.id}`}>{t("common.edit")}</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}
    </>
  );
}
