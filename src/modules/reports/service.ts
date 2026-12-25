import "server-only";

import { Prisma } from "@/generated/prisma/client";
import { StockMovementType } from "@/generated/prisma/enums";
import { prisma } from "@/lib/database/prisma";
import type {
  DamageReportQuery,
  InventoryReportQuery,
  PurchaseReportQuery,
} from "./schemas";

const movementLabels: Record<StockMovementType, string> = {
  OPENING: "Opening stock",
  RECEIPT: "Receipt",
  ISSUE: "Issue",
  ADJUSTMENT: "Adjustment",
  TRANSFER_OUT: "Transfer out",
  TRANSFER_IN: "Transfer in",
  RETURN: "Return",
  DAMAGE: "Damaged stock",
};

type ReportScope = { branchIds?: string[]; warehouseIds?: string[] };

function warehouseFilter(
  query: { branchId?: string; warehouseId?: string },
  scope?: ReportScope,
): Prisma.WarehouseWhereInput {
  const and: Prisma.WarehouseWhereInput[] = [];
  if (query.branchId) and.push({ branchId: query.branchId });
  if (query.warehouseId) and.push({ id: query.warehouseId });
  if (scope?.branchIds || scope?.warehouseIds) {
    const or: Prisma.WarehouseWhereInput[] = [];
    if (scope.branchIds) or.push({ branchId: { in: scope.branchIds } });
    if (scope.warehouseIds) or.push({ id: { in: scope.warehouseIds } });
    and.push({ OR: or });
  }
  return and.length ? { AND: and } : {};
}

function warehouseSqlFilter(
  query: { branchId?: string; warehouseId?: string },
  scope?: ReportScope,
) {
  const conditions: Prisma.Sql[] = [];
  if (query.branchId) conditions.push(Prisma.sql`w."branchId" = ${query.branchId}::uuid`);
  if (query.warehouseId) conditions.push(Prisma.sql`w."id" = ${query.warehouseId}::uuid`);
  if (scope?.branchIds || scope?.warehouseIds) {
    const accessible: Prisma.Sql[] = [];
    if (scope.branchIds) {
      accessible.push(
        scope.branchIds.length
          ? Prisma.sql`w."branchId" IN (${Prisma.join(scope.branchIds.map((id) => Prisma.sql`${id}::uuid`))})`
          : Prisma.sql`FALSE`,
      );
    }
    if (scope.warehouseIds) {
      accessible.push(
        scope.warehouseIds.length
          ? Prisma.sql`w."id" IN (${Prisma.join(scope.warehouseIds.map((id) => Prisma.sql`${id}::uuid`))})`
          : Prisma.sql`FALSE`,
      );
    }
    conditions.push(Prisma.sql`(${Prisma.join(accessible, " OR ")})`);
  }
  return Prisma.sql`WHERE ${Prisma.join(
    conditions.length ? conditions : [Prisma.sql`TRUE`],
    " AND ",
  )}`;
}

function dateFilter(query: { from?: string; to?: string }): Prisma.DateTimeFilter | undefined {
  if (!query.from && !query.to) return undefined;
  return {
    ...(query.from && { gte: new Date(query.from) }),
    ...(query.to && { lte: new Date(query.to) }),
  };
}

function purchaseWhere(
  query: PurchaseReportQuery,
  scope?: ReportScope,
): Prisma.PurchaseOrderWhereInput {
  const warehouseConditions: Prisma.WarehouseWhereInput[] = [
    warehouseFilter(query, scope),
  ];
  if (query.warehouseSearch) {
    warehouseConditions.push({
      name: { contains: query.warehouseSearch, mode: "insensitive" },
    });
  }
  if (query.branchSearch) {
    warehouseConditions.push({
      branch: { is: { name: { contains: query.branchSearch, mode: "insensitive" } } },
    });
  }
  return {
    ...(query.status && { status: query.status }),
    ...(query.supplierId && { supplierId: query.supplierId }),
    ...(query.supplierSearch && {
      supplier: { is: { name: { contains: query.supplierSearch, mode: "insensitive" } } },
    }),
    ...(dateFilter(query) && { createdAt: dateFilter(query) }),
    warehouse: { is: { AND: warehouseConditions } },
  };
}

