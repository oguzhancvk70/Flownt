import { z } from "zod";

const CASH_BANK_TYPES = ["CASH", "BANK"] as const;

export const createCashBankAccountSchema = z
  .object({
    type: z.enum(CASH_BANK_TYPES),
    name: z.string().min(1).max(200),
    bankName: z.string().max(200).nullish(),
    iban: z.string().max(50).nullish(),
    // Ya mevcut bir hesaba bağlanır ya da basit kullanım için otomatik
    // yeni bir varlık hesabı oluşturulmasını ister (code + name).
    accountId: z.string().uuid().optional(),
    accountCode: z.string().min(1).max(20).optional(),
    accountName: z.string().min(1).max(200).optional(),
  })
  .refine((data) => Boolean(data.accountId) || (Boolean(data.accountCode) && Boolean(data.accountName)), {
    message: "Provide either accountId or both accountCode and accountName",
  });
