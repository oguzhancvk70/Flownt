"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Badge, Button, Card, ErrorText, PageHeader, Spinner, Table } from "@/components/ui";
import { api } from "@/lib/api";
import { useCompany } from "@/lib/company-context";
import { rawErrorMessage } from "@/lib/format-error";
import { useT } from "@/lib/i18n";
import type { Account, JournalEntry } from "@/lib/types";

export default function JournalEntryDetailPage() {
  const t = useT();
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { currentCompany } = useCompany();
  const [entry, setEntry] = useState<JournalEntry | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function load() {
    if (!currentCompany) return;
    setIsLoading(true);
    const [entryData, accountList] = await Promise.all([
      api.get<JournalEntry>(`/companies/${currentCompany.id}/journal-entries/${params.id}`),
      api.get<Account[]>(`/companies/${currentCompany.id}/accounts`),
    ]);
    setEntry(entryData);
    setAccounts(accountList);
    setIsLoading(false);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentCompany, params.id]);

  function accountLabel(id: string) {
    const account = accounts.find((a) => a.id === id);
    return account ? `${account.code} · ${account.name}` : id;
  }

  async function handlePost() {
    if (!currentCompany) return;
    setError(null);
    setIsSubmitting(true);
    try {
      await api.post(`/companies/${currentCompany.id}/journal-entries/${params.id}/post`);
      await load();
    } catch (err) {
      setError(rawErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleReverse() {
    if (!currentCompany) return;
    if (!window.confirm(t("journalEntries.reverseConfirm"))) return;
    setError(null);
    setIsSubmitting(true);
    try {
      const reversal = await api.post<JournalEntry>(`/companies/${currentCompany.id}/journal-entries/${params.id}/reverse`);
      router.push(`/journal-entries/${reversal.id}`);
    } catch (err) {
      setError(rawErrorMessage(err));
      setIsSubmitting(false);
    }
  }

  if (!currentCompany || isLoading || !entry) {
    return <Spinner />;
  }

  return (
    <>
      <PageHeader
        title={t("journalEntries.detail", { ref: entry.reference ?? entry.id.slice(0, 8) })}
        actions={
          <>
            {entry.status === "DRAFT" && (
              <Button onClick={handlePost} disabled={isSubmitting}>
                {t("common.post")}
              </Button>
            )}
            {entry.status === "POSTED" && (
              <Button variant="secondary" onClick={handleReverse} disabled={isSubmitting}>
                {t("common.reverse")}
              </Button>
            )}
          </>
        }
      />
      <ErrorText>{error}</ErrorText>

      <Card>
        <div className="form-row" style={{ marginBottom: 8 }}>
          <div>
            <div className="label">{t("common.date")}</div>
            {entry.entryDate.slice(0, 10)}
          </div>
          <div>
            <div className="label">{t("common.status")}</div>
            <Badge tone={entry.status === "POSTED" ? "success" : "neutral"}>
              {entry.status === "POSTED" ? t("journalEntries.statusPosted") : t("journalEntries.statusDraft")}
            </Badge>
          </div>
          <div>
            <div className="label">{t("common.description")}</div>
            {entry.description ?? "—"}
          </div>
        </div>
      </Card>

      <Card>
        <Table>
          <thead>
            <tr>
              <th>{t("journalEntries.account")}</th>
              <th>{t("common.description")}</th>
              <th className="num">{t("journalEntries.debit")}</th>
              <th className="num">{t("journalEntries.credit")}</th>
            </tr>
          </thead>
          <tbody>
            {entry.lines.map((line) => (
              <tr key={line.id}>
                <td>{accountLabel(line.accountId)}</td>
                <td>{line.description ?? "—"}</td>
                <td className="num">{Number(line.debit) > 0 ? Number(line.debit).toFixed(2) : ""}</td>
                <td className="num">{Number(line.credit) > 0 ? Number(line.credit).toFixed(2) : ""}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>
    </>
  );
}
