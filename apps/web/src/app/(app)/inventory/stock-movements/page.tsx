"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Badge, Button, Card, ErrorText, Field, Input, PageHeader, Select, Spinner, Table } from "@/components/ui";
import { api } from "@/lib/api";
import { useCompany } from "@/lib/company-context";
import { rawErrorMessage } from "@/lib/format-error";
import { useT } from "@/lib/i18n";
import type { Account, Item, StockMovement, StockMovementType, Warehouse } from "@/lib/types";

export default function StockMovementsPage() {
  const t = useT();
  const { currentCompany } = useCompany();
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [itemId, setItemId] = useState("");
  const [warehouseId, setWarehouseId] = useState("");
  const [type, setType] = useState<StockMovementType>("RECEIPT");
  const [quantity, setQuantity] = useState("");
  const [unitCost, setUnitCost] = useState("");
  const [contraAccountId, setContraAccountId] = useState("");
  const [movementDate, setMovementDate] = useState("");

  async function load() {
    if (!currentCompany) return;
    setIsLoading(true);
    const [movementList, itemList, warehouseList, accountList] = await Promise.all([
      api.get<StockMovement[]>(`/companies/${currentCompany.id}/stock-movements`),
      api.get<Item[]>(`/companies/${currentCompany.id}/items`),
      api.get<Warehouse[]>(`/companies/${currentCompany.id}/warehouses`),
      api.get<Account[]>(`/companies/${currentCompany.id}/accounts`),
    ]);
    setMovements(movementList);
    setItems(itemList);
    setWarehouses(warehouseList);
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
      await api.post(`/companies/${currentCompany.id}/stock-movements`, {
        itemId,
        warehouseId,
        type,
        quantity: Number(quantity),
        unitCost: type === "RECEIPT" ? Number(unitCost) : undefined,
        movementDate,
        contraAccountId: contraAccountId || undefined,
      });
      setQuantity("");
      setUnitCost("");
      setShowForm(false);
      await load();
    } catch (err) {
      setError(rawErrorMessage(err));
    }
  }

  function itemLabel(id: string) {
    const item = items.find((i) => i.id === id);
    return item ? `${item.sku} · ${item.name}` : id;
  }
  function warehouseLabel(id: string) {
    return warehouses.find((w) => w.id === id)?.name ?? id;
  }

  if (!currentCompany) return null;

  return (
    <>
      <PageHeader title={t("inventory.stockMovementsTitle")} actions={<Button onClick={() => setShowForm((v) => !v)}>{t("inventory.newMovement")}</Button>} />

      {showForm && (
        <Card>
          <form onSubmit={handleSubmit}>
            <div className="form-row">
              <Field label={t("inventory.itemsTitle")}>
                <Select required value={itemId} onChange={(e) => setItemId(e.target.value)}>
                  <option value="">—</option>
                  {items.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.sku} · {i.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label={t("inventory.warehouse")}>
                <Select required value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)}>
                  <option value="">—</option>
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label={t("common.type")}>
                <Select value={type} onChange={(e) => setType(e.target.value as StockMovementType)}>
                  <option value="RECEIPT">{t("inventory.receipt")}</option>
                  <option value="ISSUE">{t("inventory.issue")}</option>
                </Select>
              </Field>
              <Field label={t("inventory.quantity")}>
                <Input type="number" step="0.0001" min="0" required value={quantity} onChange={(e) => setQuantity(e.target.value)} />
              </Field>
              {type === "RECEIPT" && (
                <Field label={t("inventory.unitCost")}>
                  <Input type="number" step="0.0001" min="0" required value={unitCost} onChange={(e) => setUnitCost(e.target.value)} />
                </Field>
              )}
              <Field label={t("inventory.contraAccount")} hint={t("inventory.contraAccountHint")}>
                <Select value={contraAccountId} onChange={(e) => setContraAccountId(e.target.value)} required={type === "RECEIPT"}>
                  <option value="">—</option>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.code} · {a.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label={t("common.date")}>
                <Input type="date" required value={movementDate} onChange={(e) => setMovementDate(e.target.value)} />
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
                <th>{t("common.date")}</th>
                <th>{t("inventory.itemsTitle")}</th>
                <th>{t("inventory.warehouse")}</th>
                <th>{t("common.type")}</th>
                <th className="num">{t("inventory.quantity")}</th>
                <th className="num">{t("inventory.unitCost")}</th>
              </tr>
            </thead>
            <tbody>
              {movements.map((m) => (
                <tr key={m.id}>
                  <td>{m.movementDate.slice(0, 10)}</td>
                  <td>{itemLabel(m.itemId)}</td>
                  <td>{warehouseLabel(m.warehouseId)}</td>
                  <td>
                    <Badge tone={m.type === "RECEIPT" ? "success" : "warning"}>{m.type === "RECEIPT" ? t("inventory.receipt") : t("inventory.issue")}</Badge>
                  </td>
                  <td className="num">{Number(m.quantity).toFixed(4)}</td>
                  <td className="num">{Number(m.unitCost).toFixed(4)}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}
    </>
  );
}
