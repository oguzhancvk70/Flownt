import { STOCK_MOVEMENT_TYPES } from "@muhasebe/shared";
import { z } from "zod";

export const createStockMovementSchema = z.object({
  itemId: z.string().uuid(),
  warehouseId: z.string().uuid(),
  type: z.enum(STOCK_MOVEMENT_TYPES),
  quantity: z.coerce.number().positive(),
  unitCost: z.coerce.number().min(0).optional(),
  movementDate: z.coerce.date(),
  note: z.string().max(500).nullish(),
  // RECEIPT hareketleri için zorunludur (stoğun karşılığı hangi hesaba
  // işlenecek — örn. Satıcılar). ISSUE için verilmezse kalemin kendi SMM
  // hesabı kullanılır.
  contraAccountId: z.string().uuid().optional(),
});

export const stockLevelQuerySchema = z.object({
  warehouseId: z.string().uuid().optional(),
});
