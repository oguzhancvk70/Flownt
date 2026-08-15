"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { Badge, Button, Card, ErrorText, Field, Input, PageHeader, Select, Spinner, Table } from "@/components/ui";
import { api } from "@/lib/api";
import { useCompany } from "@/lib/company-context";
import { rawErrorMessage } from "@/lib/format-error";
import { useT } from "@/lib/i18n";
import type { Account, JournalEntry } from "@/lib/types";

interface DraftLine {
  accountId: string;
  debit: string;
  credit: string;
  description: string;
}

function emptyLine(): DraftLine {
  return { accountId: "", debit: "", credit: "", description: "" };
}

export default function JournalEntriesPage() {
  const t = useT();
  const { currentCompany } = useCompany();
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [entryDate, setEntryDate] = useState("");
  const [description, setDescription] = useState("");
  const [lines, setLines] = useState<DraftLine[]>([emptyLine(), emptyLine()]);

  async function load() {
    if (!currentCompany) return;
    setIsLoading(true);
    const [entryList, accountList] = await Promise.all([
      api.get<JournalEntry[]>(`/companies/${currentCompany.id}/journal-entries`),
      api.get<Account[]>(`/companies/${currentCompany.id}/accounts`),
    ]);
    setEntries(entryList);
    setAccounts(accountList);
    setIsLoading(false);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentCompany]);

  const totalDebit = lines.reduce((acc, l) => acc + (Number(l.debit) || 0), 0);
  const totalCredit = lines.reduce((acc, l) => acc + (Number(l.credit) || 0), 0);
  const isBalanced = lines.length >= 2 && totalDebit > 0 && Math.abs(totalDebit - totalCredit) < 0.0001;

  function updateLine(index: number, patch: Partial<DraftLine>) {
    setLines((prev) => prev.map((l, i) => (i === index ? { ...l, ...patch } : l)));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!currentCompany) return;
    setError(null);
    setIsSubmitting(true);
    try {
      await api.post(`/companies/${currentCompany.id}/journal-entries`, {
        entryDate,
        description,
        lines: lines
          .filter((l) => l.accountId)
          .map((l) => ({
            accountId: l.accountId,
            debit: Number(l.debit) || 0,
            credit: Number(l.credit) || 0,
            description: l.description || undefined,
          })),
      });
      setEntryDate("");
      setDescription("");
      setLines([emptyLine(), emptyLine()]);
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
      <PageHeader title={t("journalEntries.title")} actions={<Button onClick={() => setShowForm((v) => !v)}>{t("journalEntries.newEntry")}</Button>} />

      {showForm && (
        <Card>
          <form onSubmit={handleSubmit}>
            <div className="form-row">
              <Field label={t("journalEntries.entryDate")}>
                <Input type="date" required value={entryDate} onChange={(e) => setEntryDate(e.target.value)} />
              </Field>
              <Field label={t("common.description")}>
                <Input value={description} onChange={(e) => setDescription(e.target.value)} />
              </Field>
            </div>

            <h3>{t("journalEntries.lines")}</h3>
            {lines.map((line, i) => (
              <div key={i} className="line-item-row" style={{ gridTemplateColumns: "2fr 1fr 1fr 1.5fr auto" }}>
                <Field label={t("journalEntries.account")}>
                  <Select value={line.accountId} onChange={(e) => updateLine(i, { accountId: e.target.value })}>
                    <option value="">—</option>
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.code} · {a.name}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label={t("journalEntries.debit")}>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    value={line.debit}
                    onChange={(e) => updateLine(i, { debit: e.target.value, credit: e.target.value ? "" : line.credit })}
                  />
                </Field>
                <Field label={t("journalEntries.credit")}>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    value={line.credit}
                    onChange={(e) => updateLine(i, { credit: e.target.value, debit: e.target.value ? "" : line.debit })}
                  />
                </Field>
                <Field label={t("common.description")}>
                  <Input value={line.description} onChange={(e) => updateLine(i, { description: e.target.value })} />
                </Field>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setLines((prev) => prev.filter((_, idx) => idx !== i))}
                  disabled={lines.length <= 2}
                >
                  {t("journalEntries.removeLine")}
                </Button>
              </div>
            ))}
            <Button type="button" variant="secondary" onClick={() => setLines((prev) => [...prev, emptyLine()])} style={{ marginTop: 10 }}>
              {t("journalEntries.addLine")}
            </Button>

            <p className="hint" style={{ marginTop: 12 }}>
              {t("journalEntries.totalDebit")}: {totalDebit.toFixed(2)} · {t("journalEntries.totalCredit")}: {totalCredit.toFixed(2)}
              {!isBalanced && ` — ${t("journalEntries.balanceHint")}`}
            </p>
            <ErrorText>{error}</ErrorText>
            <Button type="submit" disabled={isSubmitting || !isBalanced} style={{ marginTop: 8 }}>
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
                <th>{t("common.description")}</th>
                <th className="num">{t("journalEntries.totalDebit")}</th>
                <th>{t("common.status")}</th>
                <th>{t("common.actions")}</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) => (
                <tr key={entry.id}>
                  <td>{entry.entryDate.slice(0, 10)}</td>
                  <td>{entry.description}</td>
                  <td className="num">{entry.lines.reduce((acc, l) => acc + Number(l.debit), 0).toFixed(2)}</td>
                  <td>
                    <Badge tone={entry.status === "POSTED" ? "success" : "neutral"}>
                      {entry.status === "POSTED" ? t("journalEntries.statusPosted") : t("journalEntries.statusDraft")}
                    </Badge>
                  </td>
                  <td>
                    <Link href={`/journal-entries/${entry.id}`}>{t("common.edit")}</Link>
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
