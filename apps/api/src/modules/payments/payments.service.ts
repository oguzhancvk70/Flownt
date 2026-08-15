import type { PrismaClient } from "@muhasebe/db";
import { ConflictError, NotFoundError } from "../../lib/errors";
import { Decimal } from "../../lib/money";
import type { CreatePaymentInput } from "./payments.schemas";

const PAYMENT_INCLUDE = { allocations: true, partner: true, cashBankAccount: { include: { account: true } } };

export class PaymentsService {
  constructor(private prisma: PrismaClient) {}

  async create(companyId: string, createdById: string, input: CreatePaymentInput) {
    const partner = await this.prisma.businessPartner.findFirst({ where: { id: input.partnerId, companyId } });
    if (!partner) throw new NotFoundError("Business partner not found");

    const cashBankAccount = await this.prisma.cashBankAccount.findFirst({
      where: { id: input.cashBankAccountId, companyId },
    });
    if (!cashBankAccount) throw new NotFoundError("Cash/bank account not found");

    const amount = new Decimal(input.amount);
    const allocatedTotal = input.allocations.reduce((acc, a) => acc.plus(a.amount), new Decimal(0));
    if (allocatedTotal.greaterThan(amount)) {
      throw new ConflictError("Sum of allocations cannot exceed the payment amount");
    }

    const expectedInvoiceType = input.direction === "RECEIPT" ? "SALES" : "PURCHASE";
    for (const allocation of input.allocations) {
      const invoice = await this.prisma.invoice.findFirst({
        where: { id: allocation.invoiceId, companyId },
      });
      if (!invoice) throw new NotFoundError(`Invoice ${allocation.invoiceId} not found`);
      if (invoice.partnerId !== input.partnerId) {
        throw new ConflictError(`Invoice ${invoice.number} does not belong to this partner`);
      }
      if (invoice.type !== expectedInvoiceType) {
        throw new ConflictError(`Invoice ${invoice.number} is not a ${expectedInvoiceType} invoice`);
      }
      if (invoice.status !== "POSTED") {
        throw new ConflictError(`Invoice ${invoice.number} must be posted before it can be paid`);
      }

      const priorAllocations = await this.prisma.paymentAllocation.aggregate({
        where: { invoiceId: invoice.id, payment: { status: { in: ["DRAFT", "POSTED"] } } },
        _sum: { amount: true },
      });
      const priorTotal = new Decimal(priorAllocations._sum.amount ?? 0);
      const newTotal = priorTotal.plus(allocation.amount);
      if (invoice.total && newTotal.greaterThan(invoice.total)) {
        throw new ConflictError(
          `Allocation to invoice ${invoice.number} would exceed its total (${invoice.total.toString()})`,
        );
      }
    }

    return this.prisma.payment.create({
      data: {
        companyId,
        direction: input.direction,
        partnerId: input.partnerId,
        cashBankAccountId: input.cashBankAccountId,
        amount,
        paymentDate: input.paymentDate,
        reference: input.reference ?? null,
        note: input.note ?? null,
        createdById,
        allocations: { create: input.allocations.map((a) => ({ invoiceId: a.invoiceId, amount: a.amount })) },
      },
      include: PAYMENT_INCLUDE,
    });
  }

  async list(companyId: string, filters: { status?: string } = {}) {
    return this.prisma.payment.findMany({
      where: { companyId, status: filters.status as never },
      include: PAYMENT_INCLUDE,
      orderBy: [{ paymentDate: "desc" }, { createdAt: "desc" }],
    });
  }

  async getById(companyId: string, paymentId: string) {
    const payment = await this.prisma.payment.findFirst({
      where: { id: paymentId, companyId },
      include: PAYMENT_INCLUDE,
    });
    if (!payment) throw new NotFoundError("Payment not found");
    return payment;
  }
}
