import "server-only";

import { randomUUID } from "node:crypto";
import { Prisma } from "@/generated/prisma/client";
import { writeAuditLog } from "@/lib/audit/write";
import { createNotification } from "@/lib/notifications/create";
import { prisma } from "@/lib/database/prisma";
import type {
  CreateTransferInput,
  ReceiveTransferInput,
  TransferListQuery,
} from "./schemas";

export class TransferNotFoundError extends Error {
  constructor() {
    super("Stock transfer not found.");
    this.name = "TransferNotFoundError";
  }
}

export class TransferConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TransferConflictError";
  }
}

export class TransferReferenceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TransferReferenceError";
  }
}

const transferSelect = {
  id: true,
  reference: true,
  status: true,
  reason: true,
  rejectionReason: true,
  createdAt: true,
  updatedAt: true,
  dispatchedAt: true,
  completedAt: true,
  sourceWarehouse: {
    select: {
      id: true,
      name: true,
      branch: { select: { id: true, name: true } },
    },
  },
  destinationWarehouse: {
    select: {
      id: true,
      name: true,
      branch: { select: { id: true, name: true } },
    },
  },
  createdBy: { select: { id: true, name: true } },
  approvedBy: { select: { id: true, name: true } },
  rejectedBy: { select: { id: true, name: true } },
  items: {
    select: {
      productId: true,
      requestedQuantity: true,
      shippedQuantity: true,
      receivedQuantity: true,
      product: { select: { sku: true, name: true, unit: true } },
    },
  },
} satisfies Prisma.StockTransferSelect;

const transferDetails = {
  select: transferSelect,
};

function isUniqueConstraintError(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

function receiptMatches(
  previousReceipt: Array<{
    productId: string;
    quantityDelta: Prisma.Decimal;
    actorId: string | null;
  }>,
  requestedItems: Array<{ productId: string; quantity: Prisma.Decimal }>,
  actorId: string,
) {
  return (
    previousReceipt.length === requestedItems.length &&
    requestedItems.every((item) => {
      const previous = previousReceipt.find(
        (movement) => movement.productId === item.productId,
      );
      return (
        previous?.actorId === actorId &&
        previous.quantityDelta.equals(item.quantity)
      );
    })
  );
}

function serializeTransfer<T extends { items: Array<{ requestedQuantity: Prisma.Decimal; shippedQuantity: Prisma.Decimal; receivedQuantity: Prisma.Decimal }> }>(transfer: T) {
  return {
    ...transfer,
    items: transfer.items.map((item) => ({
      ...item,
      requestedQuantity: item.requestedQuantity.toString(),
      shippedQuantity: item.shippedQuantity.toString(),
      receivedQuantity: item.receivedQuantity.toString(),
    })),
  };
}

export async function listTransfers(
  query: TransferListQuery,
  scope?: { warehouseIds?: string[]; branchIds?: string[] },
) {
  const allowedWarehouse: Prisma.WarehouseWhereInput[] = [];
  if (scope?.warehouseIds) allowedWarehouse.push({ id: { in: scope.warehouseIds } });
  if (scope?.branchIds) allowedWarehouse.push({ branchId: { in: scope.branchIds } });
  const where: Prisma.StockTransferWhereInput = {
    ...(query.status && { status: query.status }),
    ...(query.search && { reference: { contains: query.search, mode: "insensitive" } }),
    ...(allowedWarehouse.length > 0 && {
      OR: [
        { sourceWarehouse: { is: { OR: allowedWarehouse } } },
        { destinationWarehouse: { is: { OR: allowedWarehouse } } },
      ],
    }),
  };
  const [transfers, total] = await prisma.$transaction([
    prisma.stockTransfer.findMany({
      where,
      select: transferSelect,
      orderBy: { createdAt: "desc" },
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    }),
    prisma.stockTransfer.count({ where }),
  ]);
  return {
    data: transfers.map(serializeTransfer),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    },
  };
}

