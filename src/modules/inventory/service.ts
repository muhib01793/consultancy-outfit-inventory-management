import "server-only";

import { Prisma, StockMovementType } from "@/generated/prisma/client";
import { writeAuditLog } from "@/lib/audit/write";
import { prisma } from "@/lib/database/prisma";
import type {
  CreateStockMovementInput,
  ListInventoryQuery,
  ListMovementQuery,
} from "./schemas";

type InventoryAccessScope = {
  branchIds?: string[];
  warehouseIds?: string[];
};

export class InventoryNotFoundError extends Error {
  constructor(message = "Inventory record not found.") {
    super(message);
    this.name = "InventoryNotFoundError";
  }
}

export class InsufficientStockError extends Error {
  constructor() {
    super("The available stock is insufficient for this operation.");
    this.name = "InsufficientStockError";
  }
}

export class InventoryConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InventoryConflictError";
  }
}

export class InvalidInventoryReferenceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidInventoryReferenceError";
  }
}

function isUniqueConstraintError(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

function movementDelta(input: CreateStockMovementInput) {
  const quantity = new Prisma.Decimal(input.quantity);
  if (input.type === "ISSUE" || input.type === "DAMAGE") return quantity.negated();
  if (input.type === "ADJUSTMENT" && input.direction === "decrease") {
    return quantity.negated();
  }
  return quantity;
}

function sameRequest(
  existing: {
    productId: string;
    warehouseId: string;
    type: StockMovementType;
    quantityDelta: Prisma.Decimal;
    reason: string | null;
    reference: string | null;
    actorId: string | null;
  },
  input: CreateStockMovementInput,
  delta: Prisma.Decimal,
  actorId: string,
) {
  return (
    existing.productId === input.productId &&
    existing.warehouseId === input.warehouseId &&
    existing.type === input.type &&
    existing.quantityDelta.equals(delta) &&
    existing.reason === input.reason &&
    existing.reference === (input.reference || null) &&
    existing.actorId === actorId
  );
}

export async function listInventory(
  query: ListInventoryQuery,
  scope?: InventoryAccessScope,
) {
  const conditions: Prisma.Sql[] = [];
  if (query.productId) conditions.push(Prisma.sql`i."productId" = ${query.productId}::uuid`);
  if (query.warehouseId) conditions.push(Prisma.sql`i."warehouseId" = ${query.warehouseId}::uuid`);
  if (query.branchId) conditions.push(Prisma.sql`w."branchId" = ${query.branchId}::uuid`);
  if (query.categoryId) conditions.push(Prisma.sql`p."categoryId" = ${query.categoryId}::uuid`);
  if (query.status === "low") {
    conditions.push(Prisma.sql`i."quantity" > 0 AND i."reorderLevel" > 0 AND i."quantity" <= i."reorderLevel"`);
  }
  if (query.status === "out") conditions.push(Prisma.sql`i."quantity" = 0`);
  if (query.search) {
    const term = `%${query.search}%`;
    conditions.push(
      Prisma.sql`(p."name" ILIKE ${term} OR p."sku" ILIKE ${term} OR w."name" ILIKE ${term} OR b."name" ILIKE ${term})`,
    );
  }

  if (scope?.branchIds || scope?.warehouseIds) {
    const accessConditions: Prisma.Sql[] = [];
    if (scope.branchIds) {
      accessConditions.push(
        scope.branchIds.length
          ? Prisma.sql`w."branchId" IN (${Prisma.join(scope.branchIds.map((id) => Prisma.sql`${id}::uuid`))})`
          : Prisma.sql`FALSE`,
      );
    }
    if (scope.warehouseIds) {
      accessConditions.push(
        scope.warehouseIds.length
          ? Prisma.sql`w."id" IN (${Prisma.join(scope.warehouseIds.map((id) => Prisma.sql`${id}::uuid`))})`
          : Prisma.sql`FALSE`,
      );
    }
    conditions.push(Prisma.sql`(${Prisma.join(accessConditions, " OR ")})`);
  }

  const whereSql = Prisma.sql`WHERE ${Prisma.join(
    conditions.length ? conditions : [Prisma.sql`TRUE`],
    " AND ",
  )}`;
  const skip = (query.page - 1) * query.limit;
  const [rows, count] = await Promise.all([
    prisma.$queryRaw<
      Array<{
        warehouseId: string;
        productId: string;
        quantity: Prisma.Decimal;
        reorderLevel: Prisma.Decimal;
        updatedAt: Date;
        productName: string;
        sku: string;
        unit: string;
        categoryName: string | null;
        warehouseName: string;
        branchId: string;
        branchName: string;
      }>
    >(Prisma.sql`
      SELECT i."warehouseId", i."productId", i."quantity", i."reorderLevel", i."updatedAt",
             p."name" AS "productName", p."sku", p."unit",
             c."name" AS "categoryName", w."name" AS "warehouseName",
             b."id" AS "branchId", b."name" AS "branchName"
      FROM "Inventory" i
      JOIN "Product" p ON p."id" = i."productId"
      JOIN "Warehouse" w ON w."id" = i."warehouseId"
      JOIN "Branch" b ON b."id" = w."branchId"
      LEFT JOIN "Category" c ON c."id" = p."categoryId"
      ${whereSql}
      ORDER BY p."name" ASC, w."name" ASC
      LIMIT ${query.limit} OFFSET ${skip}
    `),
    prisma.$queryRaw<Array<{ total: bigint }>>(Prisma.sql`
      SELECT COUNT(*) AS total
      FROM "Inventory" i
      JOIN "Product" p ON p."id" = i."productId"
      JOIN "Warehouse" w ON w."id" = i."warehouseId"
      JOIN "Branch" b ON b."id" = w."branchId"
      ${whereSql}
    `),
  ]);
  const total = Number(count[0]?.total ?? BigInt(0));

  return {
    data: rows.map((row) => ({
      ...row,
      quantity: row.quantity.toString(),
      reorderLevel: row.reorderLevel.toString(),
      status:
        row.quantity.isZero()
          ? "out_of_stock"
          : row.reorderLevel.isPositive() && row.quantity.lte(row.reorderLevel)
            ? "low_stock"
            : "available",
    })),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    },
  };
}

