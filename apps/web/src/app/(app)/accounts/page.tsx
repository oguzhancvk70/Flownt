"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Badge, Button, Card, ErrorText, Field, Input, PageHeader, Select, Spinner, Table } from "@/components/ui";
import { api } from "@/lib/api";
import { useCompany } from "@/lib/company-context";
import { rawErrorMessage } from "@/lib/format-error";
import { useLanguage } from "@/lib/i18n";
import type { Account, AccountType, NormalBalance } from "@/lib/types";

const TYPE_KEYS: Record<AccountType, "typeAsset" | "typeLiability" | "typeEquity" | "typeRevenue" | "typeExpense"> = {
  ASSET: "typeAsset",
  LIABILITY: "typeLiability",
  EQUITY: "typeEquity",
  REVENUE: "typeRevenue",
  EXPENSE: "typeExpense",
};

export default function AccountsPage() {
  const { t, locale } = useLanguage();
  const { currentCompany } = useCompany();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [type, setType] = useState<AccountType>("ASSET");
  const [normalBalance, setNormalBalance] = useState<NormalBalance>("DEBIT");

  async function load() {
    if (!currentCompany) return;
    setIsLoading(true);
    const list = await api.get<Account[]>(`/companies/${currentCompany.id}/accounts`);
    setAccounts(list);
    setIsLoading(false);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentCompany]);

  async function handleSeedDefaults() {
    if (!currentCompany) return;
    setError(null);
    try {
      await api.post(`/companies/${currentCompany.id}/accounts/seed-defaults`, { locale });
      await load();
    } catch (err) {
      setError(rawErrorMessage(err));
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!currentCompany) return;
    setError(null);
    setIsSubmitting(true);
    try {
      await api.post(`/companies/${currentCompany.id}/accounts`, { code, name, type, normalBalance });
      setCode("");
      setName("");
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
      <PageHeader
        title={t("accounts.title")}
        actions={
          <>
            <Button variant="secondary" onClick={handleSeedDefaults}>
              {t("companies.seedDefaults")}
            </Button>
            <Button onClick={() => setShowForm((v) => !v)}>{t("accounts.newAccount")}</Button>
          </>
        }
      />

      {showForm && (
        <Card>
          <form onSubmit={handleSubmit}>
            <div className="form-row">
              <Field label={t("common.code")}>
                <Input required value={code} onChange={(e) => setCode(e.target.value)} />
              </Field>
              <Field label={t("common.name")}>
                <Input required value={name} onChange={(e) => setName(e.target.value)} />
              </Field>
              <Field label={t("common.type")}>
                <Select value={type} onChange={(e) => setType(e.target.value as AccountType)}>
                  {(Object.keys(TYPE_KEYS) as AccountType[]).map((tp) => (
                    <option key={tp} value={tp}>
                      {t(`accounts.${TYPE_KEYS[tp]}`)}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label={t("accounts.normalBalance")}>
                <Select value={normalBalance} onChange={(e) => setNormalBalance(e.target.value as NormalBalance)}>
                  <option value="DEBIT">{t("accounts.balanceDebit")}</option>
                  <option value="CREDIT">{t("accounts.balanceCredit")}</option>
                </Select>
              </Field>
            </div>
            <ErrorText>{error}</ErrorText>
            <Button type="submit" disabled={isSubmitting}>
              {t("common.create")}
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
                <th>{t("common.code")}</th>
                <th>{t("common.name")}</th>
                <th>{t("common.type")}</th>
                <th>{t("accounts.normalBalance")}</th>
                <th>{t("common.status")}</th>
              </tr>
            </thead>
            <tbody>
              {accounts.map((a) => (
                <tr key={a.id}>
                  <td>{a.code}</td>
                  <td>{a.name}</td>
                  <td>{t(`accounts.${TYPE_KEYS[a.type]}`)}</td>
                  <td>{a.normalBalance === "DEBIT" ? t("accounts.balanceDebit") : t("accounts.balanceCredit")}</td>
                  <td>
                    <Badge tone={a.isActive ? "success" : "neutral"}>
                      {a.isActive ? t("common.active") : t("common.inactive")}
                    </Badge>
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
