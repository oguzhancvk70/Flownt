import type { PartnerTypeName } from "@muhasebe/shared";
import type { PrismaClient } from "@muhasebe/db";
import { NotFoundError } from "../../lib/errors";

interface CreatePartnerInput {
  type: PartnerTypeName;
  name: string;
  email?: string | null;
  phone?: string | null;
  taxId?: string | null;
  controlAccountId: string;
}

interface UpdatePartnerInput {
  name?: string;
  email?: string | null;
  phone?: string | null;
  taxId?: string | null;
  isActive?: boolean;
}

export class PartnersService {
  constructor(private prisma: PrismaClient) {}

  async create(companyId: string, input: CreatePartnerInput) {
    const account = await this.prisma.account.findFirst({
      where: { id: input.controlAccountId, companyId },
    });
    if (!account) throw new NotFoundError("Control account not found");

    return this.prisma.businessPartner.create({
      data: {
        companyId,
        type: input.type,
        name: input.name,
        email: input.email ?? null,
        phone: input.phone ?? null,
        taxId: input.taxId ?? null,
        controlAccountId: input.controlAccountId,
      },
    });
  }

  async list(companyId: string, filters: { type?: PartnerTypeName } = {}) {
    return this.prisma.businessPartner.findMany({
      where: { companyId, type: filters.type },
      orderBy: { name: "asc" },
    });
  }

  async getById(companyId: string, partnerId: string) {
    const partner = await this.prisma.businessPartner.findFirst({ where: { id: partnerId, companyId } });
    if (!partner) throw new NotFoundError("Business partner not found");
    return partner;
  }

  async update(companyId: string, partnerId: string, input: UpdatePartnerInput) {
    const partner = await this.getById(companyId, partnerId);
    return this.prisma.businessPartner.update({ where: { id: partner.id }, data: input });
  }
}
