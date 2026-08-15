"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Card, PageHeader, Spinner, Table } from "@/components/ui";
import { api } from "@/lib/api";
import { useCompany } from "@/lib/company-context";
import { useT } from "@/lib/i18n";
import type { AgingRow, PartnerStatement } from "@/lib/types";

export default function PartnerDetailPage() {
  const t = useT();
  const params = useParams<{ id: string }>();
  const { currentCompany } = useCompany();
  const [statement, setStatement] = useState<PartnerStatement | null>(null);
  const [aging, setAging] = useState<AgingRow | null>(null);
  const [tab, setTab] = useState<"statement" | "aging">("statement");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!currentCompany) return;
    setIsLoading(true);
    Promise.all([
      api.get<PartnerStatement>(`/companies/${currentCompany.id}/partners/${params.id}/statement`),
      api.get<AgingRow[]>(`/companies/${currentCompany.id}/partners/aging`),
    ])
      .then(([statementData, agingList]) => {
        setStatement(statementData);
        setAging(agingList.find((row) => row.partnerId === params.id) ?? null);
      })
      .finally(() => setIsLoading(false));
  }, [currentCompany, params.id]);

  if (!currentCompany || isLoading || !statement) return <Spinner />;

  return (
    <>
      <PageHeader title={statement.partner.name} />

      <div className="tabs">
        <button type="button" className={`tab ${tab === "statement" ? "active" : ""}`} onClick={() => setTab("statement")}>
          {t("partners.statement")}
        </button>
        <button type="button" className={`tab ${tab === "aging" ? "active" : ""}`} onClick={() => setTab("aging")}>
          {t("partners.aging")}
        </button>
      </div>

      {tab === "statement" && (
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
              {statement.entries.map((entry, i) => (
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
            <span>{Number(statement.endingBalance).toFixed(2)}</span>
          </p>
        </Card>
      )}

      {tab === "aging" && (
        <Card>
          {aging ? (
            <Table>
              <thead>
                <tr>
                  <th className="num">{t("partners.current")}</th>
                  <th className="num">{t("partners.days31to60")}</th>
                  <th className="num">{t("partners.days61to90")}</th>
                  <th className="num">{t("partners.over90")}</th>
                  <th className="num">{t("common.total")}</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="num">{Number(aging.buckets.current_0_30).toFixed(2)}</td>
                  <td className="num">{Number(aging.buckets.days_31_60).toFixed(2)}</td>
                  <td className="num">{Number(aging.buckets.days_61_90).toFixed(2)}</td>
                  <td className="num">{Number(aging.buckets.days_over_90).toFixed(2)}</td>
                  <td className="num">{Number(aging.totalOpen).toFixed(2)}</td>
                </tr>
              </tbody>
            </Table>
          ) : (
            <p className="empty-state">{t("common.noData")}</p>
          )}
        </Card>
      )}
    </>
  );
}
