export type CompanyRole = "OWNER" | "ADMIN" | "ACCOUNTANT" | "VIEWER";

export interface User {
  id: string;
  email: string;
  fullName: string;
  createdAt?: string;
}

export interface Company {
  id: string;
  name: string;
  functionalCurrency: string;
  memberships?: { role: CompanyRole }[];
}

export interface CompanyMember {
  id: string;
  userId: string;
  companyId: string;
  role: CompanyRole;
  user?: { id: string; email: string; fullName: string };
}

export type AccountType = "ASSET" | "LIABILITY" | "EQUITY" | "REVENUE" | "EXPENSE";
export type NormalBalance = "DEBIT" | "CREDIT";

export interface Account {
  id: string;
  code: string;
  name: string;
  type: AccountType;
  normalBalance: NormalBalance;
  parentId: string | null;
  isActive: boolean;
}

export interface FiscalPeriod {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  status: "OPEN" | "CLOSED";
}

export type JournalEntryStatus = "DRAFT" | "POSTED";

export interface JournalEntryLine {
  id: string;
  accountId: string;
  partnerId: string | null;
  debit: string;
  credit: string;
  currency: string;
  description: string | null;
}

export interface JournalEntry {
  id: string;
  entryDate: string;
  reference: string | null;
  description: string | null;
  status: JournalEntryStatus;
  lines: JournalEntryLine[];
}

export interface LedgerEntry {
  journalEntryId: string;
  entryDate: string;
  reference: string | null;
  description: string | null;
  debit: string;
  credit: string;
  runningBalance: string;
}

export interface AccountLedger {
  account: Account;
  entries: LedgerEntry[];
  endingBalance: string;
}

export interface TrialBalanceRow {
  accountId: string;
  code: string;
  name: string;
  type: AccountType;
  debit: string;
  credit: string;
}

export interface TrialBalance {
  rows: TrialBalanceRow[];
  totalDebit: string;
  totalCredit: string;
  isBalanced: boolean;
}

export type PartnerType = "CUSTOMER" | "VENDOR" | "BOTH";

export interface BusinessPartner {
  id: string;
  type: PartnerType;
  name: string;
  email: string | null;
  phone: string | null;
  taxId: string | null;
  controlAccountId: string;
  isActive: boolean;
}

export interface PartnerBalance {
  partnerId: string;
  name: string;
  type: PartnerType;
  balance: string;
}

export interface AgingRow {
  partnerId: string;
  name: string;
  type: PartnerType;
  totalOpen: string;
  unappliedCredit: string;
  buckets: { current_0_30: string; days_31_60: string; days_61_90: string; days_over_90: string };
}

export interface PartnerStatement {
  partner: BusinessPartner;
  entries: LedgerEntry[];
  endingBalance: string;
}

export type CostingMethod = "FIFO" | "WEIGHTED_AVERAGE";

export interface Warehouse {
  id: string;
  code: string;
  name: string;
  isActive: boolean;
}

export interface Item {
  id: string;
  sku: string;
  name: string;
  unit: string;
  costingMethod: CostingMethod;
  inventoryAccountId: string;
  cogsAccountId: string;
  revenueAccountId: string;
  isActive: boolean;
}

export interface StockLevel {
  itemId: string;
  warehouseId: string | null;
  quantityOnHand: string;
  totalValue: string;
  averageUnitCost: string;
}

export type StockMovementType = "RECEIPT" | "ISSUE";

export interface StockMovement {
  id: string;
  itemId: string;
  warehouseId: string;
  type: StockMovementType;
  quantity: string;
  unitCost: string;
  movementDate: string;
  note: string | null;
}

export interface TaxRate {
  id: string;
  name: string;
  rate: string;
  taxAccountId: string;
  isActive: boolean;
}

export type InvoiceType = "SALES" | "PURCHASE";
export type InvoiceStatus = "DRAFT" | "POSTED" | "CANCELLED";

export interface InvoiceLine {
  id: string;
  itemId: string | null;
  accountId: string | null;
  description: string;
  quantity: string;
  unitPrice: string;
  taxRateId: string | null;
  lineNumber: number;
}

export interface Invoice {
  id: string;
  type: InvoiceType;
  number: string;
  partnerId: string;
  partner?: BusinessPartner;
  issueDate: string;
  dueDate: string | null;
  warehouseId: string | null;
  status: InvoiceStatus;
  total: string | null;
  lines: InvoiceLine[];
}

export interface CashBankAccount {
  id: string;
  accountId: string;
  type: "CASH" | "BANK";
  name: string;
  bankName: string | null;
  iban: string | null;
  account?: Account;
}

export type PaymentDirection = "RECEIPT" | "DISBURSEMENT";
export type PaymentStatus = "DRAFT" | "POSTED" | "CANCELLED";

export interface PaymentAllocation {
  id: string;
  invoiceId: string;
  amount: string;
}

export interface Payment {
  id: string;
  direction: PaymentDirection;
  partnerId: string;
  cashBankAccountId: string;
  amount: string;
  paymentDate: string;
  reference: string | null;
  note: string | null;
  status: PaymentStatus;
  allocations: PaymentAllocation[];
  partner?: BusinessPartner;
  cashBankAccount?: CashBankAccount;
}

export interface BalanceSheetRow {
  accountId: string | null;
  code: string | null;
  name: string;
  type: string;
  balance: string;
}

export interface BalanceSheet {
  asOf: string;
  assets: BalanceSheetRow[];
  liabilities: BalanceSheetRow[];
  equity: BalanceSheetRow[];
  totalAssets: string;
  totalLiabilities: string;
  totalEquity: string;
  isBalanced: boolean;
}

export interface IncomeStatement {
  from: string | null;
  to: string | null;
  revenue: BalanceSheetRow[];
  expense: BalanceSheetRow[];
  totalRevenue: string;
  totalExpense: string;
  netIncome: string;
}

export interface StockValuationRow {
  itemId: string;
  sku: string;
  name: string;
  quantityOnHand: string;
  averageUnitCost: string;
  totalValue: string;
}

export interface StockValuation {
  rows: StockValuationRow[];
  totalValue: string;
}
