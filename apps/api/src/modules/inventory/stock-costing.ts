import type { CostingMethodName } from "@muhasebe/shared";
import { Decimal } from "../../lib/money";

export interface StockMovementRecord {
  type: "RECEIPT" | "ISSUE";
  quantity: Decimal;
  unitCost: Decimal;
  movementDate: Date;
  createdAt: Date;
}

interface FifoLayer {
  remaining: Decimal;
  unitCost: Decimal;
}

export interface StockState {
  quantityOnHand: Decimal;
  totalValue: Decimal;
  averageUnitCost: Decimal;
  fifoLayers: FifoLayer[];
}

// Bir kalemin geçmiş hareketlerini baştan sona "replay" ederek o ana kadarki
// stok durumunu (miktar, toplam değer, FIFO katmanları) saf/immutable bir
// şekilde hesaplar. Ek bir "kalan miktar" alanı tutmaya gerek bırakmaz —
// StockMovement kayıtları tamamen değişmez (append-only) kalır.
export function replayStockState(movements: StockMovementRecord[]): StockState {
  let quantityOnHand = new Decimal(0);
  let totalValue = new Decimal(0);
  const fifoLayers: FifoLayer[] = [];

  const sorted = [...movements].sort((a, b) => {
    const dateDiff = a.movementDate.getTime() - b.movementDate.getTime();
    if (dateDiff !== 0) return dateDiff;
    return a.createdAt.getTime() - b.createdAt.getTime();
  });

  for (const movement of sorted) {
    if (movement.type === "RECEIPT") {
      quantityOnHand = quantityOnHand.plus(movement.quantity);
      totalValue = totalValue.plus(movement.quantity.times(movement.unitCost));
      fifoLayers.push({ remaining: movement.quantity, unitCost: movement.unitCost });
    } else {
      quantityOnHand = quantityOnHand.minus(movement.quantity);
      totalValue = totalValue.minus(movement.quantity.times(movement.unitCost));

      let toConsume = movement.quantity;
      for (const layer of fifoLayers) {
        if (toConsume.isZero()) break;
        if (layer.remaining.isZero()) continue;
        const consumed = Decimal.min(layer.remaining, toConsume);
        layer.remaining = layer.remaining.minus(consumed);
        toConsume = toConsume.minus(consumed);
      }
    }
  }

  const averageUnitCost = quantityOnHand.isZero() ? new Decimal(0) : totalValue.dividedBy(quantityOnHand);
  return { quantityOnHand, totalValue, averageUnitCost, fifoLayers };
}

// Yeni bir ISSUE hareketi için, mevcut duruma göre birim maliyeti hesaplar.
// FIFO: en eski katmanlardan tüketilen miktarların ağırlıklı ortalaması.
// WEIGHTED_AVERAGE: hesaplama anındaki ağırlıklı ortalama maliyet.
export function computeIssueUnitCost(
  state: StockState,
  quantity: Decimal,
  costingMethod: CostingMethodName,
): Decimal {
  if (costingMethod === "WEIGHTED_AVERAGE") {
    return state.averageUnitCost;
  }

  let toConsume = quantity;
  let consumedValue = new Decimal(0);
  for (const layer of state.fifoLayers) {
    if (toConsume.isZero()) break;
    if (layer.remaining.isZero()) continue;
    const consumed = Decimal.min(layer.remaining, toConsume);
    consumedValue = consumedValue.plus(consumed.times(layer.unitCost));
    toConsume = toConsume.minus(consumed);
  }

  return quantity.isZero() ? new Decimal(0) : consumedValue.dividedBy(quantity);
}