function purchaseSqlWhere(query: PurchaseReportQuery, scope?: ReportScope) {
  const conditions: Prisma.Sql[] = [];
  if (query.status) {
    conditions.push(Prisma.sql`po."status" = ${query.status}::"PurchaseOrderStatus"`);
  }
  if (query.supplierId) {
    conditions.push(Prisma.sql`po."supplierId" = ${query.supplierId}::uuid`);
  }
  if (query.supplierSearch) {
    conditions.push(Prisma.sql`s."name" ILIKE ${`%${query.supplierSearch}%`}`);
  }
  if (query.from) conditions.push(Prisma.sql`po."createdAt" >= ${new Date(query.from)}`);
  if (query.to) conditions.push(Prisma.sql`po."createdAt" <= ${new Date(query.to)}`);
  if (query.branchId) conditions.push(Prisma.sql`w."branchId" = ${query.branchId}::uuid`);
  if (query.warehouseId) conditions.push(Prisma.sql`w."id" = ${query.warehouseId}::uuid`);
  if (query.warehouseSearch) {
    conditions.push(Prisma.sql`w."name" ILIKE ${`%${query.warehouseSearch}%`}`);
  }
  if (query.branchSearch) {
    conditions.push(Prisma.sql`b."name" ILIKE ${`%${query.branchSearch}%`}`);
  }
  if (scope?.branchIds || scope?.warehouseIds) {
    const accessible: Prisma.Sql[] = [];
    if (scope.branchIds) {
      accessible.push(
        scope.branchIds.length
          ? Prisma.sql`w."branchId" IN (${Prisma.join(scope.branchIds.map((id) => Prisma.sql`${id}::uuid`))})`
          : Prisma.sql`FALSE`,
      );
    }
    if (scope.warehouseIds) {
      accessible.push(
        scope.warehouseIds.length
          ? Prisma.sql`w."id" IN (${Prisma.join(scope.warehouseIds.map((id) => Prisma.sql`${id}::uuid`))})`
          : Prisma.sql`FALSE`,
      );
    }
    conditions.push(Prisma.sql`(${Prisma.join(accessible, " OR ")})`);
  }
  return Prisma.sql`WHERE ${Prisma.join(
    conditions.length ? conditions : [Prisma.sql`TRUE`],
    " AND ",
  )}`;
}

