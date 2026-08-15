import type { StockMovementTypeName } from "@muhasebe/shared";
import type { PrismaOrTx } from "../../lib/db";
import { ConflictError, NotFoundError } from "../../lib/errors";
import { Decimal } from "../../lib/money";
import { computeIssueUnitCost, replayStockState, type StockMovementRecord } from "./stock-costing";

interface RecordMovementInput {
  itemId: string;
  warehouseId: string;
  type: StockMovementTypeName;
  quantity: number;
  unitCost?: number; // RECEIPT için zorunlu; ISSUE için verilirse yok sayılır (hesaplanır)
  movementDate: Date;
  note?: string | null;
  sourceType?: "MANUAL" | "INVOICE";
  sourceId?: string | null;
}

export class StockMovementsService {
  constructor(private prisma: PrismaOrTx) {}

  async recordMovement(companyId: string, createdById: string, input: RecordMovementInput) {
    const item = await this.prisma.item.findFirst({ where: { id: input.itemId, companyId } });
    if (!item) throw new NotFoundError("Item not found");

    const warehouse = await this.prisma.warehouse.findFirst({ where: { id: input.warehouseId, companyId } });
    if (!warehouse) throw new NotFoundError("Warehouse not found");

    const quantity = new Decimal(input.quantity);
    if (!quantity.greaterThan(0)) throw new ConflictError("Quantity must be greater than zero");

    const state = await this.getStockState(input.itemId, input.warehouseId);

    let unitCost: Decimal;
    if (input.type === "RECEIPT") {
      if (input.unitCost === undefined) throw new ConflictError("unitCost is required for RECEIPT movements");
      unitCost = new Decimal(input.unitCost);
    } else {
      if (quantity.greaterThan(state.quantityOnHand)) {
        throw new ConflictError(
          `Insufficient stock: ${state.quantityOnHand.toString()} on hand, ${quantity.toString()} requested`,
        );
      }
      unitCost = computeIssueUnitCost(state, quantity, item.costingMethod);
    }

    return this.prisma.stockMovement.create({
      data: {
        companyId,
        itemId: input.itemId,
        warehouseId: input.warehouseId,
        type: input.type,
        quantity,
        unitCost,
        movementDate: input.movementDate,
        note: input.note ?? null,
        sourceType: input.sourceType ?? "MANUAL",
        sourceId: input.sourceId ?? null,
        createdById,
      },
    });
  }

  // Bir faturanın iptali gibi durumlarda, orijinal hareketin BİREBİR aynı
  // birim maliyetiyle ters yönde bir hareket oluşturur. Maliyeti yeniden
  // hesaplamaz (recordMovement'ın aksine) — çünkü iptal, o anki maliyetlendirme
  // durumuna değil, geri alınan orijinal işleme sadık kalmalıdır.
  async recordMirrorMovement(
    companyId: string,
    createdById: string,
    input: {
      itemId: string;
      warehouseId: string;
      type: StockMovementTypeName;
      quantity: Decimal;
      unitCost: Decimal;
      movementDate: Date;
      sourceType: "MANUAL" | "INVOICE";
      sourceId?: string | null;
      note?: string | null;
    },
  ) {
    if (input.type === "ISSUE") {
      const state = await this.getStockState(input.itemId, input.warehouseId);
      if (input.quantity.greaterThan(state.quantityOnHand)) {
        throw new ConflictError(
          `Cannot reverse: insufficient stock on hand (${state.quantityOnHand.toString()}) to remove ${input.quantity.toString()}`,
        );
      }
    }

    return this.prisma.stockMovement.create({
      data: {
        companyId,
        itemId: input.itemId,
        warehouseId: input.warehouseId,
        type: input.type,
        quantity: input.quantity,
        unitCost: input.unitCost,
        movementDate: input.movementDate,
        note: input.note ?? null,
        sourceType: input.sourceType,
        sourceId: input.sourceId ?? null,
        createdById,
      },
    });
  }

  async list(companyId: string, filters: { itemId?: string; warehouseId?: string } = {}) {
    return this.prisma.stockMovement.findMany({
      where: { companyId, itemId: filters.itemId, warehouseId: filters.warehouseId },
      orderBy: [{ movementDate: "desc" }, { createdAt: "desc" }],
    });
  }

  async getStockLevel(companyId: string, itemId: string, warehouseId?: string) {
    const item = await this.prisma.item.findFirst({ where: { id: itemId, companyId } });
    if (!item) throw new NotFoundError("Item not found");

    const state = await this.getStockState(itemId, warehouseId);
    return {
      itemId,
      warehouseId: warehouseId ?? null,
      quantityOnHand: state.quantityOnHand,
      totalValue: state.totalValue,
      averageUnitCost: state.averageUnitCost,
    };
  }

  async getStockState(itemId: string, warehouseId?: string) {
    const movements = await this.prisma.stockMovement.findMany({
      where: { itemId, warehouseId },
      select: { type: true, quantity: true, unitCost: true, movementDate: true, createdAt: true },
    });
    const records: StockMovementRecord[] = movements.map((m) => ({
      type: m.type,
      quantity: m.quantity,
      unitCost: m.unitCost,
      movementDate: m.movementDate,
      createdAt: m.createdAt,
    }));
    return replayStockState(records);
  }
}
