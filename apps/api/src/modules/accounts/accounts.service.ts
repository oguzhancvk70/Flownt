import type { AccountTypeName, NormalBalanceName } from "@muhasebe/shared";
import { DEFAULT_CHART_OF_ACCOUNTS } from "@muhasebe/shared";
import type { PrismaClient } from "@muhasebe/db";
import { ConflictError, NotFoundError } from "../../lib/errors";

interface CreateAccountInput {
  code: string;
  name: string;
  type: AccountTypeName;
  normalBalance: NormalBalanceName;
  parentId?: string | null;
}

interface UpdateAccountInput {
  name?: string;
  parentId?: string | null;
  isActive?: boolean;
}

export class AccountsService {
  constructor(private prisma: PrismaClient) {}

  async create(companyId: string, input: CreateAccountInput) {
    const existing = await this.prisma.account.findUnique({
      where: { companyId_code: { companyId, code: input.code } },
    });
    if (existing) throw new ConflictError(`Account code ${input.code} already exists`);

    if (input.parentId) {
      await this.assertParentBelongsToCompany(companyId, input.parentId);
    }

    return this.prisma.account.create({
      data: {
        companyId,
        code: input.code,
        name: input.name,
        type: input.type,
        normalBalance: input.normalBalance,
        parentId: input.parentId ?? null,
      },
    });
  }

  async list(companyId: string) {
    return this.prisma.account.findMany({
      where: { companyId },
      orderBy: { code: "asc" },
    });
  }

  async getById(companyId: string, accountId: string) {
    const account = await this.prisma.account.findFirst({ where: { id: accountId, companyId } });
    if (!account) throw new NotFoundError("Account not found");
    return account;
  }

  async update(companyId: string, accountId: string, input: UpdateAccountInput) {
    const account = await this.getById(companyId, accountId);

    if (input.parentId) {
      if (input.parentId === accountId) throw new ConflictError("An account cannot be its own parent");
      await this.assertParentBelongsToCompany(companyId, input.parentId);
      await this.assertNoCycle(companyId, accountId, input.parentId);
    }

    return this.prisma.account.update({
      where: { id: account.id },
      data: {
        name: input.name,
        parentId: input.parentId === undefined ? undefined : input.parentId,
        isActive: input.isActive,
      },
    });
  }

  // "Basit kullanım" isteyen şirketler için tek istekte hazır bir hesap
  // planı yükler. Zaten hesap tanımlıysa (kod çakışması) o kaydı atlar.
  // Hesap isimleri, seed anındaki arayüz diline göre (locale) EN ya da TR
  // seçilir — sonradan istenirse hesap adı yeniden düzenlenebilir.
  async seedDefaults(companyId: string, locale: "en" | "tr" = "en") {
    const codeToId = new Map<string, string>();

    for (const template of DEFAULT_CHART_OF_ACCOUNTS) {
      const existing = await this.prisma.account.findUnique({
        where: { companyId_code: { companyId, code: template.code } },
      });
      if (existing) {
        codeToId.set(template.code, existing.id);
        continue;
      }

      const parentId = template.parentCode ? codeToId.get(template.parentCode) : undefined;
      const created = await this.prisma.account.create({
        data: {
          companyId,
          code: template.code,
          name: locale === "tr" ? template.nameTr : template.nameEn,
          type: template.type,
          normalBalance: template.normalBalance,
          parentId: parentId ?? null,
        },
      });
      codeToId.set(template.code, created.id);
    }

    return this.list(companyId);
  }

  private async assertParentBelongsToCompany(companyId: string, parentId: string) {
    const parent = await this.prisma.account.findFirst({ where: { id: parentId, companyId } });
    if (!parent) throw new NotFoundError("Parent account not found");
  }

  private async assertNoCycle(companyId: string, accountId: string, newParentId: string) {
    let currentId: string | null = newParentId;
    while (currentId) {
      if (currentId === accountId) {
        throw new ConflictError("Setting this parent would create a cycle in the account hierarchy");
      }
      const current: { parentId: string | null } | null = await this.prisma.account.findFirst({
        where: { id: currentId, companyId },
        select: { parentId: true },
      });
      currentId = current?.parentId ?? null;
    }
  }
}
