import type { CostingMethodName } from "@muhasebe/shared";
import type { PrismaClient } from "@muhasebe/db";
import { ConflictError, NotFoundError } from "../../lib/errors";

interface CreateItemInput {
  sku: string;
  name: string;
  unit: string;
  costingMethod: CostingMethodName;
  inventoryAccountId: string;
  cogsAccountId: string;
  revenueAccountId: string;
}

export class ItemsService {
  constructor(private prisma: PrismaClient) {}

  async create(companyId: string, input: CreateItemInput) {
    const existing = await this.prisma.item.findUnique({
      where: { companyId_sku: { companyId, sku: input.sku } },
    });
    if (existing) throw new ConflictError(`Item SKU ${input.sku} already exists`);

    for (const accountId of [input.inventoryAccountId, input.cogsAccountId, input.revenueAccountId]) {
      const account = await this.prisma.account.findFirst({ where: { id: accountId, companyId } });
      if (!account) throw new NotFoundError(`Account ${accountId} not found`);
    }

    return this.prisma.item.create({
      data: {
        companyId,
        sku: input.sku,
        name: input.name,
        unit: input.unit,
        costingMethod: input.costingMethod,
        inventoryAccountId: input.inventoryAccountId,
        cogsAccountId: input.cogsAccountId,
        revenueAccountId: input.revenueAccountId,
      },
    });
  }

  async list(companyId: string) {
    return this.prisma.item.findMany({ where: { companyId }, orderBy: { sku: "asc" } });
  }

  async getById(companyId: string, itemId: string) {
    const item = await this.prisma.item.findFirst({ where: { id: itemId, companyId } });
    if (!item) throw new NotFoundError("Item not found");
    return item;
  }

  async update(companyId: string, itemId: string, input: { name?: string; unit?: string; isActive?: boolean }) {
    const item = await this.getById(companyId, itemId);
    return this.prisma.item.update({ where: { id: item.id }, data: input });
  }
}
