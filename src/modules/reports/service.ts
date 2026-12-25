import "server-only";

import { Prisma } from "@/generated/prisma/client";
import { StockMovementType } from "@/generated/prisma/enums";
import { prisma } from "@/lib/database/prisma";
import type { InventoryReportQuery } from "./schemas";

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
  query: InventoryReportQuery,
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
  query: InventoryReportQuery,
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

function dateFilter(query: InventoryReportQuery): Prisma.DateTimeFilter | undefined {
  if (!query.from && !query.to) return undefined;
  return {
    ...(query.from && { gte: new Date(query.from) }),
    ...(query.to && { lte: new Date(query.to) }),
  };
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
