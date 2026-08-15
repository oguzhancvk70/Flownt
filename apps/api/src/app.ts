import cors from "@fastify/cors";
import Fastify from "fastify";
import { accountsRoutes } from "./modules/accounts/accounts.routes";
import { authRoutes } from "./modules/auth/auth.routes";
import { companiesRoutes } from "./modules/companies/companies.routes";
import { fiscalPeriodsRoutes } from "./modules/fiscal-periods/fiscal-periods.routes";
import { healthRoutes } from "./modules/health/health.routes";
import { inventoryRoutes } from "./modules/inventory/inventory.routes";
import { invoicingRoutes } from "./modules/invoicing/invoices.routes";
import { ledgerRoutes } from "./modules/ledger/ledger.routes";
import { partnersRoutes } from "./modules/partners/partners.routes";
import { paymentsRoutes } from "./modules/payments/payments.routes";
import { reportsRoutes } from "./modules/reports/reports.routes";
import { authPlugin } from "./plugins/auth";
import { registerErrorHandler } from "./plugins/error-handler";
import { prismaPlugin } from "./plugins/prisma";
import { tenantContextPlugin } from "./plugins/tenant-context";

export async function buildApp() {
  const fastify = Fastify({
    logger: {
      level: process.env.NODE_ENV === "test" ? "silent" : "info",
      transport: process.env.NODE_ENV === "development" ? { target: "pino-pretty" } : undefined,
    },
  });

  await fastify.register(cors, { origin: true });
  await fastify.register(prismaPlugin);
  await fastify.register(authPlugin);
  await fastify.register(tenantContextPlugin);
  registerErrorHandler(fastify);

  await fastify.register(healthRoutes);
  await fastify.register(authRoutes);
  await fastify.register(companiesRoutes);
  await fastify.register(accountsRoutes);
  await fastify.register(fiscalPeriodsRoutes);
  await fastify.register(ledgerRoutes);
  await fastify.register(partnersRoutes);
  await fastify.register(inventoryRoutes);
  await fastify.register(invoicingRoutes);
  await fastify.register(paymentsRoutes);
  await fastify.register(reportsRoutes);

  return fastify;
}
