import type { PrismaClient } from "@muhasebe/db";
import { ConflictError, NotFoundError } from "../../lib/errors";

export class WarehousesService {
  constructor(private prisma: PrismaClient) {}

  async create(companyId: string, input: { code: string; name: string }) {
    const existing = await this.prisma.warehouse.findUnique({
      where: { companyId_code: { companyId, code: input.code } },
    });
    if (existing) throw new ConflictError(`Warehouse code ${input.code} already exists`);

    return this.prisma.warehouse.create({ data: { companyId, code: input.code, name: input.name } });
  }

  async list(companyId: string) {
    return this.prisma.warehouse.findMany({ where: { companyId }, orderBy: { code: "asc" } });
  }

  async getById(companyId: string, warehouseId: string) {
    const warehouse = await this.prisma.warehouse.findFirst({ where: { id: warehouseId, companyId } });
    if (!warehouse) throw new NotFoundError("Warehouse not found");
    return warehouse;
  }

  async update(companyId: string, warehouseId: string, input: { name?: string; isActive?: boolean }) {
    const warehouse = await this.getById(companyId, warehouseId);
    return this.prisma.warehouse.update({ where: { id: warehouse.id }, data: input });
  }
}