export async function getInventoryDetails(warehouseId: string, productId: string) {
  const inventory = await prisma.inventory.findUnique({
    where: { warehouseId_productId: { warehouseId, productId } },
    select: {
      warehouseId: true,
      productId: true,
      quantity: true,
      reorderLevel: true,
      updatedAt: true,
      product: { select: { sku: true, name: true, unit: true, category: { select: { name: true } } } },
      warehouse: { select: { id: true, name: true, branch: { select: { id: true, name: true } } } },
      movements: {
        orderBy: { createdAt: "desc" },
        take: 20,
        select: {
          id: true,
          type: true,
          quantityDelta: true,
          reason: true,
          reference: true,
          createdAt: true,
          actor: { select: { id: true, name: true, email: true } },
        },
      },
    },
  });
  if (!inventory) throw new InventoryNotFoundError();

  return {
    ...inventory,
    quantity: inventory.quantity.toString(),
    reorderLevel: inventory.reorderLevel.toString(),
    movements: inventory.movements.map((movement) => ({
      ...movement,
      quantityDelta: movement.quantityDelta.toString(),
    })),
  };
}

export async function listStockMovements(
  query: ListMovementQuery,
  scope?: InventoryAccessScope,
) {
  const warehouseFilter: Prisma.WarehouseWhereInput[] = [];
  if (query.branchId) warehouseFilter.push({ branchId: query.branchId });
  if (query.warehouseId) warehouseFilter.push({ id: query.warehouseId });
  const accessFilter: Prisma.WarehouseWhereInput[] = [];
  if (scope?.branchIds) accessFilter.push({ branchId: { in: scope.branchIds } });
  if (scope?.warehouseIds) accessFilter.push({ id: { in: scope.warehouseIds } });

  const where: Prisma.StockMovementWhereInput = {
    ...(query.productId && { productId: query.productId }),
    ...(query.type && { type: query.type }),
    ...(query.from || query.to
      ? {
          createdAt: {
            ...(query.from && { gte: new Date(query.from) }),
            ...(query.to && { lte: new Date(query.to) }),
          },
        }
      : {}),
    ...(warehouseFilter.length && {
      inventory: {
        is: {
          warehouse: {
            is: {
              AND: warehouseFilter,
              ...(accessFilter.length > 0 && { OR: accessFilter }),
            },
          },
        },
      },
    }),
  };
  const [movements, total] = await prisma.$transaction([
    prisma.stockMovement.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (query.page - 1) * query.limit,
      take: query.limit,
      select: {
        id: true,
        warehouseId: true,
        productId: true,
        type: true,
        quantityDelta: true,
        reason: true,
        reference: true,
        createdAt: true,
        actor: { select: { id: true, name: true, email: true } },
        inventory: {
          select: {
            product: { select: { name: true, sku: true } },
            warehouse: {
              select: { name: true, branch: { select: { id: true, name: true } } },
            },
          },
        },
      },
    }),
    prisma.stockMovement.count({ where }),
  ]);

  return {
    data: movements.map((movement) => ({
      ...movement,
      quantityDelta: movement.quantityDelta.toString(),
    })),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    },
  };
}

