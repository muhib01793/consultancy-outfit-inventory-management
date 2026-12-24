import "server-only";

import { randomUUID } from "node:crypto";
import { Prisma } from "@/generated/prisma/client";
import { writeAuditLog } from "@/lib/audit/write";
import { createNotification } from "@/lib/notifications/create";
import { prisma } from "@/lib/database/prisma";
import type {
  CreatePurchaseOrderInput,
  PurchaseOrderListQuery,
  ReceivePurchaseOrderInput,
} from "./schemas";

export class PurchaseOrderNotFoundError extends Error {
  constructor() {
    super("Purchase order not found.");
    this.name = "PurchaseOrderNotFoundError";
  }
}

export class PurchaseOrderConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PurchaseOrderConflictError";
  }
}

export class PurchaseOrderReferenceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PurchaseOrderReferenceError";
  }
}

const orderSelect = {
  id: true,
  reference: true,
  status: true,
  notes: true,
  orderedAt: true,
  expectedAt: true,
  receivedAt: true,
  createdAt: true,
  updatedAt: true,
  supplier: { select: { id: true, name: true } },
  warehouse: {
    select: {
      id: true,
      name: true,
      branch: { select: { id: true, name: true } },
    },
  },
  createdBy: { select: { id: true, name: true } },
  items: {
    select: {
      productId: true,
      orderedQuantity: true,
      receivedQuantity: true,
      unitCost: true,
      product: { select: { sku: true, name: true, unit: true } },
    },
  },
} satisfies Prisma.PurchaseOrderSelect;

const orderDetails = { select: orderSelect };

function serializeOrder<T extends { items: Array<{ orderedQuantity: Prisma.Decimal; receivedQuantity: Prisma.Decimal; unitCost: Prisma.Decimal }> }>(order: T) {
  return {
    ...order,
    items: order.items.map((item) => ({
      ...item,
      orderedQuantity: item.orderedQuantity.toString(),
      receivedQuantity: item.receivedQuantity.toString(),
      unitCost: item.unitCost.toString(),
    })),
  };
}

function isUniqueConstraintError(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

function receiptMatches(
  previous: Array<{ productId: string; quantityDelta: Prisma.Decimal; actorId: string | null }>,
  requested: Array<{ productId: string; quantity: Prisma.Decimal }>,
  actorId: string,
) {
  return previous.length === requested.length && requested.every((item) => {
    const movement = previous.find((entry) => entry.productId === item.productId);
    return movement?.actorId === actorId && movement.quantityDelta.equals(item.quantity);
  });
}

export async function listPurchaseOrders(
  query: PurchaseOrderListQuery,
  scope?: { warehouseIds?: string[]; branchIds?: string[] },
) {
  const allowedWarehouse: Prisma.WarehouseWhereInput[] = [];
  if (scope?.warehouseIds) allowedWarehouse.push({ id: { in: scope.warehouseIds } });
  if (scope?.branchIds) allowedWarehouse.push({ branchId: { in: scope.branchIds } });
  const where: Prisma.PurchaseOrderWhereInput = {
    ...(query.status && { status: query.status }),
    ...(query.supplierId && { supplierId: query.supplierId }),
    ...(query.warehouseId && { warehouseId: query.warehouseId }),
    ...(query.search && {
      OR: [
        { reference: { contains: query.search, mode: "insensitive" } },
        { supplier: { is: { name: { contains: query.search, mode: "insensitive" } } } },
      ],
    }),
    ...(allowedWarehouse.length > 0 && {
      warehouse: { is: { OR: allowedWarehouse } },
    }),
  };
  const [orders, total] = await prisma.$transaction([
    prisma.purchaseOrder.findMany({
      where,
      ...orderDetails,
      orderBy: { createdAt: "desc" },
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    }),
    prisma.purchaseOrder.count({ where }),
  ]);
  return {
    data: orders.map(serializeOrder),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    },
  };
}

export async function getPurchaseOrder(id: string) {
  const order = await prisma.purchaseOrder.findUnique({ where: { id }, ...orderDetails });
  if (!order) throw new PurchaseOrderNotFoundError();
  return serializeOrder(order);
}

