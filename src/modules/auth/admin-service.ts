import "server-only";

import { Prisma } from "@/generated/prisma/client";
import { hashPassword } from "@/lib/auth/password";
import { prisma } from "@/lib/database/prisma";
import type {
  CreateRoleInput,
  CreateUserInput,
  UpdateUserInput,
} from "./admin-schemas";

export class AdminConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AdminConflictError";
  }
}

export class AdminReferenceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AdminReferenceError";
  }
}

function isUniqueConstraintError(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

const userSelect = {
  id: true,
  name: true,
  email: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  roles: { select: { role: { select: { id: true, code: true, name: true } } } },
  branchAssignments: { select: { branchId: true, branch: { select: { name: true } } } },
  warehouseAssignments: { select: { warehouseId: true, warehouse: { select: { name: true } } } },
} satisfies Prisma.UserSelect;

export async function listUsers() {
  return prisma.user.findMany({
    select: userSelect,
    orderBy: { name: "asc" },
    take: 200,
  });
}

export async function createUser(input: CreateUserInput) {
  const passwordHash = await hashPassword(input.password);
  try {
    return await prisma.$transaction(async (transaction) => {
      const [roles, branches, warehouses] = await Promise.all([
        transaction.role.count({ where: { id: { in: input.roleIds } } }),
        transaction.branch.count({ where: { id: { in: input.branchIds } } }),
        transaction.warehouse.count({ where: { id: { in: input.warehouseIds } } }),
      ]);
      if (roles !== input.roleIds.length) throw new AdminReferenceError("One or more selected roles do not exist.");
      if (branches !== input.branchIds.length) throw new AdminReferenceError("One or more selected branches do not exist.");
      if (warehouses !== input.warehouseIds.length) throw new AdminReferenceError("One or more selected warehouses do not exist.");

      const user = await transaction.user.create({
        data: {
          name: input.name,
          email: input.email,
          passwordHash,
          roles: { create: input.roleIds.map((roleId) => ({ roleId })) },
          branchAssignments: { create: input.branchIds.map((branchId) => ({ branchId })) },
          warehouseAssignments: { create: input.warehouseIds.map((warehouseId) => ({ warehouseId })) },
        },
        select: userSelect,
      });
      return user;
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) throw new AdminConflictError("An account with this email already exists.");
    throw error;
  }
}

export async function updateUser(id: string, input: UpdateUserInput) {
  const passwordHash = input.password ? await hashPassword(input.password) : undefined;
  try {
    return await prisma.$transaction(async (transaction) => {
      const existing = await transaction.user.findUnique({
        where: { id },
        select: {
          id: true,
          roles: { select: { role: { select: { code: true } } } },
        },
      });
      if (!existing) return null;

      const wasSuperAdmin = existing.roles.some(
        ({ role }) => role.code === "SUPER_ADMIN",
      );
      const remainsSuperAdmin =
        input.roleIds === undefined ||
        (await transaction.role.count({
          where: { id: { in: input.roleIds }, code: "SUPER_ADMIN" },
        })) > 0;
      if (
        wasSuperAdmin &&
        (!remainsSuperAdmin || input.isActive === false) &&
        (await transaction.userRole.count({
          where: {
            role: { code: "SUPER_ADMIN" },
            user: { isActive: true },
          },
        })) <= 1
      ) {
        throw new AdminConflictError("At least one active super administrator must remain.");
      }

      if (input.roleIds) {
        const count = await transaction.role.count({ where: { id: { in: input.roleIds } } });
        if (count !== input.roleIds.length) throw new AdminReferenceError("One or more selected roles do not exist.");
      }
      if (input.branchIds) {
        const count = await transaction.branch.count({ where: { id: { in: input.branchIds } } });
        if (count !== input.branchIds.length) throw new AdminReferenceError("One or more selected branches do not exist.");
      }
      if (input.warehouseIds) {
        const count = await transaction.warehouse.count({ where: { id: { in: input.warehouseIds } } });
        if (count !== input.warehouseIds.length) throw new AdminReferenceError("One or more selected warehouses do not exist.");
      }

      if (input.roleIds) {
        await transaction.userRole.deleteMany({ where: { userId: id } });
        await transaction.userRole.createMany({ data: input.roleIds.map((roleId) => ({ userId: id, roleId })) });
      }
      if (input.branchIds) {
        await transaction.userBranch.deleteMany({ where: { userId: id } });
        if (input.branchIds.length) {
          await transaction.userBranch.createMany({ data: input.branchIds.map((branchId) => ({ userId: id, branchId })) });
        }
      }
      if (input.warehouseIds) {
        await transaction.userWarehouse.deleteMany({ where: { userId: id } });
        if (input.warehouseIds.length) {
          await transaction.userWarehouse.createMany({ data: input.warehouseIds.map((warehouseId) => ({ userId: id, warehouseId })) });
        }
      }

      return transaction.user.update({
        where: { id },
        data: {
          ...(input.name !== undefined && { name: input.name }),
          ...(input.email !== undefined && { email: input.email }),
          ...(passwordHash !== undefined && { passwordHash }),
          ...(passwordHash !== undefined && {
            sessionVersion: { increment: 1 },
          }),
          ...(input.isActive !== undefined && { isActive: input.isActive }),
        },
        select: userSelect,
      });
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) throw new AdminConflictError("An account with this email already exists.");
    throw error;
  }
}

export async function listRoles() {
  return prisma.role.findMany({
    orderBy: { name: "asc" },
    select: {
      id: true,
      code: true,
      name: true,
      description: true,
      isSystem: true,
      _count: { select: { users: true } },
      permissions: { select: { permission: { select: { code: true, name: true } } } },
    },
  });
}

export async function createRole(input: CreateRoleInput) {
  try {
    return await prisma.$transaction(async (transaction) => {
      const permissions = await Promise.all(
        input.permissionCodes.map((code) =>
          transaction.permission.upsert({
            where: { code },
            create: { code, name: code },
            update: {},
            select: { id: true },
          }),
        ),
      );
      return transaction.role.create({
        data: {
          code: input.code,
          name: input.name,
          description: input.description ?? null,
          permissions: { create: permissions.map(({ id }) => ({ permissionId: id })) },
        },
        select: {
          id: true,
          code: true,
          name: true,
          description: true,
          permissions: { select: { permission: { select: { code: true } } } },
        },
      });
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) throw new AdminConflictError("A role with this code already exists.");
    throw error;
  }
}