export async function createStockMovement(
  input: CreateStockMovementInput,
  actorId: string,
  idempotencyKey: string,
) {
  const delta = movementDelta(input);
  const where = { idempotencyKey };

  try {
    return await prisma.$transaction(async (transaction) => {
      const previous = await transaction.stockMovement.findUnique({
        where,
        select: {
          id: true,
          productId: true,
          warehouseId: true,
          type: true,
          quantityDelta: true,
          reason: true,
          reference: true,
          actorId: true,
        },
      });
      if (previous) {
        if (!sameRequest(previous, input, delta, actorId)) {
          throw new InventoryConflictError("Idempotency key was already used for a different operation.");
        }
        return { movement: previous, replayed: true };
      }

      const [warehouse, product] = await Promise.all([
        transaction.warehouse.findFirst({
          where: {
            id: input.warehouseId,
            isActive: true,
            branch: { isActive: true },
          },
          select: { id: true },
        }),
        transaction.product.findFirst({
          where: { id: input.productId, isActive: true },
          select: { id: true },
        }),
      ]);
      if (!warehouse) throw new InvalidInventoryReferenceError("Selected warehouse is unavailable.");
      if (!product) throw new InvalidInventoryReferenceError("Selected product is unavailable.");

      const inventory = await transaction.inventory.upsert({
        where: {
          warehouseId_productId: {
            warehouseId: input.warehouseId,
            productId: input.productId,
          },
        },
        create: {
          warehouseId: input.warehouseId,
          productId: input.productId,
          quantity: 0,
        },
        update: {},
        select: { warehouseId: true },
      });
      if (!inventory) throw new InventoryNotFoundError();

      if (input.type === "OPENING") {
        await transaction.$queryRaw`
          SELECT pg_advisory_xact_lock(hashtext(${`${input.warehouseId}:${input.productId}`})::bigint) IS NULL AS acquired
        `;
        if (
          (await transaction.stockMovement.count({
          where: {
            warehouseId: input.warehouseId,
            productId: input.productId,
            type: "OPENING",
          },
          })) > 0
        ) {
          throw new InventoryConflictError("Opening stock has already been recorded for this warehouse and product.");
        }
      }

      if (delta.isNegative()) {
        const result = await transaction.inventory.updateMany({
          where: {
            warehouseId: input.warehouseId,
            productId: input.productId,
            quantity: { gte: delta.abs() },
          },
          data: { quantity: { decrement: delta.abs() } },
        });
        if (!result.count) throw new InsufficientStockError();
      } else {
        await transaction.inventory.update({
          where: {
            warehouseId_productId: {
              warehouseId: input.warehouseId,
              productId: input.productId,
            },
          },
          data: { quantity: { increment: delta } },
        });
      }

      const movement = await transaction.stockMovement.create({
        data: {
          warehouseId: input.warehouseId,
          productId: input.productId,
          type: input.type,
          quantityDelta: delta,
          reason: input.reason,
          reference: input.reference || null,
          actorId,
          idempotencyKey,
        },
        select: {
          id: true,
          productId: true,
          warehouseId: true,
          type: true,
          quantityDelta: true,
          reason: true,
          reference: true,
          actorId: true,
          createdAt: true,
        },
      });
      await writeAuditLog(transaction, {
        actorId,
        action: "inventory.movement.create",
        entityType: "StockMovement",
        entityId: movement.id,
        details: {
          type: input.type,
          warehouseId: input.warehouseId,
          productId: input.productId,
          quantityDelta: delta.toString(),
          reference: input.reference || null,
        },
      });
      return { movement, replayed: false };
    });
  } catch (error) {
    if (error instanceof InventoryConflictError || error instanceof InsufficientStockError) {
      throw error;
    }
    if (isUniqueConstraintError(error)) {
      const existing = await prisma.stockMovement.findUnique({
        where,
        select: {
          id: true,
          productId: true,
          warehouseId: true,
          type: true,
          quantityDelta: true,
          reason: true,
          reference: true,
          actorId: true,
        },
      });
      if (existing && sameRequest(existing, input, delta, actorId)) {
        return { movement: existing, replayed: true };
      }
      if (!existing && input.type === "OPENING") {
        throw new InventoryConflictError(
          "Opening stock has already been recorded for this warehouse and product.",
        );
      }
      throw new InventoryConflictError("Idempotency key was already used for a different operation.");
    }
    throw error;
  }
}

export async function updateInventoryReorderLevel(
  warehouseId: string,
  productId: string,
  reorderLevel: string,
) {
  return prisma.$transaction(async (transaction) => {
    const [warehouse, product] = await Promise.all([
      transaction.warehouse.findFirst({
        where: { id: warehouseId, isActive: true, branch: { isActive: true } },
        select: { id: true },
      }),
      transaction.product.findFirst({
        where: { id: productId, isActive: true },
        select: { id: true },
      }),
    ]);
    if (!warehouse) throw new InvalidInventoryReferenceError("Selected warehouse is unavailable.");
    if (!product) throw new InvalidInventoryReferenceError("Selected product is unavailable.");

    const record = await transaction.inventory.upsert({
      where: { warehouseId_productId: { warehouseId, productId } },
      create: {
        warehouseId,
        productId,
        quantity: 0,
        reorderLevel: new Prisma.Decimal(reorderLevel),
      },
      update: { reorderLevel: new Prisma.Decimal(reorderLevel) },
      select: {
        warehouseId: true,
        productId: true,
        quantity: true,
        reorderLevel: true,
        updatedAt: true,
      },
    });
    return {
      ...record,
      quantity: record.quantity.toString(),
      reorderLevel: record.reorderLevel.toString(),
    };
  });
}
