import type { PrismaClient } from "@muhasebe/db";
import { NotFoundError } from "../../lib/errors";

export class TaxRatesService {
  constructor(private prisma: PrismaClient) {}

  async create(companyId: string, input: { name: string; rate: number; taxAccountId: string }) {
    const account = await this.prisma.account.findFirst({ where: { id: input.taxAccountId, companyId } });
    if (!account) throw new NotFoundError("Tax account not found");

    return this.prisma.taxRate.create({
      data: { companyId, name: input.name, rate: input.rate, taxAccountId: input.taxAccountId },
    });
  }

  async list(companyId: string) {
    return this.prisma.taxRate.findMany({ where: { companyId }, orderBy: { name: "asc" } });
  }

  async update(companyId: string, taxRateId: string, input: { name?: string; isActive?: boolean }) {
    const taxRate = await this.prisma.taxRate.findFirst({ where: { id: taxRateId, companyId } });
    if (!taxRate) throw new NotFoundError("Tax rate not found");
    return this.prisma.taxRate.update({ where: { id: taxRate.id }, data: input });
  }
}
