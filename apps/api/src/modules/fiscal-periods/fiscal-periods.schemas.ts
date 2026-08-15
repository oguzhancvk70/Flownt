import { z } from "zod";

export const createFiscalPeriodSchema = z.object({
  name: z.string().min(1).max(50),
  startDate: z.coerce.date(),
  endDate: z.coerce.date(),
});
