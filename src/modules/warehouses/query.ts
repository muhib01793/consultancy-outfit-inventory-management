import type { Prisma } from "@/generated/prisma/client";

export type WarehouseListFilters = {
  search?: string;
  branchId?: string;
  isActive?: boolean;
  branchIds?: string[];
  warehouseIds?: string[];
};

export function buildWarehouseWhere(
  filters: WarehouseListFilters = {},
): Prisma.WarehouseWhereInput {
  const conditions: Prisma.WarehouseWhereInput[] = [];

  if (filters.branchId) conditions.push({ branchId: filters.branchId });

  if (filters.branchIds !== undefined || filters.warehouseIds !== undefined) {
    const accessible: Prisma.WarehouseWhereInput[] = [];
    if (filters.branchIds !== undefined) {
      accessible.push({ branchId: { in: filters.branchIds } });
    }
    if (filters.warehouseIds !== undefined) {
      accessible.push({ id: { in: filters.warehouseIds } });
    }
    conditions.push({ OR: accessible });
  }

  if (filters.isActive !== undefined) {
    conditions.push({ isActive: filters.isActive });
  }

  if (filters.search) {
    conditions.push({
      OR: [
        { name: { contains: filters.search, mode: "insensitive" } },
        { branch: { name: { contains: filters.search, mode: "insensitive" } } },
        { branch: { code: { contains: filters.search, mode: "insensitive" } } },
      ],
    });
  }

  return conditions.length ? { AND: conditions } : {};
}