const purchaseOrderReportSelect = {
  id: true,
  reference: true,
  status: true,
  createdAt: true,
  orderedAt: true,
  receivedAt: true,
  supplier: { select: { id: true, name: true } },
  warehouse: {
    select: {
      id: true,
      name: true,
      branch: { select: { id: true, name: true } },
    },
  },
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

function serializePurchaseOrder<
  T extends {
    items: Array<{
      productId: string;
      orderedQuantity: Prisma.Decimal;
      receivedQuantity: Prisma.Decimal;
      unitCost: Prisma.Decimal;
    }>;
  },
>(order: T) {
  const orderedValue = order.items.reduce(
    (total, item) => total.plus(item.orderedQuantity.mul(item.unitCost)),
    new Prisma.Decimal(0),
  );
  const receivedValue = order.items.reduce(
    (total, item) => total.plus(item.receivedQuantity.mul(item.unitCost)),
    new Prisma.Decimal(0),
  );
  return {
    ...order,
    orderedQuantity: order.items.reduce(
      (total, item) => total.plus(item.orderedQuantity),
      new Prisma.Decimal(0),
    ).toString(),
    receivedQuantity: order.items.reduce(
      (total, item) => total.plus(item.receivedQuantity),
      new Prisma.Decimal(0),
    ).toString(),
    orderedValue: orderedValue.toString(),
    receivedValue: receivedValue.toString(),
    items: order.items.map((item) => ({
      ...item,
      orderedQuantity: item.orderedQuantity.toString(),
      receivedQuantity: item.receivedQuantity.toString(),
      unitCost: item.unitCost.toString(),
    })),
  };
}

export async function getPurchaseReport(
  query: PurchaseReportQuery,
  scope?: ReportScope,
) {
  const where = purchaseWhere(query, scope);
  const [
    orders,
    total,
    statusGroups,
    aggregates,
  ] = await Promise.all([
    prisma.purchaseOrder.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (query.page - 1) * query.limit,
      take: query.limit,
      select: purchaseOrderReportSelect,
    }),
    prisma.purchaseOrder.count({ where }),
    prisma.purchaseOrder.groupBy({
      by: ["status"],
      where,
      _count: { _all: true },
    }),
    prisma.$queryRaw<Array<{
      orderedQuantity: Prisma.Decimal;
      receivedQuantity: Prisma.Decimal;
      orderedValue: Prisma.Decimal;
      receivedValue: Prisma.Decimal;
    }>>(Prisma.sql`
      SELECT
        COALESCE(SUM(i."orderedQuantity"), 0)::numeric AS "orderedQuantity",
        COALESCE(SUM(i."receivedQuantity"), 0)::numeric AS "receivedQuantity",
        COALESCE(SUM(i."orderedQuantity" * i."unitCost"), 0)::numeric AS "orderedValue",
        COALESCE(SUM(i."receivedQuantity" * i."unitCost"), 0)::numeric AS "receivedValue"
      FROM "PurchaseOrder" po
      JOIN "Warehouse" w ON w."id" = po."warehouseId"
      JOIN "Branch" b ON b."id" = w."branchId"
      JOIN "Supplier" s ON s."id" = po."supplierId"
      LEFT JOIN "PurchaseOrderItem" i ON i."purchaseOrderId" = po."id"
      ${purchaseSqlWhere(query, scope)}
    `),
  ]);
  const totals = aggregates[0];
  const statuses = ["DRAFT", "ORDERED", "PARTIALLY_RECEIVED", "RECEIVED", "CANCELLED"] as const;

  return {
    generatedAt: new Date().toISOString(),
    filters: {
      branchId: query.branchId ?? null,
      warehouseId: query.warehouseId ?? null,
      supplierId: query.supplierId ?? null,
      supplierSearch: query.supplierSearch ?? null,
      status: query.status ?? null,
      warehouseSearch: query.warehouseSearch ?? null,
      branchSearch: query.branchSearch ?? null,
      from: query.from ?? null,
      to: query.to ?? null,
    },
    summary: {
      totalOrders: total,
      orderedQuantity: totals?.orderedQuantity.toString() ?? "0",
      receivedQuantity: totals?.receivedQuantity.toString() ?? "0",
      orderedValue: totals?.orderedValue.toString() ?? "0",
      receivedValue: totals?.receivedValue.toString() ?? "0",
      statusCounts: statuses.map((status) => ({
        status,
        count: statusGroups.find((group) => group.status === status)?._count._all ?? 0,
      })),
    },
    data: orders.map(serializePurchaseOrder),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    },
  };
}

export async function* iteratePurchaseReportRows(
  query: PurchaseReportQuery,
  scope?: ReportScope,
) {
  const where = purchaseWhere(query, scope);
  let cursor: { id: string; createdAt: Date } | undefined;

  while (true) {
    const batchWhere: Prisma.PurchaseOrderWhereInput = cursor
      ? {
          AND: [
            where,
            {
              OR: [
                { createdAt: { lt: cursor.createdAt } },
                { createdAt: cursor.createdAt, id: { lt: cursor.id } },
              ],
            },
          ],
        }
      : where;
    const orders = await prisma.purchaseOrder.findMany({
      where: batchWhere,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 200,
      select: purchaseOrderReportSelect,
    });
    if (orders.length === 0) return;

    for (const order of orders) yield serializePurchaseOrder(order);
    const last = orders[orders.length - 1];
    cursor = { id: last.id, createdAt: last.createdAt };
    if (orders.length < 200) return;
  }
}

