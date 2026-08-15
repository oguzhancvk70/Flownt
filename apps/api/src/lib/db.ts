import type { Prisma, PrismaClient } from "@muhasebe/db";

// Servisleri hem normal bir PrismaClient'la hem de bir $transaction bloğu
// içindeki geçici (tx) client'la kullanılabilir kılar — bu sayede birden
// fazla servisi (örn. stok hareketi + yevmiye kaydı) tek bir atomik
// veritabanı işlemi içinde birleştirebiliriz.
export type PrismaOrTx = PrismaClient | Prisma.TransactionClient;
