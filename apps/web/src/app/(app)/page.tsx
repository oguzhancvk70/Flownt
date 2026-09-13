"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { DonutChart } from "@/components/donut-chart";
import { LayersIcon, PieIcon, ScaleIcon, TrendDownIcon, TrendUpIcon } from "@/components/icons";
import { PageHeader, Spinner, StatCircle } from "@/components/ui";
import { api } from "@/lib/api";
import { useCompany } from "@/lib/company-context";
import { useT } from "@/lib/i18n";
import type { BalanceSheet, IncomeStatement } from "@/lib/types";

// Compact form for the circle badges — a fixed-diameter ring has no room for
// "12,480.00 USD"; the stat-tile contract calls for auto-compact values
// (1,284 / 12.9K / $4.2M) on constrained figures like this.
function formatCompactMoney(value: string, currency: string) {
  const n = Number(value);
  const abs = Math.abs(n);
  const compact = abs >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)}M` : abs >= 1_000 ? `${(n / 1_000).toFixed(1)}K` : n.toFixed(0);
  return `${compact} ${currency}`;
}

export default function DashboardPage() {
  const t = useT();
  const { currentCompany } = useCompany();
  const [balanceSheet, setBalanceSheet] = useState<BalanceSheet | null>(null);
  const [incomeStatement, setIncomeStatement] = useState<IncomeStatement | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!currentCompany) return;
    setIsLoading(true);
    Promise.all([
      api.get<BalanceSheet>(`/companies/${currentCompany.id}/reports/balance-sheet`),
      api.get<IncomeStatement>(`/companies/${currentCompany.id}/reports/income-statement`),
    ])
      .then(([bs, is]) => {
        setBalanceSheet(bs);
        setIncomeStatement(is);
      })
      .finally(() => setIsLoading(false));
  }, [currentCompany]);

  if (!currentCompany) return null;
  const currency = currentCompany.functionalCurrency;
  const currentEarnings = balanceSheet?.equity.find((e) => e.accountId === null)?.balance ?? "0";
  const isProfit = Number(currentEarnings) >= 0;
  const totalAssets = Number(balanceSheet?.totalAssets ?? 0);
  const share = (v: string | number | undefined) => (totalAssets > 0 ? Math.abs(Number(v ?? 0)) / totalAssets : 0);

  return (
    <>
      <PageHeader title={t("dashboard.title")} />
      <p className="text-muted" style={{ marginTop: -12, marginBottom: 20 }}>
        {t("dashboard.welcome", { company: currentCompany.name })}
      </p>

      {isLoading ? (
        <Spinner />
      ) : (
        <div className="stat-circle-row">
          <StatCircle
            icon={<LayersIcon size={22} />}
            label={t("dashboard.totalAssets")}
            value={formatCompactMoney(balanceSheet?.totalAssets ?? "0", currency)}
            ratio={totalAssets > 0 ? 1 : 0}
          />
          <StatCircle
            icon={<ScaleIcon size={22} />}
            label={t("dashboard.totalLiabilities")}
            value={formatCompactMoney(balanceSheet?.totalLiabilities ?? "0", currency)}
            ratio={share(balanceSheet?.totalLiabilities)}
          />
          <StatCircle
            icon={<PieIcon size={22} />}
            label={t("dashboard.totalEquity")}
            value={formatCompactMoney(balanceSheet?.totalEquity ?? "0", currency)}
            ratio={share(balanceSheet?.totalEquity)}
          />
          <StatCircle
            icon={isProfit ? <TrendUpIcon size={22} /> : <TrendDownIcon size={22} />}
            label={t("dashboard.netIncome")}
            value={formatCompactMoney(currentEarnings, currency)}
            ratio={share(currentEarnings)}
            tone={isProfit ? "success" : "danger"}
            delta={
              <>
                {isProfit ? "▲" : "▼"} {isProfit ? t("dashboard.profit") : t("dashboard.loss")}
              </>
            }
          />
        </div>
      )}

      {!isLoading && (
        <div className="donut-grid">
          <DonutChart
            title={t("dashboard.assetAllocation")}
            currency={currency}
            data={(balanceSheet?.assets ?? []).map((row) => ({ label: row.name, value: Number(row.balance) }))}
          />
          <DonutChart
            title={t("dashboard.liabilityAllocation")}
            currency={currency}
            data={(balanceSheet?.liabilities ?? []).map((row) => ({ label: row.name, value: Number(row.balance) }))}
          />
          <DonutChart
            title={t("dashboard.expenseAllocation")}
            currency={currency}
            data={(incomeStatement?.expense ?? []).map((row) => ({ label: row.name, value: Number(row.balance) }))}
          />
        </div>
      )}

      <div className="card">
        <h2>{t("dashboard.quickLinks")}</h2>
        <div className="select-inline" style={{ flexWrap: "wrap", gap: 10 }}>
          <Link className="btn btn-secondary" href="/journal-entries">
            {t("journalEntries.newEntry")}
          </Link>
          <Link className="btn btn-secondary" href="/invoices">
            {t("invoices.newInvoice")}
          </Link>
          <Link className="btn btn-secondary" href="/partners">
            {t("partners.newPartner")}
          </Link>
          <Link className="btn btn-secondary" href="/reports">
            {t("reports.title")}
          </Link>
        </div>
      </div>
    </>
  );
}
