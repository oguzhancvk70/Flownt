import type { PrismaClient } from "@muhasebe/db";
import { ConflictError, NotFoundError } from "../../lib/errors";

interface CreateCashBankAccountInput {
  type: "CASH" | "BANK";
  name: string;
  bankName?: string | null;
  iban?: string | null;
  accountId?: string;
  accountCode?: string;
  accountName?: string;
}

export class CashBankAccountsService {
  constructor(private prisma: PrismaClient) {}

  async create(companyId: string, input: CreateCashBankAccountInput) {
    let accountId = input.accountId;

    if (accountId) {
      const account = await this.prisma.account.findFirst({ where: { id: accountId, companyId } });
      if (!account) throw new NotFoundError("Account not found");
    } else {
      const existingCode = await this.prisma.account.findUnique({
        where: { companyId_code: { companyId, code: input.accountCode! } },
      });
      if (existingCode) throw new ConflictError(`Account code ${input.accountCode} already exists`);

      const account = await this.prisma.account.create({
        data: {
          companyId,
          code: input.accountCode!,
          name: input.accountName!,
          type: "ASSET",
          normalBalance: "DEBIT",
        },
      });
      accountId = account.id;
    }

    const existingLink = await this.prisma.cashBankAccount.findUnique({ where: { accountId } });
    if (existingLink) throw new ConflictError("This account is already linked to a cash/bank account");

    return this.prisma.cashBankAccount.create({
      data: {
        companyId,
        accountId,
        type: input.type,
        name: input.name,
        bankName: input.bankName ?? null,
        iban: input.iban ?? null,
      },
      include: { account: true },
    });
  }

  async list(companyId: string) {
    return this.prisma.cashBankAccount.findMany({
      where: { companyId },
      include: { account: true },
      orderBy: { name: "asc" },
    });
  }

  async getById(companyId: string, cashBankAccountId: string) {
    const account = await this.prisma.cashBankAccount.findFirst({
      where: { id: cashBankAccountId, companyId },
      include: { account: true },
    });
    if (!account) throw new NotFoundError("Cash/bank account not found");
    return account;
  }
}
