
import "server-only";

import { Prisma } from "@/generated/prisma/client";
import { writeAuditLog } from "@/lib/audit/write";
import { prisma } from "@/lib/database/prisma";
import { buildWarehouseWhere } from "./query";

import type {
  CreateWarehouseInput,
  UpdateWarehouseInput,
} from "./schemas";

const warehouseSelect = {
  id: true,
  branchId: true,
  name: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  branch: {
    select: {
      id: true,
      code: true,
      name: true,
    },
  },
  _count: {
    select: {
      inventory: true,
    },
  },
} satisfies Prisma.WarehouseSelect;

export class WarehouseConflictError extends Error {
  constructor(message = "A warehouse with this name already exists in this branch.") {
    super(message);
    this.name = "WarehouseConflictError";
  }
}

export class WarehouseNotFoundError extends Error {
  constructor(message = "Warehouse not found.") {
    super(message);
    this.name = "WarehouseNotFoundError";
  }
}

export class InvalidWarehouseBranchError extends Error {
  constructor(message = "Selected branch does not exist or is inactive.") {
    super(message);
    this.name = "InvalidWarehouseBranchError";
  }
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}

function isRecordNotFoundError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2025"
  );
}

async function validateBranch(branchId: string | undefined) {
  if (branchId === undefined) {
    return;
  }

  const branch = await prisma.branch.findFirst({
    where: {
      id: branchId,
      isActive: true,
    },
    select: {
      id: true,
    },
  });

  if (!branch) {
    throw new InvalidWarehouseBranchError();
  }
}

export async function createWarehouse(input: CreateWarehouseInput, actorId: string) {
  try {
    await validateBranch(input.branchId);

    return await prisma.$transaction(async (transaction) => {
      const warehouse = await transaction.warehouse.create({
        data: {
          branchId: input.branchId,
          name: input.name,
          isActive: input.isActive ?? true,
        },
        select: warehouseSelect,
      });
      await writeAuditLog(transaction, {
        actorId,
        action: "warehouse.create",
        entityType: "Warehouse",
        entityId: warehouse.id,
        details: { name: warehouse.name, branchId: warehouse.branchId },
      });
      return warehouse;
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new WarehouseConflictError();
    }

    throw error;
  }
}

export async function getWarehouses(options?: {
  search?: string;
  page?: number;
  limit?: number;
  branchId?: string;
  isActive?: boolean;
  branchIds?: string[];
  warehouseIds?: string[];
}) {
  const page = options?.page ?? 1;
  const limit = options?.limit ?? 20;
  const where = buildWarehouseWhere(options);

  const [warehouses, total] = await prisma.$transaction([
    prisma.warehouse.findMany({
      where,
      select: warehouseSelect,
      orderBy: { name: "asc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.warehouse.count({ where }),
  ]);

  return {
    data: warehouses,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

export async function getWarehouseById(id: string) {
  const warehouse = await prisma.warehouse.findUnique({
    where: { id },
    select: warehouseSelect,
  });

  if (!warehouse) {
    throw new WarehouseNotFoundError();
  }

  return warehouse;
}

export async function updateWarehouse(
  id: string,
  input: UpdateWarehouseInput,
  actorId: string,
) {
  try {
    await validateBranch(input.branchId);

    return await prisma.$transaction(async (transaction) => {
      const warehouse = await transaction.warehouse.update({
        where: { id },
        data: {
          ...(input.branchId !== undefined && {
            branchId: input.branchId,
          }),
          ...(input.name !== undefined && {
            name: input.name,
          }),
          ...(input.isActive !== undefined && {
            isActive: input.isActive,
          }),
        },
        select: warehouseSelect,
      });
      await writeAuditLog(transaction, {
        actorId,
        action: "warehouse.update",
        entityType: "Warehouse",
        entityId: warehouse.id,
        details: { fields: Object.keys(input) },
      });
      return warehouse;
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new WarehouseConflictError();
    }

    if (isRecordNotFoundError(error)) {
      throw new WarehouseNotFoundError();
    }

    throw error;
  }
}

export async function setWarehouseStatus(
  id: string,
  isActive: boolean,
  actorId: string,
) {
  return updateWarehouse(id, { isActive }, actorId);
}