export async function createPurchaseOrder(input: CreatePurchaseOrderInput, actorId: string) {
  const [supplier, warehouse, products] = await Promise.all([
    prisma.supplier.findFirst({ where: { id: input.supplierId, isActive: true }, select: { id: true } }),
    prisma.warehouse.findFirst({
      where: { id: input.warehouseId, isActive: true, branch: { isActive: true } },
      select: { id: true },
    }),
    prisma.product.count({
      where: { id: { in: input.items.map((item) => item.productId) }, isActive: true },
    }),
  ]);
  if (!supplier) throw new PurchaseOrderReferenceError("Selected supplier is unavailable.");
  if (!warehouse) throw new PurchaseOrderReferenceError("Selected warehouse is unavailable.");
  if (products !== input.items.length) throw new PurchaseOrderReferenceError("One or more selected products are unavailable.");

  const id = randomUUID();
  const reference = `PO-${id}`;
  return prisma.$transaction(async (transaction) => {
    const order = await transaction.purchaseOrder.create({
      data: {
        id,
        reference,
        supplierId: input.supplierId,
        warehouseId: input.warehouseId,
        notes: input.notes,
        expectedAt: input.expectedAt ? new Date(input.expectedAt) : null,
        createdById: actorId,
        items: {
          create: input.items.map((item) => ({
            productId: item.productId,
            orderedQuantity: new Prisma.Decimal(item.quantity),
            unitCost: new Prisma.Decimal(item.unitCost),
          })),
        },
      },
      ...orderDetails,
    });
    await writeAuditLog(transaction, {
      actorId,
      action: "purchase.create",
      entityType: "PurchaseOrder",
      entityId: order.id,
      details: {
        reference: order.reference,
        supplierId: input.supplierId,
        warehouseId: input.warehouseId,
        itemCount: input.items.length,
      },
    });
    return serializeOrder(order);
  });
}

export async function updatePurchaseOrderStatus(
  id: string,
  status: "ORDERED" | "CANCELLED",
  actorId: string,
) {
  return prisma.$transaction(async (transaction) => {
    const order = await transaction.purchaseOrder.findUnique({
      where: { id },
      select: { status: true },
    });
    if (!order) throw new PurchaseOrderNotFoundError();
    if (status === "ORDERED" && order.status !== "DRAFT") {
      throw new PurchaseOrderConflictError("Only draft purchase orders can be ordered.");
    }
    if (status === "CANCELLED" && order.status !== "DRAFT" && order.status !== "ORDERED") {
      throw new PurchaseOrderConflictError("Only unreceived purchase orders can be cancelled.");
    }
    const updated = await transaction.purchaseOrder.updateMany({
      where: { id, status: order.status },
      data: { status, ...(status === "ORDERED" && { orderedAt: new Date() }) },
    });
    if (!updated.count) throw new PurchaseOrderConflictError("Purchase order status changed; reload and try again.");
    const updatedOrder = await transaction.purchaseOrder.findUniqueOrThrow({
      where: { id },
      ...orderDetails,
    });
    await writeAuditLog(transaction, {
      actorId,
      action: `purchase.${status.toLowerCase()}`,
      entityType: "PurchaseOrder",
      entityId: id,
      details: { reference: updatedOrder.reference, status },
    });
    return serializeOrder(updatedOrder);
  });
}

