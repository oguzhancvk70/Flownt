"use client";

import { useEffect, useState } from "react";
import { Card, Field, Input, PageHeader, Spinner, Table } from "@/components/ui";
import { api } from "@/lib/api";
import { useCompany } from "@/lib/company-context";
import { useT } from "@/lib/i18n";
import type { BalanceSheet, IncomeStatement, StockValuation, TrialBalance } from "@/lib/types";

type ReportTab = "trial" | "balanceSheet" | "incomeStatement" | "stockValuation";

export default function ReportsPage() {
  const t = useT();
  const { currentCompany } = useCompany();
  const [tab, setTab] = useState<ReportTab>("trial");
  const [isLoading, setIsLoading] = useState(true);

  const [trialBalance, setTrialBalance] = useState<TrialBalance | null>(null);
  const [balanceSheet, setBalanceSheet] = useState<BalanceSheet | null>(null);
  const [incomeStatement, setIncomeStatement] = useState<IncomeStatement | null>(null);
  const [stockValuation, setStockValuation] = useState<StockValuation | null>(null);

  const [asOf, setAsOf] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  async function load() {
    if (!currentCompany) return;
    setIsLoading(true);
    const asOfQuery = asOf ? `?asOf=${asOf}` : "";
    const rangeQuery = from && to ? `?from=${from}&to=${to}` : "";
    const [tb, bs, is, sv] = await Promise.all([
      api.get<TrialBalance>(`/companies/${currentCompany.id}/reports/trial-balance`),
      api.get<BalanceSheet>(`/companies/${currentCompany.id}/reports/balance-sheet${asOfQuery}`),
      api.get<IncomeStatement>(`/companies/${currentCompany.id}/reports/income-statement${rangeQuery}`),
      api.get<StockValuation>(`/companies/${currentCompany.id}/reports/stock-valuation`),
    ]);
    setTrialBalance(tb);
    setBalanceSheet(bs);
    setIncomeStatement(is);
    setStockValuation(sv);
    setIsLoading(false);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentCompany]);

  if (!currentCompany) return null;

  return (
    <>
      <PageHeader title={t("reports.title")} />
      <div className="tabs">
        {(["trial", "balanceSheet", "incomeStatement", "stockValuation"] as ReportTab[]).map((tb) => (
          <button key={tb} type="button" className={`tab ${tab === tb ? "active" : ""}`} onClick={() => setTab(tb)}>
            {t(`reports.${tb === "trial" ? "trialBalanceTab" : tb === "balanceSheet" ? "balanceSheetTab" : tb === "incomeStatement" ? "incomeStatementTab" : "stockValuationTab"}`)}
          </button>
        ))}
      </div>

      {isLoading ? (
        <Spinner />
      ) : (
        <>
          {tab === "trial" && trialBalance && (
            <Card>
              <Table>
                <thead>
                  <tr>
                    <th>{t("common.code")}</th>
                    <th>{t("common.name")}</th>
                    <th className="num">{t("journalEntries.debit")}</th>
                    <th className="num">{t("journalEntries.credit")}</th>
                  </tr>
                </thead>
                <tbody>
                  {trialBalance.rows.map((row) => (
                    <tr key={row.accountId}>
                      <td>{row.code}</td>
                      <td>{row.name}</td>
                      <td className="num">{Number(row.debit) > 0 ? Number(row.debit).toFixed(2) : ""}</td>
                      <td className="num">{Number(row.credit) > 0 ? Number(row.credit).toFixed(2) : ""}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
              <p className="flex-between" style={{ marginTop: 12, fontWeight: 600 }}>
                <span>{t("common.total")}</span>
                <span>
                  {Number(trialBalance.totalDebit).toFixed(2)} / {Number(trialBalance.totalCredit).toFixed(2)}
                </span>
              </p>
            </Card>
          )}

          {tab === "balanceSheet" && balanceSheet && (
            <>
              <Card>
                <Field label={t("common.asOf")}>
                  <Input type="date" value={asOf} onChange={(e) => setAsOf(e.target.value)} onBlur={load} />
                </Field>
              </Card>
              {(["assets", "liabilities", "equity"] as const).map((section) => (
                <Card key={section}>
                  <h2>{t(`reports.${section}`)}</h2>
                  <Table>
                    <tbody>
                      {balanceSheet[section].map((row, i) => (
                        <tr key={row.accountId ?? i}>
                          <td>{row.code ? `${row.code} · ${row.name}` : row.name}</td>
                          <td className="num">{Number(row.balance).toFixed(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </Card>
              ))}
              <Card>
                <p className="flex-between">
                  <strong>{t("reports.assets")}</strong>
                  <strong>{Number(balanceSheet.totalAssets).toFixed(2)}</strong>
                </p>
                <p className="flex-between">
                  <strong>
                    {t("reports.liabilities")} + {t("reports.equity")}
                  </strong>
                  <strong>{(Number(balanceSheet.totalLiabilities) + Number(balanceSheet.totalEquity)).toFixed(2)}</strong>
                </p>
              </Card>
            </>
          )}

          {tab === "incomeStatement" && incomeStatement && (
            <>
              <Card>
                <div className="form-row">
                  <Field label={t("common.from")}>
                    <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} onBlur={load} />
                  </Field>
                  <Field label={t("common.to")}>
                    <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} onBlur={load} />
                  </Field>
                </div>
              </Card>
              <Card>
                <h2>{t("reports.revenue")}</h2>
                <Table>
                  <tbody>
                    {incomeStatement.revenue.map((row) => (
                      <tr key={row.accountId}>
                        <td>
                          {row.code} · {row.name}
                        </td>
                        <td className="num">{Number(row.balance).toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </Card>
              <Card>
                <h2>{t("reports.expense")}</h2>
                <Table>
                  <tbody>
                    {incomeStatement.expense.map((row) => (
                      <tr key={row.accountId}>
                        <td>
                          {row.code} · {row.name}
                        </td>
                        <td className="num">{Number(row.balance).toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </Card>
              <Card>
                <p className="flex-between" style={{ fontWeight: 700 }}>
                  <span>{t("reports.netIncome")}</span>
                  <span>{Number(incomeStatement.netIncome).toFixed(2)}</span>
                </p>
              </Card>
            </>
          )}

          {tab === "stockValuation" && stockValuation && (
            <Card>
              <Table>
                <thead>
                  <tr>
                    <th>{t("inventory.sku")}</th>
                    <th>{t("common.name")}</th>
                    <th className="num">{t("inventory.quantityOnHand")}</th>
                    <th className="num">{t("inventory.averageCost")}</th>
                    <th className="num">{t("common.total")}</th>
                  </tr>
                </thead>
                <tbody>
                  {stockValuation.rows.map((row) => (
                    <tr key={row.itemId}>
                      <td>{row.sku}</td>
                      <td>{row.name}</td>
                      <td className="num">{Number(row.quantityOnHand).toFixed(2)}</td>
                      <td className="num">{Number(row.averageUnitCost).toFixed(4)}</td>
                      <td className="num">{Number(row.totalValue).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
              <p className="flex-between" style={{ marginTop: 12, fontWeight: 600 }}>
                <span>{t("common.total")}</span>
                <span>{Number(stockValuation.totalValue).toFixed(2)}</span>
              </p>
            </Card>
          )}
        </>
      )}
    </>
  );
}
