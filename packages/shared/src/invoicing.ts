export const INVOICE_TYPES = ["SALES", "PURCHASE"] as const;
export type InvoiceTypeName = (typeof INVOICE_TYPES)[number];

export const INVOICE_STATUSES = ["DRAFT", "POSTED", "CANCELLED"] as const;
export type InvoiceStatusName = (typeof INVOICE_STATUSES)[number];