function damageWhere(
  query: DamageReportQuery,
  scope?: ReportScope,
): Prisma.StockMovementWhereInput {
  const warehouseConditions: Prisma.WarehouseWhereInput[] = [
    warehouseFilter(query, scope),
  ];
  if (query.warehouseSearch) {
    warehouseConditions.push({
      name: { contains: query.warehouseSearch, mode: "insensitive" },
    });
  }
  if (query.branchSearch) {
    warehouseConditions.push({
      branch: { is: { name: { contains: query.branchSearch, mode: "insensitive" } } },
    });
  }
  const inventoryConditions: Prisma.InventoryWhereInput[] = [
    { warehouse: { is: { AND: warehouseConditions } } },
  ];
  if (query.productSearch) {
    inventoryConditions.push({
      product: {
        is: {
          OR: [
            { name: { contains: query.productSearch, mode: "insensitive" } },
            { sku: { contains: query.productSearch, mode: "insensitive" } },
          ],
        },
      },
    });
  }
  return {
    type: "DAMAGE",
    ...(query.productId && { productId: query.productId }),
    ...(dateFilter(query) && { createdAt: dateFilter(query) }),
    inventory: { is: { AND: inventoryConditions } },
  };
}

const damageMovementSelect = {
  id: true,
  productId: true,
  warehouseId: true,
  quantityDelta: true,
  reason: true,
  reference: true,
  createdAt: true,
  actor: { select: { id: true, name: true } },
  inventory: {
    select: {
      product: { select: { sku: true, name: true, unit: true } },
      warehouse: { select: { name: true, branch: { select: { name: true } } } },
    },
  },
} satisfies Prisma.StockMovementSelect;

function serializeDamageMovement(
  movement: Prisma.StockMovementGetPayload<{ select: typeof damageMovementSelect }>,
) {
  return {
    id: movement.id,
    productId: movement.productId,
    warehouseId: movement.warehouseId,
    damagedQuantity: movement.quantityDelta.abs().toString(),
    reason: movement.reason,
    reference: movement.reference,
    createdAt: movement.createdAt,
    actor: movement.actor,
    sku: movement.inventory.product.sku,
    productName: movement.inventory.product.name,
    unit: movement.inventory.product.unit,
    warehouseName: movement.inventory.warehouse.name,
    branchName: movement.inventory.warehouse.branch.name,
  };
}

export async function getDamageReport(
  query: DamageReportQuery,
  scope?: ReportScope,
) {
  const where = damageWhere(query, scope);
  const [aggregate, reasons, data, total] = await Promise.all([
    prisma.stockMovement.aggregate({
      where,
      _count: { _all: true },
      _sum: { quantityDelta: true },
    }),
    prisma.stockMovement.groupBy({
      by: ["reason"],
      where,
      _count: { _all: true },
      _sum: { quantityDelta: true },
    }),
    prisma.stockMovement.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (query.page - 1) * query.limit,
      take: query.limit,
      select: damageMovementSelect,
    }),
    prisma.stockMovement.count({ where }),
  ]);

  return {
    generatedAt: new Date().toISOString(),
    filters: {
      branchId: query.branchId ?? null,
      warehouseId: query.warehouseId ?? null,
      productId: query.productId ?? null,
      productSearch: query.productSearch ?? null,
      warehouseSearch: query.warehouseSearch ?? null,
      branchSearch: query.branchSearch ?? null,
      from: query.from ?? null,
      to: query.to ?? null,
    },
    summary: {
      damageCount: aggregate._count._all,
      damagedQuantity: aggregate._sum.quantityDelta?.abs().toString() ?? "0",
      statusTracking: null,
      reasonCounts: reasons.map((reason) => ({
        reason: reason.reason ?? "(no reason recorded)",
        count: reason._count._all,
        damagedQuantity: reason._sum.quantityDelta?.abs().toString() ?? "0",
      })),
    },
    data: data.map(serializeDamageMovement),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    },
  };
}

