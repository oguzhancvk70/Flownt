"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { Badge, Button, Card, ErrorText, Field, Input, PageHeader, Select, Spinner, Table } from "@/components/ui";
import { api } from "@/lib/api";
import { useCompany } from "@/lib/company-context";
import { rawErrorMessage } from "@/lib/format-error";
import { useT } from "@/lib/i18n";
import type { Account, BusinessPartner, PartnerBalance, PartnerType } from "@/lib/types";

export default function PartnersPage() {
  const t = useT();
  const { currentCompany } = useCompany();
  const [partners, setPartners] = useState<BusinessPartner[]>([]);
  const [balances, setBalances] = useState<Record<string, string>>({});
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [type, setType] = useState<PartnerType>("CUSTOMER");
  const [controlAccountId, setControlAccountId] = useState("");
  const [email, setEmail] = useState("");

  async function load() {
    if (!currentCompany) return;
    setIsLoading(true);
    const [partnerList, balanceList, accountList] = await Promise.all([
      api.get<BusinessPartner[]>(`/companies/${currentCompany.id}/partners`),
      api.get<PartnerBalance[]>(`/companies/${currentCompany.id}/partners/balances`),
      api.get<Account[]>(`/companies/${currentCompany.id}/accounts`),
    ]);
    setPartners(partnerList);
    setBalances(Object.fromEntries(balanceList.map((b) => [b.partnerId, b.balance])));
    setAccounts(accountList);
    setIsLoading(false);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentCompany]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!currentCompany) return;
    setError(null);
    try {
      await api.post(`/companies/${currentCompany.id}/partners`, {
        name,
        type,
        controlAccountId,
        email: email || undefined,
      });
      setName("");
      setEmail("");
      setShowForm(false);
      await load();
    } catch (err) {
      setError(rawErrorMessage(err));
    }
  }

  if (!currentCompany) return null;

  return (
    <>
      <PageHeader title={t("partners.title")} actions={<Button onClick={() => setShowForm((v) => !v)}>{t("partners.newPartner")}</Button>} />

      {showForm && (
        <Card>
          <form onSubmit={handleSubmit}>
            <div className="form-row">
              <Field label={t("common.name")}>
                <Input required value={name} onChange={(e) => setName(e.target.value)} />
              </Field>
              <Field label={t("common.type")}>
                <Select value={type} onChange={(e) => setType(e.target.value as PartnerType)}>
                  <option value="CUSTOMER">{t("partners.typeCustomer")}</option>
                  <option value="VENDOR">{t("partners.typeVendor")}</option>
                  <option value="BOTH">{t("partners.typeBoth")}</option>
                </Select>
              </Field>
              <Field label={t("partners.controlAccount")}>
                <Select required value={controlAccountId} onChange={(e) => setControlAccountId(e.target.value)}>
                  <option value="">—</option>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.code} · {a.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label={`${t("common.email")} (${t("common.optional")})`}>
                <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              </Field>
            </div>
            <ErrorText>{error}</ErrorText>
            <Button type="submit">{t("common.create")}</Button>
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
                <th>{t("common.name")}</th>
                <th>{t("common.type")}</th>
                <th className="num">{t("common.balance")}</th>
                <th>{t("common.actions")}</th>
              </tr>
            </thead>
            <tbody>
              {partners.map((p) => (
                <tr key={p.id}>
                  <td>{p.name}</td>
                  <td>
                    <Badge>{p.type === "CUSTOMER" ? t("partners.typeCustomer") : p.type === "VENDOR" ? t("partners.typeVendor") : t("partners.typeBoth")}</Badge>
                  </td>
                  <td className="num">{Number(balances[p.id] ?? 0).toFixed(2)}</td>
                  <td>
                    <Link href={`/partners/${p.id}`}>{t("partners.statement")}</Link>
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
