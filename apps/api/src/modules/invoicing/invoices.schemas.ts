import { INVOICE_TYPES } from "@muhasebe/shared";
import { z } from "zod";

const invoiceLineSchema = z
  .object({
    itemId: z.string().uuid().nullish(),
    accountId: z.string().uuid().nullish(),
    description: z.string().min(1).max(500),
    quantity: z.coerce.number().positive().default(1),
    unitPrice: z.coerce.number().min(0),
    taxRateId: z.string().uuid().nullish(),
  })
  .refine((line) => Boolean(line.itemId) || Boolean(line.accountId), {
    message: "Each line needs either an itemId or an accountId",
  });

export const createInvoiceSchema = z.object({
  type: z.enum(INVOICE_TYPES),
  partnerId: z.string().uuid(),
  issueDate: z.coerce.date(),
  dueDate: z.coerce.date().nullish(),
  warehouseId: z.string().uuid().nullish(),
  notes: z.string().max(1000).nullish(),
  lines: z.array(invoiceLineSchema).min(1, "An invoice needs at least one line"),
});

export const updateInvoiceSchema = createInvoiceSchema.omit({ type: true });

export type CreateInvoiceInput = z.infer<typeof createInvoiceSchema>;
export type InvoiceLineInput = z.infer<typeof invoiceLineSchema>;
