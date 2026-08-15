import type { PrismaClient } from "@muhasebe/db";
import { ConflictError, NotFoundError } from "../../lib/errors";

interface CreateFiscalPeriodInput {
  name: string;
  startDate: Date;
  endDate: Date;
}

export class FiscalPeriodsService {
  constructor(private prisma: PrismaClient) {}

  async create(companyId: string, input: CreateFiscalPeriodInput) {
    if (input.endDate <= input.startDate) {
      throw new ConflictError("endDate must be after startDate");
    }

    const existing = await this.prisma.fiscalPeriod.findUnique({
      where: { companyId_name: { companyId, name: input.name } },
    });
    if (existing) throw new ConflictError(`Fiscal period ${input.name} already exists`);

    return this.prisma.fiscalPeriod.create({
      data: { companyId, name: input.name, startDate: input.startDate, endDate: input.endDate },
    });
  }

  async list(companyId: string) {
    return this.prisma.fiscalPeriod.findMany({ where: { companyId }, orderBy: { startDate: "asc" } });
  }

  async findCoveringDate(companyId: string, date: Date) {
    return this.prisma.fiscalPeriod.findFirst({
      where: { companyId, startDate: { lte: date }, endDate: { gte: date } },
    });
  }

  async close(companyId: string, periodId: string) {
    const period = await this.getById(companyId, periodId);
    return this.prisma.fiscalPeriod.update({ where: { id: period.id }, data: { status: "CLOSED" } });
  }

  async reopen(companyId: string, periodId: string) {
    const period = await this.getById(companyId, periodId);
    return this.prisma.fiscalPeriod.update({ where: { id: period.id }, data: { status: "OPEN" } });
  }

  async getById(companyId: string, periodId: string) {
    const period = await this.prisma.fiscalPeriod.findFirst({ where: { id: periodId, companyId } });
    if (!period) throw new NotFoundError("Fiscal period not found");
    return period;
  }
}
