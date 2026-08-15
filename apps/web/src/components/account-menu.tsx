"use client";

import Link from "next/link";
import { EditIcon, MenuIcon, UserIcon } from "@/components/icons";
import { useAuth } from "@/lib/auth-context";
import { useCompany } from "@/lib/company-context";
import { useT } from "@/lib/i18n";

// Hover/focus reveals the dropdown (pure CSS — see .account-menu in
// globals.css) so it works with mouse hover as asked, and with keyboard
// focus (:focus-within) so it stays reachable without a pointer.
export function AccountMenu() {
  const t = useT();
  const { user } = useAuth();
  const { currentRole } = useCompany();

  if (!user) return null;

  return (
    <div className="account-menu">
      <div className="account-menu-trigger" tabIndex={0}>
        <span className="account-menu-email">{user.email}</span>
        <span className="account-menu-icon-btn">
          <MenuIcon size={15} />
        </span>
      </div>
      <div className="account-menu-dropdown">
        {currentRole && <div className="account-menu-role-badge">{currentRole}</div>}
        <Link href="/account" className="account-menu-item">
          <UserIcon size={15} />
          {t("nav.accountInfo")}
        </Link>
        <Link href="/account?tab=edit" className="account-menu-item">
          <EditIcon size={15} />
          {t("nav.editAccountInfo")}
        </Link>
      </div>
    </div>
  );
}
