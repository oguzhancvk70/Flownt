import { z } from "zod";

const PAYMENT_DIRECTIONS = ["RECEIPT", "DISBURSEMENT"] as const;

const paymentAllocationSchema = z.object({
  invoiceId: z.string().uuid(),
  amount: z.coerce.number().positive(),
});

export const createPaymentSchema = z.object({
  direction: z.enum(PAYMENT_DIRECTIONS),
  partnerId: z.string().uuid(),
  cashBankAccountId: z.string().uuid(),
  amount: z.coerce.number().positive(),
  paymentDate: z.coerce.date(),
  reference: z.string().max(100).nullish(),
  note: z.string().max(500).nullish(),
  allocations: z.array(paymentAllocationSchema).default([]),
});

export type CreatePaymentInput = z.infer<typeof createPaymentSchema>;
