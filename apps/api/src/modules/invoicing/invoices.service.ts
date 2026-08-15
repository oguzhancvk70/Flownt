import type { InvoiceTypeName } from "@muhasebe/shared";
import type { PrismaClient } from "@muhasebe/db";
import { ConflictError, NotFoundError } from "../../lib/errors";
import { getNextSequenceNumber } from "../../lib/sequence";
import type { CreateInvoiceInput } from "./invoices.schemas";

const INVOICE_INCLUDE = { lines: { orderBy: { lineNumber: "asc" as const } }, partner: true, warehouse: true };

export class InvoicesService {
  constructor(private prisma: PrismaClient) {}

  async create(companyId: string, createdById: string, input: CreateInvoiceInput) {
    const partner = await this.prisma.businessPartner.findFirst({ where: { id: input.partnerId, companyId } });
    if (!partner) throw new NotFoundError("Business partner not found");

    if (input.warehouseId) {
      const warehouse = await this.prisma.warehouse.findFirst({ where: { id: input.warehouseId, companyId } });
      if (!warehouse) throw new NotFoundError("Warehouse not found");
    }

    const hasStockedLine = input.lines.some((line) => line.itemId);
    if (hasStockedLine && !input.warehouseId) {
      throw new ConflictError("warehouseId is required when an invoice line references an item");
    }

    const company = await this.prisma.company.findUniqueOrThrow({ where: { id: companyId } });
    const number = await getNextSequenceNumber(this.prisma, companyId, `INVOICE_${input.type}`);
    const formattedNumber = `${input.type === "SALES" ? "SI" : "PI"}-${String(number).padStart(6, "0")}`;

    return this.prisma.invoice.create({
      data: {
        companyId,
        type: input.type,
        number: formattedNumber,
        partnerId: input.partnerId,
        issueDate: input.issueDate,
        dueDate: input.dueDate ?? null,
        warehouseId: input.warehouseId ?? null,
        currency: company.functionalCurrency,
        notes: input.notes ?? null,
        createdById,
        lines: {
          create: input.lines.map((line, index) => ({
            itemId: line.itemId ?? null,
            accountId: line.accountId ?? null,
            description: line.description,
            quantity: line.quantity,
            unitPrice: line.unitPrice,
            taxRateId: line.taxRateId ?? null,
            lineNumber: index + 1,
          })),
        },
      },
      include: INVOICE_INCLUDE,
    });
  }

  async update(companyId: string, invoiceId: string, input: Omit<CreateInvoiceInput, "type">) {
    const invoice = await this.getById(companyId, invoiceId);
    if (invoice.status !== "DRAFT") throw new ConflictError("Only draft invoices can be edited");

    if (input.warehouseId) {
      const warehouse = await this.prisma.warehouse.findFirst({ where: { id: input.warehouseId, companyId } });
      if (!warehouse) throw new NotFoundError("Warehouse not found");
    }
    const hasStockedLine = input.lines.some((line) => line.itemId);
    if (hasStockedLine && !input.warehouseId) {
      throw new ConflictError("warehouseId is required when an invoice line references an item");
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.invoiceLine.deleteMany({ where: { invoiceId } });
      return tx.invoice.update({
        where: { id: invoiceId },
        data: {
          partnerId: input.partnerId,
          issueDate: input.issueDate,
          dueDate: input.dueDate ?? null,
          warehouseId: input.warehouseId ?? null,
          notes: input.notes ?? null,
          lines: {
            create: input.lines.map((line, index) => ({
              itemId: line.itemId ?? null,
              accountId: line.accountId ?? null,
              description: line.description,
              quantity: line.quantity,
              unitPrice: line.unitPrice,
              taxRateId: line.taxRateId ?? null,
              lineNumber: index + 1,
            })),
          },
        },
        include: INVOICE_INCLUDE,
      });
    });
  }

  async list(companyId: string, filters: { type?: InvoiceTypeName; status?: string } = {}) {
    return this.prisma.invoice.findMany({
      where: { companyId, type: filters.type, status: filters.status as never },
      include: INVOICE_INCLUDE,
      orderBy: [{ issueDate: "desc" }, { createdAt: "desc" }],
    });
  }

  async getById(companyId: string, invoiceId: string) {
    const invoice = await this.prisma.invoice.findFirst({
      where: { id: invoiceId, companyId },
      include: INVOICE_INCLUDE,
    });
    if (!invoice) throw new NotFoundError("Invoice not found");
    return invoice;
  }
}
