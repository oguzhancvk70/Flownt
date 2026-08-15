"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Badge, Button, Card, ErrorText, Field, Input, PageHeader, Spinner, Table } from "@/components/ui";
import { api } from "@/lib/api";
import { useCompany } from "@/lib/company-context";
import { rawErrorMessage } from "@/lib/format-error";
import { useT } from "@/lib/i18n";
import type { FiscalPeriod } from "@/lib/types";

export default function FiscalPeriodsPage() {
  const t = useT();
  const { currentCompany } = useCompany();
  const [periods, setPeriods] = useState<FiscalPeriod[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  async function load() {
    if (!currentCompany) return;
    setIsLoading(true);
    const list = await api.get<FiscalPeriod[]>(`/companies/${currentCompany.id}/fiscal-periods`);
    setPeriods(list);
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
      await api.post(`/companies/${currentCompany.id}/fiscal-periods`, { name, startDate, endDate });
      setName("");
      setStartDate("");
      setEndDate("");
      setShowForm(false);
      await load();
    } catch (err) {
      setError(rawErrorMessage(err));
    }
  }

  async function toggleStatus(period: FiscalPeriod) {
    if (!currentCompany) return;
    const action = period.status === "OPEN" ? "close" : "reopen";
    await api.post(`/companies/${currentCompany.id}/fiscal-periods/${period.id}/${action}`);
    await load();
  }

  if (!currentCompany) return null;

  return (
    <>
      <PageHeader title={t("fiscalPeriods.title")} actions={<Button onClick={() => setShowForm((v) => !v)}>{t("fiscalPeriods.newPeriod")}</Button>} />

      {showForm && (
        <Card>
          <form onSubmit={handleSubmit}>
            <div className="form-row">
              <Field label={t("common.name")}>
                <Input required placeholder="FY2026" value={name} onChange={(e) => setName(e.target.value)} />
              </Field>
              <Field label={t("fiscalPeriods.startDate")}>
                <Input type="date" required value={startDate} onChange={(e) => setStartDate(e.target.value)} />
              </Field>
              <Field label={t("fiscalPeriods.endDate")}>
                <Input type="date" required value={endDate} onChange={(e) => setEndDate(e.target.value)} />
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
                <th>{t("fiscalPeriods.startDate")}</th>
                <th>{t("fiscalPeriods.endDate")}</th>
                <th>{t("common.status")}</th>
                <th>{t("common.actions")}</th>
              </tr>
            </thead>
            <tbody>
              {periods.map((p) => (
                <tr key={p.id}>
                  <td>{p.name}</td>
                  <td>{p.startDate.slice(0, 10)}</td>
                  <td>{p.endDate.slice(0, 10)}</td>
                  <td>
                    <Badge tone={p.status === "OPEN" ? "success" : "neutral"}>
                      {p.status === "OPEN" ? t("fiscalPeriods.statusOpen") : t("fiscalPeriods.statusClosed")}
                    </Badge>
                  </td>
                  <td>
                    <Button variant="ghost" onClick={() => toggleStatus(p)}>
                      {p.status === "OPEN" ? t("common.close") : t("common.reopen")}
                    </Button>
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
