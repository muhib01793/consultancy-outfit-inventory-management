
import "server-only";

import { Prisma } from "@/generated/prisma/client";
import { writeAuditLog } from "@/lib/audit/write";
import { prisma } from "@/lib/database/prisma";

import type {
  CreateProductInput,
  UpdateProductInput,
} from "./schemas";

const productSelect = {
  id: true,
  sku: true,
  name: true,
  categoryId: true,
  brand: true,
  description: true,
  unit: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  category: {
    select: {
      id: true,
      name: true,
    },
  },
  _count: {
    select: {
      inventory: true,
    },
  },
} satisfies Prisma.ProductSelect;

export class ProductConflictError extends Error {
  constructor(message = "A product with this SKU already exists.") {
    super(message);
    this.name = "ProductConflictError";
  }
}

export class ProductNotFoundError extends Error {
  constructor(message = "Product not found.") {
    super(message);
    this.name = "ProductNotFoundError";
  }
}

export class InvalidProductCategoryError extends Error {
  constructor(message = "Selected category does not exist or is inactive.") {
    super(message);
    this.name = "InvalidProductCategoryError";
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

async function validateCategory(categoryId: string | null | undefined) {
  if (categoryId === undefined || categoryId === null) {
    return;
  }

  const category = await prisma.category.findFirst({
    where: {
      id: categoryId,
      isActive: true,
    },
    select: {
      id: true,
    },
  });

  if (!category) {
    throw new InvalidProductCategoryError();
  }
}

export async function createProduct(input: CreateProductInput, actorId: string) {
  try {
    await validateCategory(input.categoryId);

    return await prisma.$transaction(async (transaction) => {
      const product = await transaction.product.create({
        data: {
          sku: input.sku,
          name: input.name,
          categoryId: input.categoryId ?? null,
          brand: input.brand ?? null,
          description: input.description ?? null,
          unit: input.unit ?? "pcs",
          isActive: input.isActive ?? true,
        },
        select: productSelect,
      });
      await writeAuditLog(transaction, {
        actorId,
        action: "product.create",
        entityType: "Product",
        entityId: product.id,
        details: { sku: product.sku, name: product.name },
      });
      return product;
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new ProductConflictError();
    }

    throw error;
  }
}

export async function getProducts(options?: {
  search?: string;
  page?: number;
  limit?: number;
  categoryId?: string;
  isActive?: boolean;
}) {
  const page = options?.page ?? 1;
  const limit = options?.limit ?? 20;

  const where: Prisma.ProductWhereInput = {
    ...(options?.isActive !== undefined && {
      isActive: options.isActive,
    }),
    ...(options?.categoryId && {
      categoryId: options.categoryId,
    }),
    ...(options?.search && {
      OR: [
        { name: { contains: options.search, mode: "insensitive" } },
        { sku: { contains: options.search, mode: "insensitive" } },
        { brand: { contains: options.search, mode: "insensitive" } },
      ],
    }),
  };

  const [products, total] = await prisma.$transaction([
    prisma.product.findMany({
      where,
      select: productSelect,
      orderBy: { name: "asc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.product.count({ where }),
  ]);

  return {
    data: products,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

export async function getProductById(id: string) {
  const product = await prisma.product.findUnique({
    where: { id },
    select: productSelect,
  });

  if (!product) {
    throw new ProductNotFoundError();
  }

  return product;
}

export async function updateProduct(
  id: string,
  input: UpdateProductInput,
  actorId: string,
) {
  try {
    await validateCategory(input.categoryId);

    return await prisma.$transaction(async (transaction) => {
      const product = await transaction.product.update({
        where: { id },
        data: {
          ...(input.sku !== undefined && { sku: input.sku }),
          ...(input.name !== undefined && { name: input.name }),
          ...(input.categoryId !== undefined && {
            categoryId: input.categoryId,
          }),
          ...(input.brand !== undefined && { brand: input.brand }),
          ...(input.description !== undefined && {
            description: input.description,
          }),
          ...(input.unit !== undefined && { unit: input.unit }),
          ...(input.isActive !== undefined && {
            isActive: input.isActive,
          }),
        },
        select: productSelect,
      });
      await writeAuditLog(transaction, {
        actorId,
        action: "product.update",
        entityType: "Product",
        entityId: product.id,
        details: { fields: Object.keys(input) },
      });
      return product;
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new ProductConflictError();
    }

    if (isRecordNotFoundError(error)) {
      throw new ProductNotFoundError();
    }

    throw error;
  }
}

export async function setProductStatus(id: string, isActive: boolean, actorId: string) {
  return updateProduct(id, { isActive }, actorId);
}
