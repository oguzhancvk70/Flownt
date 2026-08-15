import { z } from "zod";

const ACCOUNT_TYPES = ["ASSET", "LIABILITY", "EQUITY", "REVENUE", "EXPENSE"] as const;
const NORMAL_BALANCES = ["DEBIT", "CREDIT"] as const;

export const createAccountSchema = z.object({
  code: z.string().min(1).max(20),
  name: z.string().min(1).max(200),
  type: z.enum(ACCOUNT_TYPES),
  normalBalance: z.enum(NORMAL_BALANCES),
  parentId: z.string().uuid().nullish(),
});

export const updateAccountSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  parentId: z.string().uuid().nullish(),
  isActive: z.boolean().optional(),
});

export const seedDefaultsSchema = z.object({
  locale: z.enum(["en", "tr"]).default("en"),
});
