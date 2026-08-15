"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Badge, Button, Card, ErrorText, Field, Input, PageHeader, Select, Spinner, Table } from "@/components/ui";
import { api } from "@/lib/api";
import { useCompany } from "@/lib/company-context";
import { rawErrorMessage } from "@/lib/format-error";
import { useT } from "@/lib/i18n";
import type { Account, CostingMethod, Item, StockLevel } from "@/lib/types";

export default function ItemsPage() {
  const t = useT();
  const { currentCompany } = useCompany();
  const [items, setItems] = useState<Item[]>([]);
  const [stockByItem, setStockByItem] = useState<Record<string, StockLevel>>({});
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [sku, setSku] = useState("");
  const [name, setName] = useState("");
  const [unit, setUnit] = useState("pcs");
  const [costingMethod, setCostingMethod] = useState<CostingMethod>("WEIGHTED_AVERAGE");
  const [inventoryAccountId, setInventoryAccountId] = useState("");
  const [cogsAccountId, setCogsAccountId] = useState("");
  const [revenueAccountId, setRevenueAccountId] = useState("");

  async function load() {
    if (!currentCompany) return;
    setIsLoading(true);
    const [itemList, accountList] = await Promise.all([
      api.get<Item[]>(`/companies/${currentCompany.id}/items`),
      api.get<Account[]>(`/companies/${currentCompany.id}/accounts`),
    ]);
    setItems(itemList);
    setAccounts(accountList);
    const stockEntries = await Promise.all(
      itemList.map((item) =>
        api
          .get<StockLevel>(`/companies/${currentCompany.id}/items/${item.id}/stock`)
          .then((level) => [item.id, level] as const),
      ),
    );
    setStockByItem(Object.fromEntries(stockEntries));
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
      await api.post(`/companies/${currentCompany.id}/items`, {
        sku,
        name,
        unit,
        costingMethod,
        inventoryAccountId,
        cogsAccountId,
        revenueAccountId,
      });
      setSku("");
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
      <PageHeader title={t("inventory.itemsTitle")} actions={<Button onClick={() => setShowForm((v) => !v)}>{t("inventory.newItem")}</Button>} />

      {showForm && (
        <Card>
          <form onSubmit={handleSubmit}>
            <div className="form-row">
              <Field label={t("inventory.sku")}>
                <Input required value={sku} onChange={(e) => setSku(e.target.value)} />
              </Field>
              <Field label={t("common.name")}>
                <Input required value={name} onChange={(e) => setName(e.target.value)} />
              </Field>
              <Field label={t("inventory.unit")}>
                <Input required value={unit} onChange={(e) => setUnit(e.target.value)} />
              </Field>
              <Field label={t("inventory.costingMethod")}>
                <Select value={costingMethod} onChange={(e) => setCostingMethod(e.target.value as CostingMethod)}>
                  <option value="WEIGHTED_AVERAGE">{t("inventory.weightedAverage")}</option>
                  <option value="FIFO">{t("inventory.fifo")}</option>
                </Select>
              </Field>
              <Field label={t("inventory.inventoryAccount")}>
                <Select required value={inventoryAccountId} onChange={(e) => setInventoryAccountId(e.target.value)}>
                  <option value="">—</option>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.code} · {a.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label={t("inventory.cogsAccount")}>
                <Select required value={cogsAccountId} onChange={(e) => setCogsAccountId(e.target.value)}>
                  <option value="">—</option>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.code} · {a.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label={t("inventory.revenueAccount")}>
                <Select required value={revenueAccountId} onChange={(e) => setRevenueAccountId(e.target.value)}>
                  <option value="">—</option>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.code} · {a.name}
                    </option>
                  ))}
                </Select>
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
                <th>{t("inventory.sku")}</th>
                <th>{t("common.name")}</th>
                <th>{t("inventory.unit")}</th>
                <th>{t("inventory.costingMethod")}</th>
                <th className="num">{t("inventory.quantityOnHand")}</th>
                <th className="num">{t("inventory.averageCost")}</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td>{item.sku}</td>
                  <td>{item.name}</td>
                  <td>{item.unit}</td>
                  <td>
                    <Badge>{item.costingMethod === "FIFO" ? t("inventory.fifo") : t("inventory.weightedAverage")}</Badge>
                  </td>
                  <td className="num">{Number(stockByItem[item.id]?.quantityOnHand ?? 0).toFixed(2)}</td>
                  <td className="num">{Number(stockByItem[item.id]?.averageUnitCost ?? 0).toFixed(4)}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}
    </>
  );
}
