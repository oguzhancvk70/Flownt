import { Prisma } from "@muhasebe/db";

export const Decimal = Prisma.Decimal;
export type Decimal = Prisma.Decimal;
type DecimalValue = Prisma.Decimal.Value;

export function toDecimal(value: DecimalValue): Decimal {
  return new Decimal(value);
}

export function sumDecimals(values: DecimalValue[]): Decimal {
  return values.reduce((acc: Decimal, v) => acc.plus(v), new Decimal(0));
}
