import type { PrismaClient } from "@muhasebe/db";
import { ConflictError, NotFoundError } from "../../lib/errors";
import { Decimal } from "../../lib/money";
import { JournalEntriesService } from "../ledger/journal-entries.service";
import { StockMovementsService } from "../inventory/stock-movements.service";

interface JournalLineDraft {
  accountId: string;
  partnerId?: string | null;
  debit: number;
  credit: number;
  exchangeRate: number;
  description?: string;
}

export class InvoicePostingService {
  constructor(private prisma: PrismaClient) {}

  async post(companyId: string, invoiceId: string, userId: string) {
    return this.prisma.$transaction(async (tx) => {
      const invoice = await tx.invoice.findFirst({
        where: { id: invoiceId, companyId },
        include: {
          partner: true,
          lines: {
            orderBy: { lineNumber: "asc" },
            include: { item: true, account: true, taxRate: { include: { taxAccount: true } } },
          },
        },
      });
      if (!invoice) throw new NotFoundError("Invoice not found");
      if (invoice.status !== "DRAFT") throw new ConflictError("Only draft invoices can be posted");

      const stockMovements = new StockMovementsService(tx);
      const journalEntries = new JournalEntriesService(tx);

      const lines: JournalLineDraft[] = [];
      const taxTotalsByAccount = new Map<string, Decimal>();
      let subtotalAndTax = new Decimal(0);

      for (const line of invoice.lines) {
        const lineSubtotal = new Decimal(line.quantity).times(line.unitPrice);
        const lineTax = line.taxRate ? lineSubtotal.times(line.taxRate.rate) : new Decimal(0);

        if (line.taxRate) {
          const current = taxTotalsByAccount.get(line.taxRate.taxAccountId) ?? new Decimal(0);
          taxTotalsByAccount.set(line.taxRate.taxAccountId, current.plus(lineTax));
        }

        if (invoice.type === "SALES") {
          const revenueAccountId = line.item ? line.item.revenueAccountId : line.accountId!;
          lines.push({
            accountId: revenueAccountId,
            debit: 0,
            credit: lineSubtotal.toNumber(),
            exchangeRate: 1,
            description: line.description,
          });

          if (line.item) {
            if (!invoice.warehouseId) throw new ConflictError("Invoice has no warehouse for stocked lines");
            const movement = await stockMovements.recordMovement(companyId, userId, {
              itemId: line.item.id,
              warehouseId: invoice.warehouseId,
              type: "ISSUE",
              quantity: new Decimal(line.quantity).toNumber(),
              movementDate: invoice.issueDate,
              sourceType: "INVOICE",
              sourceId: invoice.id,
              note: `${invoice.number} / line ${line.lineNumber}`,
            });
            const issuedCost = movement.quantity.times(movement.unitCost);
            lines.push({ accountId: line.item.cogsAccountId, debit: issuedCost.toNumber(), credit: 0, exchangeRate: 1 });
            lines.push({ accountId: line.item.inventoryAccountId, debit: 0, credit: issuedCost.toNumber(), exchangeRate: 1 });
          }
        } else {
          const targetAccountId = line.item ? line.item.inventoryAccountId : line.accountId!;
          lines.push({
            accountId: targetAccountId,
            debit: lineSubtotal.toNumber(),
            credit: 0,
            exchangeRate: 1,
            description: line.description,
          });

          if (line.item) {
            if (!invoice.warehouseId) throw new ConflictError("Invoice has no warehouse for stocked lines");
            await stockMovements.recordMovement(companyId, userId, {
              itemId: line.item.id,
              warehouseId: invoice.warehouseId,
              type: "RECEIPT",
              quantity: new Decimal(line.quantity).toNumber(),
              unitCost: new Decimal(line.unitPrice).toNumber(),
              movementDate: invoice.issueDate,
              sourceType: "INVOICE",
              sourceId: invoice.id,
              note: `${invoice.number} / line ${line.lineNumber}`,
            });
          }
        }

        subtotalAndTax = subtotalAndTax.plus(lineSubtotal).plus(lineTax);
      }

      for (const [taxAccountId, amount] of taxTotalsByAccount) {
        lines.push(
          invoice.type === "SALES"
            ? { accountId: taxAccountId, debit: 0, credit: amount.toNumber(), exchangeRate: 1 }
            : { accountId: taxAccountId, debit: amount.toNumber(), credit: 0, exchangeRate: 1 },
        );
      }

      lines.unshift(
        invoice.type === "SALES"
          ? {
              accountId: invoice.partner.controlAccountId,
              partnerId: invoice.partnerId,
              debit: subtotalAndTax.toNumber(),
              credit: 0,
              exchangeRate: 1,
            }
          : {
              accountId: invoice.partner.controlAccountId,
              partnerId: invoice.partnerId,
              debit: 0,
              credit: subtotalAndTax.toNumber(),
              exchangeRate: 1,
            },
      );

      const entry = await journalEntries.create(companyId, userId, {
        entryDate: invoice.issueDate,
        reference: invoice.number,
        description: `${invoice.type === "SALES" ? "Sales" : "Purchase"} invoice ${invoice.number}`,
        lines,
      });
      const posted = await journalEntries.post(companyId, entry.id, userId);

      return tx.invoice.update({
        where: { id: invoice.id },
        data: {
          status: "POSTED",
          total: subtotalAndTax,
          journalEntryId: posted.id,
          postedById: userId,
          postedAt: new Date(),
        },
        include: { lines: true, partner: true, warehouse: true, journalEntry: { include: { lines: true } } },
      });
    });
  }

  async cancel(companyId: string, invoiceId: string, userId: string) {
    return this.prisma.$transaction(async (tx) => {
      const invoice = await tx.invoice.findFirst({
        where: { id: invoiceId, companyId },
        include: { lines: { include: { item: true } } },
      });
      if (!invoice) throw new NotFoundError("Invoice not found");
      if (invoice.status !== "POSTED") throw new ConflictError("Only posted invoices can be cancelled");
      if (!invoice.journalEntryId) throw new ConflictError("Posted invoice is missing its journal entry");

      const journalEntries = new JournalEntriesService(tx);
      const stockMovements = new StockMovementsService(tx);

      const reversal = await journalEntries.reverse(companyId, invoice.journalEntryId, userId, {
        description: `Cancellation of invoice ${invoice.number}`,
      });

      const originalMovements = await tx.stockMovement.findMany({
        where: { companyId, sourceType: "INVOICE", sourceId: invoice.id },
      });
      for (const movement of originalMovements) {
        await stockMovements.recordMirrorMovement(companyId, userId, {
          itemId: movement.itemId,
          warehouseId: movement.warehouseId,
          type: movement.type === "ISSUE" ? "RECEIPT" : "ISSUE",
          quantity: movement.quantity,
          unitCost: movement.unitCost,
          movementDate: new Date(),
          sourceType: "INVOICE",
          sourceId: invoice.id,
          note: `Cancellation of invoice ${invoice.number}`,
        });
      }

      return tx.invoice.update({
        where: { id: invoice.id },
        data: {
          status: "CANCELLED",
          cancellationEntryId: reversal.id,
          cancelledById: userId,
          cancelledAt: new Date(),
        },
        include: { lines: true, partner: true, warehouse: true },
      });
    });
  }
}
