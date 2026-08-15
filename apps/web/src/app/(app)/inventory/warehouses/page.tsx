"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Badge, Button, Card, ErrorText, Field, Input, PageHeader, Spinner, Table } from "@/components/ui";
import { api } from "@/lib/api";
import { useCompany } from "@/lib/company-context";
import { rawErrorMessage } from "@/lib/format-error";
import { useT } from "@/lib/i18n";
import type { Warehouse } from "@/lib/types";

export default function WarehousesPage() {
  const t = useT();
  const { currentCompany } = useCompany();
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");

  async function load() {
    if (!currentCompany) return;
    setIsLoading(true);
    setWarehouses(await api.get<Warehouse[]>(`/companies/${currentCompany.id}/warehouses`));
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
      await api.post(`/companies/${currentCompany.id}/warehouses`, { code, name });
      setCode("");
      setName("");
      setShowForm(false);
      await load();
    } catch (err) {
      setError(rawErrorMessage(err));
    }
  }

  if (!currentCompany) return null;

  return (
    <>
      <PageHeader title={t("inventory.warehousesTitle")} actions={<Button onClick={() => setShowForm((v) => !v)}>{t("inventory.newWarehouse")}</Button>} />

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
                <th>{t("common.code")}</th>
                <th>{t("common.name")}</th>
                <th>{t("common.status")}</th>
              </tr>
            </thead>
            <tbody>
              {warehouses.map((w) => (
                <tr key={w.id}>
                  <td>{w.code}</td>
                  <td>{w.name}</td>
                  <td>
                    <Badge tone={w.isActive ? "success" : "neutral"}>{w.isActive ? t("common.active") : t("common.inactive")}</Badge>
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
