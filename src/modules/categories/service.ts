
import "server-only";

import { Prisma } from "@/generated/prisma/client";
import { writeAuditLog } from "@/lib/audit/write";
import { prisma } from "@/lib/database/prisma";
import type {
  CreateCategoryInput,
  UpdateCategoryInput,
} from "./schemas";

const categorySelect = {
  id: true,
  name: true,
  description: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  _count: {
    select: {
      products: true,
    },
  },
} satisfies Prisma.CategorySelect;

export class CategoryConflictError extends Error {
  constructor(message = "A category with this name already exists.") {
    super(message);
    this.name = "CategoryConflictError";
  }
}

export class CategoryNotFoundError extends Error {
  constructor(message = "Category not found.") {
    super(message);
    this.name = "CategoryNotFoundError";
  }
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}

/**
 * Create a new category.
 */
export async function createCategory(input: CreateCategoryInput, actorId: string) {
  try {
    return await prisma.$transaction(async (transaction) => {
      const category = await transaction.category.create({
        data: {
          name: input.name,
          description: input.description ?? null,
          isActive: input.isActive ?? true,
        },
        select: categorySelect,
      });
      await writeAuditLog(transaction, {
        actorId,
        action: "category.create",
        entityType: "Category",
        entityId: category.id,
        details: { name: category.name },
      });
      return category;
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new CategoryConflictError();
    }

    throw error;
  }
}

/**
 * Retrieve categories with pagination and optional search.
 */
export async function getCategories(options?: {
  search?: string;
  page?: number;
  limit?: number;
  isActive?: boolean;
}) {
  const page = options?.page ?? 1;
  const limit = options?.limit ?? 20;

  const where: Prisma.CategoryWhereInput = {
    ...(options?.isActive !== undefined && {
      isActive: options.isActive,
    }),
    ...(options?.search && {
      OR: [
        {
          name: {
            contains: options.search,
            mode: "insensitive",
          },
        },
        {
          description: {
            contains: options.search,
            mode: "insensitive",
          },
        },
      ],
    }),
  };

  const [categories, total] = await prisma.$transaction([
    prisma.category.findMany({
      where,
      select: categorySelect,
      orderBy: {
        name: "asc",
      },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.category.count({ where }),
  ]);

  return {
    data: categories,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

/**
 * Retrieve one category by ID.
 */
export async function getCategoryById(id: string) {
  const category = await prisma.category.findUnique({
    where: { id },
    select: categorySelect,
  });

  if (!category) {
    throw new CategoryNotFoundError();
  }

  return category;
}

/**
 * Update an existing category.
 */
export async function updateCategory(
  id: string,
  input: UpdateCategoryInput,
  actorId: string,
) {
  try {
    return await prisma.$transaction(async (transaction) => {
      const category = await transaction.category.update({
        where: { id },
        data: {
          ...(input.name !== undefined && {
            name: input.name,
          }),
          ...(input.description !== undefined && {
            description: input.description,
          }),
          ...(input.isActive !== undefined && {
            isActive: input.isActive,
          }),
        },
        select: categorySelect,
      });
      await writeAuditLog(transaction, {
        actorId,
        action: "category.update",
        entityType: "Category",
        entityId: category.id,
        details: { fields: Object.keys(input) },
      });
      return category;
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new CategoryConflictError();
    }

    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      throw new CategoryNotFoundError();
    }

    throw error;
  }
}

/**
 * Activate or deactivate a category.
 */
export async function setCategoryStatus(
  id: string,
  isActive: boolean,
  actorId: string,
) {
  return updateCategory(id, { isActive }, actorId);
}
