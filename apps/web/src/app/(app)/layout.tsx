"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { AccountMenu } from "@/components/account-menu";
import { LanguageToggle } from "@/components/language-toggle";
import { Spinner } from "@/components/ui";
import { useAuth } from "@/lib/auth-context";
import { useCompany } from "@/lib/company-context";
import { useT } from "@/lib/i18n";

const NAV_ITEMS = [
  { href: "/", key: "nav.dashboard" as const },
  { href: "/accounts", key: "nav.accounts" as const },
  { href: "/fiscal-periods", key: "nav.fiscalPeriods" as const },
  { href: "/journal-entries", key: "nav.journalEntries" as const },
  { href: "/ledger", key: "nav.ledger" as const },
  { href: "/partners", key: "nav.partners" as const },
  { href: "/inventory/warehouses", key: "nav.warehouses" as const },
  { href: "/inventory/items", key: "nav.items" as const },
  { href: "/inventory/stock-movements", key: "nav.stockMovements" as const },
  { href: "/invoices", key: "nav.invoices" as const },
  { href: "/payments", key: "nav.payments" as const },
  { href: "/reports", key: "nav.reports" as const },
  { href: "/members", key: "nav.members" as const },
];

export default function AppLayout({ children }: { children: ReactNode }) {
  const t = useT();
  const router = useRouter();
  const pathname = usePathname();
  const { user, isLoading: authLoading, logout } = useAuth();
  const { companies, currentCompany, isLoading: companyLoading, setCurrentCompanyId } = useCompany();

  useEffect(() => {
    if (!authLoading && !user) router.push("/login");
  }, [authLoading, user, router]);

  useEffect(() => {
    if (!authLoading && !companyLoading && user && companies.length === 0) {
      router.push("/companies/new");
    }
  }, [authLoading, companyLoading, user, companies, router]);

  if (authLoading || !user || companyLoading || (companies.length === 0 && !currentCompany)) {
    return (
      <div className="centered-screen">
        <Spinner />
      </div>
    );
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Link href="/" className="sidebar-brand">
          <img src="/logo.jpeg" alt={t("common.appName")} className="sidebar-logo" />
        </Link>
        <nav className="sidebar-nav">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`sidebar-link ${pathname === item.href ? "active" : ""}`}
            >
              {t(item.key)}
            </Link>
          ))}
        </nav>
        <div className="sidebar-footer">
          <select
            className="input"
            value={currentCompany?.id ?? ""}
            onChange={(e) => setCurrentCompanyId(e.target.value)}
          >
            {companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <Link href="/companies/new" className="sidebar-link" style={{ fontSize: 12.5 }}>
            + {t("companies.newCompany")}
          </Link>
          <AccountMenu />
          <LanguageToggle />
          <button type="button" className="btn btn-ghost" onClick={logout} style={{ justifyContent: "flex-start" }}>
            {t("nav.signOut")}
          </button>
        </div>
      </aside>
      <div className="main-area">
        <div className="content">{children}</div>
      </div>
    </div>
  );
}
