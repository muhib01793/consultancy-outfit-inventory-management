
import "server-only";

import { Prisma } from "@/generated/prisma/client";
import { writeAuditLog } from "@/lib/audit/write";
import { prisma } from "@/lib/database/prisma";

import type {
  CreateBranchInput,
  UpdateBranchInput,
} from "./schemas";

const branchSelect = {
  id: true,
  code: true,
  name: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  _count: {
    select: {
      warehouses: true,
    },
  },
} satisfies Prisma.BranchSelect;

export class BranchConflictError extends Error {
  constructor(message = "A branch with this code already exists.") {
    super(message);
    this.name = "BranchConflictError";
  }
}

export class BranchNotFoundError extends Error {
  constructor(message = "Branch not found.") {
    super(message);
    this.name = "BranchNotFoundError";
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

export async function createBranch(input: CreateBranchInput, actorId: string) {
  try {
    return await prisma.$transaction(async (transaction) => {
      const branch = await transaction.branch.create({
        data: {
          code: input.code,
          name: input.name,
          isActive: input.isActive ?? true,
        },
        select: branchSelect,
      });
      await writeAuditLog(transaction, {
        actorId,
        action: "branch.create",
        entityType: "Branch",
        entityId: branch.id,
        details: { code: branch.code, name: branch.name },
      });
      return branch;
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new BranchConflictError();
    }

    throw error;
  }
}

export async function getBranches(options?: {
  search?: string;
  page?: number;
  limit?: number;
  isActive?: boolean;
  branchIds?: string[];
}) {
  const page = options?.page ?? 1;
  const limit = options?.limit ?? 20;

  const where: Prisma.BranchWhereInput = {
    ...(options?.branchIds && { id: { in: options.branchIds } }),
    ...(options?.isActive !== undefined && {
      isActive: options.isActive,
    }),
    ...(options?.search && {
      OR: [
        { code: { contains: options.search, mode: "insensitive" } },
        { name: { contains: options.search, mode: "insensitive" } },
      ],
    }),
  };

  const [branches, total] = await prisma.$transaction([
    prisma.branch.findMany({
      where,
      select: branchSelect,
      orderBy: { name: "asc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.branch.count({ where }),
  ]);

  return {
    data: branches,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

export async function getBranchById(id: string) {
  const branch = await prisma.branch.findUnique({
    where: { id },
    select: branchSelect,
  });

  if (!branch) {
    throw new BranchNotFoundError();
  }

  return branch;
}

export async function updateBranch(
  id: string,
  input: UpdateBranchInput,
  actorId: string,
) {
  try {
    return await prisma.$transaction(async (transaction) => {
      const branch = await transaction.branch.update({
        where: { id },
        data: {
          ...(input.code !== undefined && { code: input.code }),
          ...(input.name !== undefined && { name: input.name }),
          ...(input.isActive !== undefined && {
            isActive: input.isActive,
          }),
        },
        select: branchSelect,
      });
      await writeAuditLog(transaction, {
        actorId,
        action: "branch.update",
        entityType: "Branch",
        entityId: branch.id,
        details: { fields: Object.keys(input) },
      });
      return branch;
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new BranchConflictError();
    }

    if (isRecordNotFoundError(error)) {
      throw new BranchNotFoundError();
    }

    throw error;
  }
}

export async function setBranchStatus(id: string, isActive: boolean, actorId: string) {
  return updateBranch(id, { isActive }, actorId);
}
