import type { Prisma } from "@/generated/prisma/client";
import type { ListMovementQuery } from "./schemas";

type MovementWarehouseScope = {
  branchIds?: string[];
  warehouseIds?: string[];
};

export function buildMovementWarehouseWhere(
  query: Pick<ListMovementQuery, "branchId" | "warehouseId">,
  scope?: MovementWarehouseScope,
): Prisma.WarehouseWhereInput | undefined {
  const conditions: Prisma.WarehouseWhereInput[] = [];

  if (query.branchId) conditions.push({ branchId: query.branchId });
  if (query.warehouseId) conditions.push({ id: query.warehouseId });

  if (scope?.branchIds !== undefined || scope?.warehouseIds !== undefined) {
    const accessible: Prisma.WarehouseWhereInput[] = [];
    if (scope.branchIds !== undefined) {
      accessible.push({ branchId: { in: scope.branchIds } });
    }
    if (scope.warehouseIds !== undefined) {
      accessible.push({ id: { in: scope.warehouseIds } });
    }
    conditions.push({ OR: accessible });
  }

  return conditions.length ? { AND: conditions } : undefined;
}
