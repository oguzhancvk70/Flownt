import type { FastifyInstance } from "fastify";
import { createItemSchema, updateItemSchema } from "./items.schemas";
import { ItemsService } from "./items.service";
import { createStockMovementSchema, stockLevelQuerySchema } from "./stock-movements.schemas";
import { StockMovementsService } from "./stock-movements.service";
import { StockPostingService } from "./stock-posting.service";
import { createWarehouseSchema, updateWarehouseSchema } from "./warehouses.schemas";
import { WarehousesService } from "./warehouses.service";

export async function inventoryRoutes(fastify: FastifyInstance) {
  const warehouses = new WarehousesService(fastify.prisma);
  const items = new ItemsService(fastify.prisma);
  const stockMovements = new StockMovementsService(fastify.prisma);
  const stockPosting = new StockPostingService(fastify.prisma);

  // ── Warehouses ────────────────────────────────────────────────────────
  fastify.post(
    "/companies/:companyId/warehouses",
    { preHandler: [fastify.authenticate, fastify.requireCompanyRole("ACCOUNTANT")] },
    async (request, reply) => {
      const { companyId } = request.params as { companyId: string };
      const input = createWarehouseSchema.parse(request.body);
      const warehouse = await warehouses.create(companyId, input);
      return reply.status(201).send(warehouse);
    },
  );

  fastify.get(
    "/companies/:companyId/warehouses",
    { preHandler: [fastify.authenticate, fastify.requireCompanyRole("VIEWER")] },
    async (request) => {
      const { companyId } = request.params as { companyId: string };
      return warehouses.list(companyId);
    },
  );

  fastify.patch(
    "/companies/:companyId/warehouses/:warehouseId",
    { preHandler: [fastify.authenticate, fastify.requireCompanyRole("ACCOUNTANT")] },
    async (request) => {
      const { companyId, warehouseId } = request.params as { companyId: string; warehouseId: string };
      const input = updateWarehouseSchema.parse(request.body);
      return warehouses.update(companyId, warehouseId, input);
    },
  );

  // ── Items ─────────────────────────────────────────────────────────────
  fastify.post(
    "/companies/:companyId/items",
    { preHandler: [fastify.authenticate, fastify.requireCompanyRole("ACCOUNTANT")] },
    async (request, reply) => {
      const { companyId } = request.params as { companyId: string };
      const input = createItemSchema.parse(request.body);
      const item = await items.create(companyId, input);
      return reply.status(201).send(item);
    },
  );

  fastify.get(
    "/companies/:companyId/items",
    { preHandler: [fastify.authenticate, fastify.requireCompanyRole("VIEWER")] },
    async (request) => {
      const { companyId } = request.params as { companyId: string };
      return items.list(companyId);
    },
  );

  fastify.get(
    "/companies/:companyId/items/:itemId",
    { preHandler: [fastify.authenticate, fastify.requireCompanyRole("VIEWER")] },
    async (request) => {
      const { companyId, itemId } = request.params as { companyId: string; itemId: string };
      return items.getById(companyId, itemId);
    },
  );

  fastify.patch(
    "/companies/:companyId/items/:itemId",
    { preHandler: [fastify.authenticate, fastify.requireCompanyRole("ACCOUNTANT")] },
    async (request) => {
      const { companyId, itemId } = request.params as { companyId: string; itemId: string };
      const input = updateItemSchema.parse(request.body);
      return items.update(companyId, itemId, input);
    },
  );

  fastify.get(
    "/companies/:companyId/items/:itemId/stock",
    { preHandler: [fastify.authenticate, fastify.requireCompanyRole("VIEWER")] },
    async (request) => {
      const { companyId, itemId } = request.params as { companyId: string; itemId: string };
      const query = stockLevelQuerySchema.parse(request.query);
      return stockMovements.getStockLevel(companyId, itemId, query.warehouseId);
    },
  );

  // ── Stock movements ───────────────────────────────────────────────────
  fastify.post(
    "/companies/:companyId/stock-movements",
    { preHandler: [fastify.authenticate, fastify.requireCompanyRole("ACCOUNTANT")] },
    async (request, reply) => {
      const { companyId } = request.params as { companyId: string };
      const input = createStockMovementSchema.parse(request.body);
      const result = await stockPosting.createPostedMovement(companyId, request.user!.id, input);
      return reply.status(201).send(result);
    },
  );

  fastify.get(
    "/companies/:companyId/stock-movements",
    { preHandler: [fastify.authenticate, fastify.requireCompanyRole("VIEWER")] },
    async (request) => {
      const { companyId } = request.params as { companyId: string };
      const { itemId, warehouseId } = request.query as { itemId?: string; warehouseId?: string };
      return stockMovements.list(companyId, { itemId, warehouseId });
    },
  );
}
