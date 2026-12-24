import "server-only";

import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/database/prisma";

export type AuthenticatedUser = {
  id: string;
  email: string;
  name: string;
  roleCodes: string[];
  permissionCodes: string[];
  branchIds: string[];
  warehouseIds: string[];
};

export async function getAuthenticatedUser(): Promise<AuthenticatedUser | null> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return null;

  const user = await prisma.user.findFirst({
    where: { id: userId, isActive: true },
    select: {
      id: true,
      email: true,
      name: true,
      roles: {
        select: {
          role: {
            select: {
              code: true,
              permissions: { select: { permission: { select: { code: true } } } },
            },
          },
        },
      },
      branchAssignments: { select: { branchId: true } },
      warehouseAssignments: { select: { warehouseId: true } },
    },
  });
  if (!user) return null;

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    roleCodes: user.roles.map(({ role }) => role.code),
    permissionCodes: [
      ...new Set(
        user.roles.flatMap(({ role }) =>
          role.permissions.map(({ permission }) => permission.code),
        ),
      ),
    ],
    branchIds: user.branchAssignments.map(({ branchId }) => branchId),
    warehouseIds: user.warehouseAssignments.map(({ warehouseId }) => warehouseId),
  };
}

export async function authorizeRequest(permission: string) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return {
      user: null,
      response: NextResponse.json(
        { success: false, message: "Authentication required." },
        { status: 401 },
      ),
    };
  }

  if (
    !user.roleCodes.includes("SUPER_ADMIN") &&
    !user.permissionCodes.includes(permission)
  ) {
    return {
      user,
      response: NextResponse.json(
        { success: false, message: "You do not have permission to perform this action." },
        { status: 403 },
      ),
    };
  }

  return { user, response: null };
}

export async function canAccessBranch(user: AuthenticatedUser, branchId: string) {
  if (user.roleCodes.includes("SUPER_ADMIN")) return true;

  const branch = await prisma.branch.findFirst({
    where: { id: branchId, userAssignments: { some: { userId: user.id } } },
    select: { id: true },
  });
  return branch !== null;
}

export async function canAccessWarehouse(
  user: AuthenticatedUser,
  warehouseId: string,
) {
  if (user.roleCodes.includes("SUPER_ADMIN")) return true;

  const warehouse = await prisma.warehouse.findFirst({
    where: {
      id: warehouseId,
      OR: [
        { userAssignments: { some: { userId: user.id } } },
        { branch: { userAssignments: { some: { userId: user.id } } } },
      ],
    },
    select: { id: true },
  });
  return warehouse !== null;
}
