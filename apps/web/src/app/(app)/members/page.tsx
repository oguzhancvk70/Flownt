"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Badge, Button, Card, ErrorText, Field, Input, PageHeader, Select, Spinner, Table } from "@/components/ui";
import { api } from "@/lib/api";
import { useCompany } from "@/lib/company-context";
import { rawErrorMessage } from "@/lib/format-error";
import { useT } from "@/lib/i18n";
import type { CompanyMember, CompanyRole } from "@/lib/types";

const ROLE_KEYS: Record<CompanyRole, "roleOwner" | "roleAdmin" | "roleAccountant" | "roleViewer"> = {
  OWNER: "roleOwner",
  ADMIN: "roleAdmin",
  ACCOUNTANT: "roleAccountant",
  VIEWER: "roleViewer",
};

export default function MembersPage() {
  const t = useT();
  const { currentCompany } = useCompany();
  const [members, setMembers] = useState<CompanyMember[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<CompanyRole>("ACCOUNTANT");

  async function load() {
    if (!currentCompany) return;
    setIsLoading(true);
    setMembers(await api.get<CompanyMember[]>(`/companies/${currentCompany.id}/members`));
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
      await api.post(`/companies/${currentCompany.id}/members`, { email, role });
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
      <PageHeader title={t("members.title")} actions={<Button onClick={() => setShowForm((v) => !v)}>{t("members.invite")}</Button>} />

      {showForm && (
        <Card>
          <form onSubmit={handleSubmit}>
            <div className="form-row">
              <Field label={t("common.email")} hint={t("members.inviteHint")}>
                <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
              </Field>
              <Field label={t("members.role")}>
                <Select value={role} onChange={(e) => setRole(e.target.value as CompanyRole)}>
                  {(Object.keys(ROLE_KEYS) as CompanyRole[]).map((r) => (
                    <option key={r} value={r}>
                      {t(`members.${ROLE_KEYS[r]}`)}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            <ErrorText>{error}</ErrorText>
            <Button type="submit">{t("members.invite")}</Button>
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
                <th>{t("common.email")}</th>
                <th>{t("members.role")}</th>
              </tr>
            </thead>
            <tbody>
              {members.map((m) => (
                <tr key={m.id}>
                  <td>{m.user?.fullName ?? "—"}</td>
                  <td>{m.user?.email}</td>
                  <td>
                    <Badge>{t(`members.${ROLE_KEYS[m.role]}`)}</Badge>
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
