import { z } from "zod";

const journalEntryLineSchema = z.object({
  accountId: z.string().uuid(),
  partnerId: z.string().uuid().nullish(),
  currency: z.string().length(3).optional(),
  exchangeRate: z.coerce.number().positive().default(1),
  debit: z.coerce.number().min(0).default(0),
  credit: z.coerce.number().min(0).default(0),
  description: z.string().max(500).nullish(),
});

export const createJournalEntrySchema = z.object({
  entryDate: z.coerce.date(),
  reference: z.string().max(100).nullish(),
  description: z.string().max(500).nullish(),
  lines: z.array(journalEntryLineSchema).min(2, "A journal entry needs at least two lines"),
});

export const updateJournalEntrySchema = createJournalEntrySchema;

export const reverseJournalEntrySchema = z.object({
  reversalDate: z.coerce.date().optional(),
  description: z.string().max(500).nullish(),
});

export const ledgerQuerySchema = z.object({
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
});

export const trialBalanceQuerySchema = z.object({
  fiscalPeriodId: z.string().uuid().optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
});

export type JournalEntryLineInput = z.infer<typeof journalEntryLineSchema>;
export type CreateJournalEntryInput = z.infer<typeof createJournalEntrySchema>;