export async function* iterateDamageReportRows(
  query: DamageReportQuery,
  scope?: ReportScope,
) {
  const where = damageWhere(query, scope);
  let cursor: { id: string; createdAt: Date } | undefined;

  while (true) {
    const batchWhere: Prisma.StockMovementWhereInput = cursor
      ? {
          AND: [
            where,
            {
              OR: [
                { createdAt: { lt: cursor.createdAt } },
                { createdAt: cursor.createdAt, id: { lt: cursor.id } },
              ],
            },
          ],
        }
      : where;
    const movements = await prisma.stockMovement.findMany({
      where: batchWhere,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 200,
      select: damageMovementSelect,
    });
    if (movements.length === 0) return;

    for (const movement of movements) yield serializeDamageMovement(movement);
    const last = movements[movements.length - 1];
    cursor = { id: last.id, createdAt: last.createdAt };
    if (movements.length < 200) return;
  }
}

export async function* iterateInventoryReportRows(
  query: InventoryReportQuery,
  scope?: ReportScope,
) {
  const where: Prisma.InventoryWhereInput = {
    warehouse: { is: warehouseFilter(query, scope) },
  };
  let cursor: { warehouseId: string; productId: string } | undefined;

  while (true) {
    const batchWhere: Prisma.InventoryWhereInput = cursor
      ? {
          AND: [
            where,
            {
              OR: [
                { warehouseId: { gt: cursor.warehouseId } },
                { warehouseId: cursor.warehouseId, productId: { gt: cursor.productId } },
              ],
            },
          ],
        }
      : where;
    const rows = await prisma.inventory.findMany({
      where: batchWhere,
      orderBy: [{ warehouseId: "asc" }, { productId: "asc" }],
      take: 500,
      select: {
        warehouseId: true,
        productId: true,
        quantity: true,
        reorderLevel: true,
        product: { select: { sku: true, name: true, unit: true } },
        warehouse: {
          select: { name: true, branch: { select: { name: true } } },
        },
      },
    });
    if (rows.length === 0) return;

    for (const row of rows) {
      yield {
        sku: row.product.sku,
        productName: row.product.name,
        unit: row.product.unit,
        quantity: row.quantity.toString(),
        reorderLevel: row.reorderLevel.toString(),
        warehouseName: row.warehouse.name,
        branchName: row.warehouse.branch.name,
        status: row.quantity.isZero()
          ? "out_of_stock"
          : row.reorderLevel.isPositive() && row.quantity.lte(row.reorderLevel)
            ? "low_stock"
            : "available",
      };
    }

    const last = rows[rows.length - 1];
    cursor = { warehouseId: last.warehouseId, productId: last.productId };
    if (rows.length < 500) return;
  }
}

