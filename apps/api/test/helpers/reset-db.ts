import type { PrismaClient } from "@muhasebe/db";

export async function resetDb(prisma: PrismaClient) {
  await prisma.$executeRawUnsafe(
    `TRUNCATE TABLE
      "RefreshToken", "CompanyUser",
      "PaymentAllocation", "Payment", "CashBankAccount",
      "InvoiceLine", "Invoice", "TaxRate", "NumberSequence",
      "StockMovement", "Item", "Warehouse",
      "JournalEntryLine", "JournalEntry", "FiscalPeriod",
      "BusinessPartner", "Account",
      "Company", "User"
    RESTART IDENTITY CASCADE`,
  );
}
