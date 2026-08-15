"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Badge, Button, Card, ErrorText, PageHeader, Spinner, Table } from "@/components/ui";
import { api } from "@/lib/api";
import { useCompany } from "@/lib/company-context";
import { rawErrorMessage } from "@/lib/format-error";
import { useT } from "@/lib/i18n";
import type { Account, Invoice, Item } from "@/lib/types";

const STATUS_TONE = { DRAFT: "neutral", POSTED: "success", CANCELLED: "danger" } as const;

export default function InvoiceDetailPage() {
  const t = useT();
  const params = useParams<{ id: string }>();
  const { currentCompany } = useCompany();
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function load() {
    if (!currentCompany) return;
    setIsLoading(true);
    const [invoiceData, itemList, accountList] = await Promise.all([
      api.get<Invoice>(`/companies/${currentCompany.id}/invoices/${params.id}`),
      api.get<Item[]>(`/companies/${currentCompany.id}/items`),
      api.get<Account[]>(`/companies/${currentCompany.id}/accounts`),
    ]);
    setInvoice(invoiceData);
    setItems(itemList);
    setAccounts(accountList);
    setIsLoading(false);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentCompany, params.id]);

  function lineLabel(itemId: string | null, accountId: string | null) {
    if (itemId) return items.find((i) => i.id === itemId)?.name ?? itemId;
    if (accountId) {
      const a = accounts.find((acc) => acc.id === accountId);
      return a ? `${a.code} · ${a.name}` : accountId;
    }
    return "—";
  }

  async function handlePost() {
    if (!currentCompany) return;
    if (!window.confirm(t("invoices.postConfirm"))) return;
    setError(null);
    setIsSubmitting(true);
    try {
      await api.post(`/companies/${currentCompany.id}/invoices/${params.id}/post`);
      await load();
    } catch (err) {
      setError(rawErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleCancel() {
    if (!currentCompany) return;
    if (!window.confirm(t("invoices.cancelConfirm"))) return;
    setError(null);
    setIsSubmitting(true);
    try {
      await api.post(`/companies/${currentCompany.id}/invoices/${params.id}/cancel`);
      await load();
    } catch (err) {
      setError(rawErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  }

  if (!currentCompany || isLoading || !invoice) return <Spinner />;

  return (
    <>
      <PageHeader
        title={invoice.number}
        actions={
          <>
            {invoice.status === "DRAFT" && (
              <Button onClick={handlePost} disabled={isSubmitting}>
                {t("common.post")}
              </Button>
            )}
            {invoice.status === "POSTED" && (
              <Button variant="danger" onClick={handleCancel} disabled={isSubmitting}>
                {t("common.cancel")}
              </Button>
            )}
          </>
        }
      />
      <ErrorText>{error}</ErrorText>

      <Card>
        <div className="form-row">
          <div>
            <div className="label">{t("common.status")}</div>
            <Badge tone={STATUS_TONE[invoice.status]}>
              {invoice.status === "DRAFT" ? t("invoices.statusDraft") : invoice.status === "POSTED" ? t("invoices.statusPosted") : t("invoices.statusCancelled")}
            </Badge>
          </div>
          <div>
            <div className="label">{t("invoices.issueDate")}</div>
            {invoice.issueDate.slice(0, 10)}
          </div>
          <div>
            <div className="label">{t("common.total")}</div>
            {invoice.total ? Number(invoice.total).toFixed(2) : "—"}
          </div>
        </div>
      </Card>

      <Card>
        <Table>
          <thead>
            <tr>
              <th>{t("common.description")}</th>
              <th className="num">{t("inventory.quantity")}</th>
              <th className="num">{t("invoices.unitPrice")}</th>
            </tr>
          </thead>
          <tbody>
            {invoice.lines.map((line) => (
              <tr key={line.id}>
                <td>{line.description || lineLabel(line.itemId, line.accountId)}</td>
                <td className="num">{Number(line.quantity).toFixed(2)}</td>
                <td className="num">{Number(line.unitPrice).toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>
    </>
  );
}