export async function getInventoryReport(
  query: InventoryReportQuery,
  scope?: ReportScope,
) {
  const warehouse = warehouseFilter(query, scope);
  const movementWhere: Prisma.StockMovementWhereInput = {
    inventory: { is: { warehouse: { is: warehouse } } },
    ...(dateFilter(query) && { createdAt: dateFilter(query) }),
  };
  const inventoryWhere: Prisma.InventoryWhereInput = {
    warehouse: { is: warehouse },
  };
  const [
    stockTotals,
    inventoryRecordCount,
    distinctProductCountRows,
    inventoryByWarehouse,
    stockMovements,
    recentMovements,
    inventoryRows,
    inventoryTotal,
  ] = await Promise.all([
    prisma.inventory.aggregate({ where: inventoryWhere, _sum: { quantity: true } }),
    prisma.inventory.count({ where: inventoryWhere }),
    prisma.$queryRaw<Array<{ count: bigint }>>(Prisma.sql`
      SELECT COUNT(DISTINCT i."productId") AS count
      FROM "Inventory" i
      JOIN "Warehouse" w ON w."id" = i."warehouseId"
      ${warehouseSqlFilter(query, scope)}
    `),
    prisma.inventory.groupBy({
      by: ["warehouseId"],
      where: inventoryWhere,
      _sum: { quantity: true },
      _count: { _all: true },
    }),
    prisma.stockMovement.groupBy({
      by: ["type"],
      where: movementWhere,
      _sum: { quantityDelta: true },
      _count: { _all: true },
    }),
    prisma.stockMovement.findMany({
      where: movementWhere,
      orderBy: { createdAt: "desc" },
      take: 10,
      select: {
        id: true,
        type: true,
        quantityDelta: true,
        reference: true,
        createdAt: true,
        inventory: {
          select: {
            product: { select: { sku: true, name: true, unit: true } },
            warehouse: {
              select: { id: true, name: true, branch: { select: { name: true } } },
            },
          },
        },
      },
    }),
    prisma.inventory.findMany({
      where: inventoryWhere,
      orderBy: [{ warehouse: { name: "asc" } }, { product: { name: "asc" } }],
      skip: (query.page - 1) * query.limit,
      take: query.limit,
      select: {
        quantity: true,
        reorderLevel: true,
        product: { select: { sku: true, name: true, unit: true } },
        warehouse: {
          select: { id: true, name: true, branch: { select: { name: true } } },
        },
      },
    }),
    prisma.inventory.count({ where: inventoryWhere }),
  ]);
  const warehouseIds = inventoryByWarehouse.map((row) => row.warehouseId);
  const warehouses = warehouseIds.length
    ? await prisma.warehouse.findMany({
        where: { id: { in: warehouseIds } },
        select: { id: true, name: true, branch: { select: { name: true } } },
      })
    : [];
  const warehouseById = new Map(warehouses.map((item) => [item.id, item]));

  return {
    generatedAt: new Date().toISOString(),
    filters: {
      branchId: query.branchId ?? null,
      warehouseId: query.warehouseId ?? null,
      from: query.from ?? null,
      to: query.to ?? null,
    },
    summary: {
      totalStockQuantity: stockTotals._sum.quantity?.toString() ?? "0",
      inventoryRecordCount,
      distinctProductCount: Number(distinctProductCountRows[0]?.count ?? BigInt(0)),
      movementCount: stockMovements.reduce((sum, item) => sum + item._count._all, 0),
    },
    byWarehouse: inventoryByWarehouse.map((item) => ({
      warehouseId: item.warehouseId,
      warehouseName: warehouseById.get(item.warehouseId)?.name ?? "Unknown warehouse",
      branchName: warehouseById.get(item.warehouseId)?.branch.name ?? "Unknown branch",
      productCount: item._count._all,
      stockQuantity: item._sum.quantity?.toString() ?? "0",
    })),
    movementSummary: stockMovements
      .map((item) => ({
        type: item.type,
        label: movementLabels[item.type],
        count: item._count._all,
        netQuantityDelta: item._sum.quantityDelta?.toString() ?? "0",
      }))
      .sort((left, right) => right.count - left.count),
    recentMovements: recentMovements.map((item) => ({
      id: item.id,
      type: item.type,
      label: movementLabels[item.type],
      quantityDelta: item.quantityDelta.toString(),
      reference: item.reference,
      createdAt: item.createdAt,
      sku: item.inventory.product.sku,
      productName: item.inventory.product.name,
      unit: item.inventory.product.unit,
      warehouseId: item.inventory.warehouse.id,
      warehouseName: item.inventory.warehouse.name,
      branchName: item.inventory.warehouse.branch.name,
    })),
    inventory: {
      data: inventoryRows.map((item) => ({
        sku: item.product.sku,
        productName: item.product.name,
        unit: item.product.unit,
        quantity: item.quantity.toString(),
        reorderLevel: item.reorderLevel.toString(),
        warehouseName: item.warehouse.name,
        branchName: item.warehouse.branch.name,
        status: item.quantity.isZero()
          ? "out_of_stock"
          : item.reorderLevel.isPositive() && item.quantity.lte(item.reorderLevel)
            ? "low_stock"
            : "available",
      })),
      pagination: {
        page: query.page,
        limit: query.limit,
        total: inventoryTotal,
        totalPages: Math.ceil(inventoryTotal / query.limit),
      },
    },
  };
}
