import "server-only";
import { StockMovementType } from "@/generated/prisma/enums";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/database/prisma";

const movementTypeLabels: Record<StockMovementType, string> = {
  OPENING: "Opening stock",
  RECEIPT: "Receipt",
  ISSUE: "Issue",
  ADJUSTMENT: "Adjustment",
  TRANSFER_OUT: "Transfer out",
  TRANSFER_IN: "Transfer in",
  RETURN: "Return",
  DAMAGE: "Damaged stock",
};

export async function getDashboardData(searchTerm: string) {
  const matchingTypes = Object.values(StockMovementType).filter((type) =>
    type.toLowerCase().includes(searchTerm.toLowerCase()),
  );

  const movementWhere: Prisma.StockMovementWhereInput | undefined = searchTerm
    ? {
        OR: [
          { type: { in: matchingTypes } },
          { reason: { contains: searchTerm, mode: "insensitive" } },
          { reference: { contains: searchTerm, mode: "insensitive" } },
          {
            inventory: {
              is: {
                product: {
                  is: {
                    OR: [
                      {
                        name: {
                          contains: searchTerm,
                          mode: "insensitive",
                        },
                      },
                      {
                        sku: {
                          contains: searchTerm,
                          mode: "insensitive",
                        },
                      },
                    ],
                  },
                },
              },
            },
          },
          {
            inventory: {
              is: {
                warehouse: {
                  is: {
                    name: {
                      contains: searchTerm,
                      mode: "insensitive",
                    },
                  },
                },
              },
            },
          },
          {
            inventory: {
              is: {
                warehouse: {
                  is: {
                    branch: {
                      is: {
                        name: {
                          contains: searchTerm,
                          mode: "insensitive",
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        ],
      }
    : undefined;

  const [
    productCount,
    branchCount,
    warehouseCount,
    inventoryRecordCount,
    inventoryTotal,
    branches,
    warehouses,
    inventoryByWarehouse,
    movementGroups,
    movements,
  ] = await Promise.all([
    prisma.product.count(),
    prisma.branch.count(),
    prisma.warehouse.count(),
    prisma.inventory.count(),
    prisma.inventory.aggregate({ _sum: { quantity: true } }),
    prisma.branch.findMany({
      orderBy: { name: "asc" },
      take: 5,
      select: {
        id: true,
        code: true,
        name: true,
        isActive: true,
        _count: { select: { warehouses: true } },
      },
    }),
    prisma.warehouse.findMany({
      orderBy: { name: "asc" },
      take: 5,
      select: {
        id: true,
        name: true,
        isActive: true,
        branch: { select: { name: true } },
        _count: { select: { inventory: true } },
      },
    }),
    prisma.inventory.groupBy({
      by: ["warehouseId"],
      _sum: { quantity: true },
    }),
    prisma.stockMovement.groupBy({
      by: ["type"],
      _count: { _all: true },
    }),
    prisma.stockMovement.findMany({
      where: movementWhere,
      orderBy: { createdAt: "desc" },
      take: 8,
      select: {
        id: true,
        type: true,
        quantityDelta: true,
        reason: true,
        reference: true,
        createdAt: true,
        inventory: {
          select: {
            product: { select: { name: true, sku: true } },
            warehouse: {
              select: {
                name: true,
                branch: { select: { name: true } },
              },
            },
          },
        },
      },
    }),
  ]);

  const quantityByWarehouse = new Map(
    inventoryByWarehouse.map(({ warehouseId, _sum }) => [
      warehouseId,
      _sum.quantity?.toString() ?? "0",
    ]),
  );

  const movementSummary = movementGroups
    .map(({ type, _count }) => ({
      type,
      label: movementTypeLabels[type],
      count: _count._all,
    }))
    .sort((left, right) => right.count - left.count);

  return {
    productCount,
    branchCount,
    warehouseCount,
    inventoryRecordCount,
    totalStockQuantity: inventoryTotal._sum.quantity?.toString() ?? "0",
    movementCount: movementSummary.reduce(
      (total, movement) => total + movement.count,
      0,
    ),
    branches: branches.map((branch) => ({
      id: branch.id,
      code: branch.code,
      name: branch.name,
      isActive: branch.isActive,
      warehouseCount: branch._count.warehouses,
    })),
    warehouses: warehouses.map((warehouse) => ({
      id: warehouse.id,
      name: warehouse.name,
      branchName: warehouse.branch.name,
      isActive: warehouse.isActive,
      productCount: warehouse._count.inventory,
      quantity: quantityByWarehouse.get(warehouse.id) ?? "0",
    })),
    movementSummary,
    movements: movements.map((movement) => ({
      id: movement.id,
      type: movement.type,
      label: movementTypeLabels[movement.type],
      quantityDelta: movement.quantityDelta.toString(),
      reason: movement.reason,
      reference: movement.reference,
      createdAt: movement.createdAt,
      productName: movement.inventory.product.name,
      sku: movement.inventory.product.sku,
      warehouseName: movement.inventory.warehouse.name,
      branchName: movement.inventory.warehouse.branch.name,
    })),
  };
}
