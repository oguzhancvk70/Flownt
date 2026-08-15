import type { CompanyRoleName } from "@muhasebe/shared";
import type { PrismaClient } from "@muhasebe/db";
import { ConflictError, NotFoundError } from "../../lib/errors";

export class CompaniesService {
  constructor(private prisma: PrismaClient) {}

  async create(userId: string, input: { name: string; functionalCurrency: string }) {
    return this.prisma.company.create({
      data: {
        name: input.name,
        functionalCurrency: input.functionalCurrency,
        memberships: { create: { userId, role: "OWNER" } },
      },
      include: { memberships: true },
    });
  }

  async listForUser(userId: string) {
    return this.prisma.company.findMany({
      where: { memberships: { some: { userId } } },
      include: { memberships: { where: { userId } } },
    });
  }

  async addMember(companyId: string, input: { email: string; role: CompanyRoleName }) {
    const user = await this.prisma.user.findUnique({ where: { email: input.email } });
    if (!user) throw new NotFoundError("User not found");

    const existing = await this.prisma.companyUser.findUnique({
      where: { userId_companyId: { userId: user.id, companyId } },
    });
    if (existing) throw new ConflictError("User already a member of this company");

    return this.prisma.companyUser.create({
      data: { userId: user.id, companyId, role: input.role },
    });
  }

  async listMembers(companyId: string) {
    return this.prisma.companyUser.findMany({
      where: { companyId },
      include: { user: { select: { id: true, email: true, fullName: true } } },
    });
  }
}