export async function receivePurchaseOrder(
  id: string,
  actorId: string,
  idempotencyKey: string,
  input: ReceivePurchaseOrderInput,
) {
  if (idempotencyKey.length < 8 || idempotencyKey.length > 32) {
    throw new PurchaseOrderReferenceError("Idempotency-Key header must contain 8-32 characters.");
  }
  const requested = input.items.map((item) => ({
    productId: item.productId,
    quantity: new Prisma.Decimal(item.quantity),
  }));
  const movementPrefix = `purchase-receive:${id}:${idempotencyKey}:`;
  try {
    return await prisma.$transaction(async (transaction) => {
      await transaction.$queryRaw`
        SELECT pg_advisory_xact_lock(hashtext(${id})::bigint) IS NULL AS acquired
      `;
      const order = await transaction.purchaseOrder.findUnique({
        where: { id },
        select: {
          reference: true,
          warehouseId: true,
          createdById: true,
          status: true,
          items: { select: { productId: true, orderedQuantity: true, receivedQuantity: true } },
        },
      });
      if (!order) throw new PurchaseOrderNotFoundError();
      const previous = await transaction.stockMovement.findMany({
        where: { reference: order.reference, idempotencyKey: { startsWith: movementPrefix } },
        select: { productId: true, quantityDelta: true, actorId: true },
      });
      if (previous.length) {
        if (!receiptMatches(previous, requested, actorId)) {
          throw new PurchaseOrderConflictError("Idempotency key was already used for a different receipt.");
        }
        return {
          order: serializeOrder(await transaction.purchaseOrder.findUniqueOrThrow({ where: { id }, ...orderDetails })),
          replayed: true,
        };
      }
      if (order.status !== "ORDERED" && order.status !== "PARTIALLY_RECEIVED") {
        throw new PurchaseOrderConflictError("Only ordered purchase orders can be received.");
      }

      for (const item of requested) {
        const orderItem = order.items.find((candidate) => candidate.productId === item.productId);
        if (!orderItem) throw new PurchaseOrderReferenceError("Received product is not part of this purchase order.");
        const recorded = await transaction.$executeRaw`
          UPDATE "PurchaseOrderItem"
          SET "receivedQuantity" = "receivedQuantity" + ${item.quantity}
          WHERE "purchaseOrderId" = ${id}::uuid
            AND "productId" = ${item.productId}::uuid
            AND "receivedQuantity" + ${item.quantity} <= "orderedQuantity"
        `;
        if (!recorded) throw new PurchaseOrderConflictError("Received quantity exceeds the ordered quantity.");
        await transaction.inventory.upsert({
          where: { warehouseId_productId: { warehouseId: order.warehouseId, productId: item.productId } },
          create: { warehouseId: order.warehouseId, productId: item.productId, quantity: item.quantity },
          update: { quantity: { increment: item.quantity } },
        });
        await transaction.stockMovement.create({
          data: {
            warehouseId: order.warehouseId,
            productId: item.productId,
            type: "RECEIPT",
            quantityDelta: item.quantity,
            reason: `Received purchase order ${order.reference}`,
            reference: order.reference,
            actorId,
            idempotencyKey: `${movementPrefix}${item.productId}`,
          },
        });
      }
      const refreshed = await transaction.purchaseOrderItem.findMany({
        where: { purchaseOrderId: id },
        select: { orderedQuantity: true, receivedQuantity: true },
      });
      const complete = refreshed.every((item) => item.receivedQuantity.gte(item.orderedQuantity));
      const updated = await transaction.purchaseOrder.update({
        where: { id },
        data: {
          status: complete ? "RECEIVED" : "PARTIALLY_RECEIVED",
          ...(complete && { receivedAt: new Date() }),
        },
        ...orderDetails,
      });
      await writeAuditLog(transaction, {
        actorId,
        action: "purchase.receive",
        entityType: "PurchaseOrder",
        entityId: id,
        details: {
          reference: order.reference,
          receivedItems: requested.map((item) => ({
            productId: item.productId,
            quantity: item.quantity.toString(),
          })),
          status: updated.status,
        },
      });
      await createNotification(transaction, {
        userId: order.createdById,
        title: "Purchase receipt recorded",
        message: `A receipt was recorded for purchase order ${order.reference}. Current status: ${updated.status.toLowerCase().replaceAll("_", " ")}.`,
        entityType: "PurchaseOrder",
        entityId: id,
      });
      return { order: serializeOrder(updated), replayed: false };
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      const order = await prisma.purchaseOrder.findUniqueOrThrow({
        where: { id },
        select: { reference: true },
      });
      const previous = await prisma.stockMovement.findMany({
        where: { reference: order.reference, idempotencyKey: { startsWith: movementPrefix } },
        select: { productId: true, quantityDelta: true, actorId: true },
      });
      if (receiptMatches(previous, requested, actorId)) {
        return {
          order: serializeOrder(await prisma.purchaseOrder.findUniqueOrThrow({ where: { id }, ...orderDetails })),
          replayed: true,
        };
      }
      throw new PurchaseOrderConflictError("Idempotency key was already used for a different receipt.");
    }
    throw error;
  }
}
