import { COSTING_METHODS } from "@muhasebe/shared";
import { z } from "zod";

export const createItemSchema = z.object({
  sku: z.string().min(1).max(50),
  name: z.string().min(1).max(200),
  unit: z.string().min(1).max(20),
  costingMethod: z.enum(COSTING_METHODS).default("WEIGHTED_AVERAGE"),
  inventoryAccountId: z.string().uuid(),
  cogsAccountId: z.string().uuid(),
  revenueAccountId: z.string().uuid(),
});

export const updateItemSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  unit: z.string().min(1).max(20).optional(),
  isActive: z.boolean().optional(),
});
