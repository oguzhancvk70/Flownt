import { PARTNER_TYPES } from "@muhasebe/shared";
import { z } from "zod";

export const createPartnerSchema = z.object({
  type: z.enum(PARTNER_TYPES),
  name: z.string().min(1).max(200),
  email: z.string().email().nullish(),
  phone: z.string().max(50).nullish(),
  taxId: z.string().max(50).nullish(),
  controlAccountId: z.string().uuid(),
});

export const updatePartnerSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  email: z.string().email().nullish(),
  phone: z.string().max(50).nullish(),
  taxId: z.string().max(50).nullish(),
  isActive: z.boolean().optional(),
});

export const statementQuerySchema = z.object({
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
});

export const agingQuerySchema = z.object({
  asOf: z.coerce.date().optional(),
});
