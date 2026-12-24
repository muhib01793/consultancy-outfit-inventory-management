import "server-only";

import { Prisma } from "@/generated/prisma/client";
import { writeAuditLog } from "@/lib/audit/write";
import { prisma } from "@/lib/database/prisma";
import type {
  SupplierInput,
  SupplierListQuery,
  SupplierUpdate,
} from "./schemas";

export class SupplierNotFoundError extends Error {
  constructor() {
    super("Supplier not found.");
    this.name = "SupplierNotFoundError";
  }
}

function isRecordNotFound(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025";
}

const supplierSelect = {
  id: true,
  name: true,
  contactName: true,
  email: true,
  phone: true,
  address: true,
  notes: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  _count: { select: { purchaseOrders: true } },
} satisfies Prisma.SupplierSelect;

function normalizeEmail(email: string | null | undefined) {
  return email === "" ? null : email;
}

export async function listSuppliers(query: SupplierListQuery) {
  const where: Prisma.SupplierWhereInput = {
    ...(query.isActive && { isActive: query.isActive === "true" }),
    ...(query.search && {
      OR: [
        { name: { contains: query.search, mode: "insensitive" } },
        { contactName: { contains: query.search, mode: "insensitive" } },
        { email: { contains: query.search, mode: "insensitive" } },
        { phone: { contains: query.search, mode: "insensitive" } },
      ],
    }),
  };
  const [data, total] = await prisma.$transaction([
    prisma.supplier.findMany({
      where,
      select: supplierSelect,
      orderBy: { name: "asc" },
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    }),
    prisma.supplier.count({ where }),
  ]);
  return {
    data,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    },
  };
}

export async function getSupplier(id: string) {
  const supplier = await prisma.supplier.findUnique({
    where: { id },
    select: supplierSelect,
  });
  if (!supplier) throw new SupplierNotFoundError();
  return supplier;
}

export async function createSupplier(input: SupplierInput, actorId: string) {
  return prisma.$transaction(async (transaction) => {
    const supplier = await transaction.supplier.create({
      data: {
        ...input,
        email: normalizeEmail(input.email),
      },
      select: supplierSelect,
    });
    await writeAuditLog(transaction, {
      actorId,
      action: "supplier.create",
      entityType: "Supplier",
      entityId: supplier.id,
      details: { name: supplier.name },
    });
    return supplier;
  });
}

export async function updateSupplier(
  id: string,
  input: SupplierUpdate,
  actorId: string,
) {
  try {
    return await prisma.$transaction(async (transaction) => {
      const supplier = await transaction.supplier.update({
        where: { id },
        data: {
          ...input,
          ...(input.email !== undefined && { email: normalizeEmail(input.email) }),
        },
        select: supplierSelect,
      });
      await writeAuditLog(transaction, {
        actorId,
        action: "supplier.update",
        entityType: "Supplier",
        entityId: supplier.id,
        details: { fields: Object.keys(input) },
      });
      return supplier;
    });
  } catch (error) {
    if (isRecordNotFound(error)) throw new SupplierNotFoundError();
    throw error;
  }
}
