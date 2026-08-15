import type { PrismaClient } from "@muhasebe/db";

// Postgres'in atomik upsert'i (INSERT ... ON CONFLICT DO UPDATE) sayesinde
// eşzamanlı isteklerde bile çakışmasız, artan bir sıra numarası üretir.
export async function getNextSequenceNumber(prisma: PrismaClient, companyId: string, key: string): Promise<number> {
  const result = await prisma.numberSequence.upsert({
    where: { companyId_key: { companyId, key } },
    create: { companyId, key, nextValue: 2 },
    update: { nextValue: { increment: 1 } },
  });
  return result.nextValue - 1;
}
