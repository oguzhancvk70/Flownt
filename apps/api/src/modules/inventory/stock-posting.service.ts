import type { StockMovementTypeName } from "@muhasebe/shared";
import type { PrismaClient } from "@muhasebe/db";
import { ConflictError, NotFoundError } from "../../lib/errors";
import { JournalEntriesService } from "../ledger/journal-entries.service";
import { StockMovementsService } from "./stock-movements.service";

interface CreatePostedMovementInput {
  itemId: string;
  warehouseId: string;
  type: StockMovementTypeName;
  quantity: number;
  unitCost?: number;
  movementDate: Date;
  note?: string | null;
  contraAccountId?: string;
}

// Manuel bir stok hareketini, ilgili envanter/SMM hesaplarına otomatik
// yansıyan dengeli bir yevmiye kaydıyla birlikte oluşturur ve post eder.
export class StockPostingService {
  private stockMovements: StockMovementsService;
  private journalEntries: JournalEntriesService;

  constructor(private prisma: PrismaClient) {
    this.stockMovements = new StockMovementsService(prisma);
    this.journalEntries = new JournalEntriesService(prisma);
  }

  async createPostedMovement(companyId: string, userId: string, input: CreatePostedMovementInput) {
    const item = await this.prisma.item.findFirst({ where: { id: input.itemId, companyId } });
    if (!item) throw new NotFoundError("Item not found");

    let contraAccountId = input.contraAccountId;
    if (input.type === "RECEIPT" && !contraAccountId) {
      throw new ConflictError("contraAccountId is required for RECEIPT movements");
    }
    if (input.type === "ISSUE" && !contraAccountId) {
      contraAccountId = item.cogsAccountId;
    }

    const movement = await this.stockMovements.recordMovement(companyId, userId, {
      itemId: input.itemId,
      warehouseId: input.warehouseId,
      type: input.type,
      quantity: input.quantity,
      unitCost: input.unitCost,
      movementDate: input.movementDate,
      note: input.note,
      sourceType: "MANUAL",
    });

    const amount = movement.quantity.times(movement.unitCost).toNumber();
    const inventoryLine =
      input.type === "RECEIPT"
        ? { accountId: item.inventoryAccountId, debit: amount, credit: 0, exchangeRate: 1 }
        : { accountId: item.inventoryAccountId, debit: 0, credit: amount, exchangeRate: 1 };
    const contraLine =
      input.type === "RECEIPT"
        ? { accountId: contraAccountId!, debit: 0, credit: amount, exchangeRate: 1 }
        : { accountId: contraAccountId!, debit: amount, credit: 0, exchangeRate: 1 };

    const entry = await this.journalEntries.create(companyId, userId, {
      entryDate: input.movementDate,
      description: input.note ?? `Stock ${input.type.toLowerCase()}: ${item.sku}`,
      lines: [inventoryLine, contraLine],
    });
    const posted = await this.journalEntries.post(companyId, entry.id, userId);

    return { movement, journalEntry: posted };
  }
}
