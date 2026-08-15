"use client";

import { useEffect, useState } from "react";
import { Card, Field, PageHeader, Select, Spinner, Table } from "@/components/ui";
import { api } from "@/lib/api";
import { useCompany } from "@/lib/company-context";
import { useT } from "@/lib/i18n";
import type { Account, AccountLedger } from "@/lib/types";

export default function LedgerPage() {
  const t = useT();
  const { currentCompany } = useCompany();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [accountId, setAccountId] = useState("");
  const [ledger, setLedger] = useState<AccountLedger | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!currentCompany) return;
    api.get<Account[]>(`/companies/${currentCompany.id}/accounts`).then((list) => {
      setAccounts(list);
      if (list.length > 0) setAccountId(list[0]!.id);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentCompany]);

  useEffect(() => {
    if (!currentCompany || !accountId) return;
    setIsLoading(true);
    api
      .get<AccountLedger>(`/companies/${currentCompany.id}/ledger/accounts/${accountId}`)
      .then(setLedger)
      .finally(() => setIsLoading(false));
  }, [currentCompany, accountId]);

  if (!currentCompany) return null;

  return (
    <>
      <PageHeader title={t("ledger.title")} />
      <Card>
        <Field label={t("ledger.pickAccount")}>
          <Select value={accountId} onChange={(e) => setAccountId(e.target.value)}>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.code} · {a.name}
              </option>
            ))}
          </Select>
        </Field>
      </Card>

      {isLoading ? (
        <Spinner />
      ) : ledger ? (
        <Card>
          <Table>
            <thead>
              <tr>
                <th>{t("common.date")}</th>
                <th>{t("common.description")}</th>
                <th className="num">{t("journalEntries.debit")}</th>
                <th className="num">{t("journalEntries.credit")}</th>
                <th className="num">{t("ledger.runningBalance")}</th>
              </tr>
            </thead>
            <tbody>
              {ledger.entries.map((entry, i) => (
                <tr key={i}>
                  <td>{entry.entryDate.slice(0, 10)}</td>
                  <td>{entry.description ?? "—"}</td>
                  <td className="num">{Number(entry.debit) > 0 ? Number(entry.debit).toFixed(2) : ""}</td>
                  <td className="num">{Number(entry.credit) > 0 ? Number(entry.credit).toFixed(2) : ""}</td>
                  <td className="num">{Number(entry.runningBalance).toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </Table>
          <p className="flex-between" style={{ marginTop: 12, fontWeight: 600 }}>
            <span>{t("ledger.endingBalance")}</span>
            <span>{Number(ledger.endingBalance).toFixed(2)}</span>
          </p>
        </Card>
      ) : null}
    </>
  );
}