export async function getTransfer(id: string) {
  const transfer = await prisma.stockTransfer.findUnique({
    where: { id },
    ...transferDetails,
  });
  if (!transfer) throw new TransferNotFoundError();
  return serializeTransfer(transfer);
}

export async function createTransfer(input: CreateTransferInput, actorId: string) {
  if (input.sourceWarehouseId === input.destinationWarehouseId) {
    throw new TransferReferenceError("Source and destination warehouses must differ.");
  }
  const items = input.items.map((item) => ({
    productId: item.productId,
    requestedQuantity: new Prisma.Decimal(item.quantity),
  }));
  const id = randomUUID();
  const reference = `TR-${id}`;
  try {
    return await prisma.$transaction(async (transaction) => {
      const [warehouses, products] = await Promise.all([
        transaction.warehouse.count({
          where: {
            id: { in: [input.sourceWarehouseId, input.destinationWarehouseId] },
            isActive: true,
            branch: { isActive: true },
          },
        }),
        transaction.product.count({
          where: { id: { in: items.map((item) => item.productId) }, isActive: true },
        }),
      ]);
      if (warehouses !== 2) throw new TransferReferenceError("A selected warehouse is unavailable.");
      if (products !== items.length) throw new TransferReferenceError("One or more selected products are unavailable.");

      const transfer = await transaction.stockTransfer.create({
        data: {
          id,
          reference,
          sourceWarehouseId: input.sourceWarehouseId,
          destinationWarehouseId: input.destinationWarehouseId,
          reason: input.reason,
          createdById: actorId,
          items: { create: items },
        },
        select: transferSelect,
      });
      await writeAuditLog(transaction, {
        actorId,
        action: "transfer.create",
        entityType: "StockTransfer",
        entityId: transfer.id,
        details: {
          reference: transfer.reference,
          sourceWarehouseId: input.sourceWarehouseId,
          destinationWarehouseId: input.destinationWarehouseId,
        },
      });
      return serializeTransfer(transfer);
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new TransferConflictError("A transfer with this reference already exists.");
    }
    throw error;
  }
}

export async function decideTransfer(
  id: string,
  actorId: string,
  decision: "approve" | "reject",
  reason?: string,
) {
  return prisma.$transaction(async (transaction) => {
    const transfer = await transaction.stockTransfer.findUnique({
      where: { id },
      select: { status: true, createdById: true, reference: true },
    });
    if (!transfer) throw new TransferNotFoundError();
    if (transfer.status !== "REQUESTED") {
      throw new TransferConflictError("Only requested transfers can be approved or rejected.");
    }
    const transitioned = await transaction.stockTransfer.updateMany({
      where: { id, status: "REQUESTED" },
      data:
        decision === "approve"
          ? { status: "APPROVED", approvedById: actorId }
          : { status: "REJECTED", rejectedById: actorId, rejectionReason: reason },
    });
    if (!transitioned.count) {
      throw new TransferConflictError("Transfer was already processed.");
    }
    const updated = await transaction.stockTransfer.findUniqueOrThrow({
      where: { id },
      ...transferDetails,
    });
    await writeAuditLog(transaction, {
      actorId,
      action: `transfer.${decision}`,
      entityType: "StockTransfer",
      entityId: id,
      details: { status: updated.status, rejectionReason: reason ?? null },
    });
    await createNotification(transaction, {
      userId: transfer.createdById,
      title: decision === "approve" ? "Transfer approved" : "Transfer rejected",
      message: decision === "approve"
        ? `Transfer ${transfer.reference} has been approved.`
        : `Transfer ${transfer.reference} was rejected${reason ? `: ${reason}` : "."}`,
      entityType: "StockTransfer",
      entityId: id,
    });
    return serializeTransfer(updated);
  });
}

export async function dispatchTransfer(id: string, actorId: string) {
  return prisma.$transaction(async (transaction) => {
    const transfer = await transaction.stockTransfer.findUnique({
      where: { id },
      select: {
        id: true,
        status: true,
        sourceWarehouseId: true,
        reason: true,
        reference: true,
        items: { select: { productId: true, requestedQuantity: true } },
      },
    });
    if (!transfer) throw new TransferNotFoundError();
    if (transfer.status === "IN_TRANSIT" || transfer.status === "PARTIALLY_RECEIVED" || transfer.status === "RECEIVED") {
      return { transfer: serializeTransfer(await transaction.stockTransfer.findUniqueOrThrow({ where: { id }, ...transferDetails })), replayed: true };
    }
    if (transfer.status !== "APPROVED") {
      throw new TransferConflictError("Only approved transfers can be dispatched.");
    }

    const claimed = await transaction.stockTransfer.updateMany({
      where: { id, status: "APPROVED" },
      data: { status: "IN_TRANSIT", dispatchedAt: new Date() },
    });
    if (!claimed.count) {
      const current = await transaction.stockTransfer.findUniqueOrThrow({
        where: { id },
        select: { status: true },
      });
      if (current.status === "IN_TRANSIT" || current.status === "PARTIALLY_RECEIVED" || current.status === "RECEIVED") {
        return {
          transfer: serializeTransfer(await transaction.stockTransfer.findUniqueOrThrow({ where: { id }, ...transferDetails })),
          replayed: true,
        };
      }
      throw new TransferConflictError("Transfer status changed before dispatch.");
    }

    for (const item of transfer.items) {
      const result = await transaction.inventory.updateMany({
        where: {
          warehouseId: transfer.sourceWarehouseId,
          productId: item.productId,
          quantity: { gte: item.requestedQuantity },
        },
        data: { quantity: { decrement: item.requestedQuantity } },
      });
      if (!result.count) throw new TransferConflictError("Insufficient source stock to dispatch the full transfer.");
      await transaction.stockMovement.create({
        data: {
          warehouseId: transfer.sourceWarehouseId,
          productId: item.productId,
          type: "TRANSFER_OUT",
          quantityDelta: item.requestedQuantity.negated(),
          reason: transfer.reason,
          reference: transfer.reference,
          actorId,
          idempotencyKey: `transfer-dispatch:${transfer.id}:${item.productId}`,
        },
      });
      await transaction.stockTransferItem.update({
        where: { transferId_productId: { transferId: id, productId: item.productId } },
        data: { shippedQuantity: item.requestedQuantity },
      });
    }
    const updated = await transaction.stockTransfer.findUniqueOrThrow({
      where: { id },
      ...transferDetails,
    });
    await writeAuditLog(transaction, {
      actorId,
      action: "transfer.dispatch",
      entityType: "StockTransfer",
      entityId: id,
      details: { reference: transfer.reference, itemCount: transfer.items.length },
    });
    return { transfer: serializeTransfer(updated), replayed: false };
  });
}

export async function receiveTransfer(
  id: string,
  actorId: string,
  idempotencyKey: string,
  input: ReceiveTransferInput,
) {
  if (idempotencyKey.length < 8 || idempotencyKey.length > 32) {
    throw new TransferReferenceError("Idempotency-Key header must contain 8-32 characters.");
  }
  return prisma.$transaction(async (transaction) => {
    await transaction.$queryRaw`
      SELECT pg_advisory_xact_lock(hashtext(${id})::bigint) IS NULL AS acquired
    `;
    const transfer = await transaction.stockTransfer.findUnique({
      where: { id },
      select: {
        id: true,
        status: true,
        createdById: true,
        destinationWarehouseId: true,
        reference: true,
        items: {
          select: {
            productId: true,
            shippedQuantity: true,
            receivedQuantity: true,
          },
        },
      },
    });
    if (!transfer) throw new TransferNotFoundError();
    const requestedItems = input.items.map((item) => ({
      productId: item.productId,
      quantity: new Prisma.Decimal(item.quantity),
    }));
    const movementPrefix = `transfer-receive:${id}:${idempotencyKey}:`;
    const previousReceipt = await transaction.stockMovement.findMany({
      where: {
        reference: transfer.reference,
        idempotencyKey: { startsWith: movementPrefix },
      },
      select: {
        productId: true,
        quantityDelta: true,
        actorId: true,
      },
    });
    if (previousReceipt.length > 0) {
      if (!receiptMatches(previousReceipt, requestedItems, actorId)) {
        throw new TransferConflictError(
          "Idempotency key was already used for a different receipt.",
        );
      }
      const replayedTransfer = await transaction.stockTransfer.findUniqueOrThrow({
        where: { id },
        ...transferDetails,
      });
      return { transfer: serializeTransfer(replayedTransfer), replayed: true };
    }
    if (transfer.status !== "IN_TRANSIT" && transfer.status !== "PARTIALLY_RECEIVED") {
      throw new TransferConflictError("Only dispatched transfers can be received.");
    }

    for (const item of requestedItems) {
      const transferItem = transfer.items.find((candidate) => candidate.productId === item.productId);
      if (!transferItem) throw new TransferReferenceError("Received product is not part of this transfer.");
      const movementKey = `${movementPrefix}${item.productId}`;
      if (transferItem.receivedQuantity.add(item.quantity).gt(transferItem.shippedQuantity)) {
        throw new TransferConflictError("Received quantity exceeds the dispatched quantity.");
      }
      const recordedQuantity = await transaction.$executeRaw`
        UPDATE "StockTransferItem"
        SET "receivedQuantity" = "receivedQuantity" + ${item.quantity}
        WHERE "transferId" = ${id}::uuid
          AND "productId" = ${item.productId}::uuid
          AND "receivedQuantity" + ${item.quantity} <= "shippedQuantity"
      `;
      if (!recordedQuantity) {
        throw new TransferConflictError("Received quantity exceeds the dispatched quantity.");
      }
      await transaction.inventory.upsert({
        where: {
          warehouseId_productId: {
            warehouseId: transfer.destinationWarehouseId,
            productId: item.productId,
          },
        },
        create: {
          warehouseId: transfer.destinationWarehouseId,
          productId: item.productId,
          quantity: item.quantity,
        },
        update: { quantity: { increment: item.quantity } },
      });
      await transaction.stockMovement.create({
        data: {
          warehouseId: transfer.destinationWarehouseId,
          productId: item.productId,
          type: "TRANSFER_IN",
          quantityDelta: item.quantity,
          reason: `Received transfer ${transfer.reference}`,
          reference: transfer.reference,
          actorId,
          idempotencyKey: movementKey,
        },
      });
    }

    const refreshedItems = await transaction.stockTransferItem.findMany({
      where: { transferId: id },
      select: { shippedQuantity: true, receivedQuantity: true },
    });
    const complete = refreshedItems.every((item) =>
      item.receivedQuantity.gte(item.shippedQuantity),
    );
    const updated = await transaction.stockTransfer.update({
      where: { id },
      data: {
        status: complete ? "RECEIVED" : "PARTIALLY_RECEIVED",
        ...(complete && { completedAt: new Date() }),
      },
      ...transferDetails,
    });
    await writeAuditLog(transaction, {
      actorId,
      action: "transfer.receive",
      entityType: "StockTransfer",
      entityId: id,
      details: {
        reference: transfer.reference,
        receivedItems: requestedItems.map((item) => ({
          productId: item.productId,
          quantity: item.quantity.toString(),
        })),
        status: updated.status,
      },
    });
    await createNotification(transaction, {
      userId: transfer.createdById,
      title: "Transfer receipt recorded",
      message: `A receipt was recorded for transfer ${transfer.reference}. Current status: ${updated.status.toLowerCase().replaceAll("_", " ")}.`,
      entityType: "StockTransfer",
      entityId: id,
    });
    return { transfer: serializeTransfer(updated), replayed: false };
  });
}
