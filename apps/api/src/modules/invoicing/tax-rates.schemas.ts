import { z } from "zod";

export const createTaxRateSchema = z.object({
  name: z.string().min(1).max(100),
  rate: z.coerce.number().min(0).max(1),
  taxAccountId: z.string().uuid(),
});

export const updateTaxRateSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  isActive: z.boolean().optional(),
});
