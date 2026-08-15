import { COMPANY_ROLES } from "@muhasebe/shared";
import { z } from "zod";

export const createCompanySchema = z.object({
  name: z.string().min(1).max(200),
  functionalCurrency: z.string().length(3).default("USD"),
});

export const addMemberSchema = z.object({
  email: z.string().email(),
  role: z.enum(COMPANY_ROLES),
});
