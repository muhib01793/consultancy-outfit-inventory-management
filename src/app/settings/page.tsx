import { Suspense } from "react";
import { redirect } from "next/navigation";

import DashboardShell from "@/components/dashboard/dashboard-shell";
import SettingsPage from "@/components/workspace/settings-page";
import { getAuthenticatedUser } from "@/lib/auth/authorization";
import { prisma } from "@/lib/database/prisma";

export default function SettingsRoute() {
  return (
    <Suspense fallback={<main className="p-8 text-sm text-slate-500">Loading account access...</main>}>
      <ProtectedSettingsPage />
    </Suspense>
  );
}

async function ProtectedSettingsPage() {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login");

  const [roles, branches, warehouses] = await Promise.all([
    prisma.role.findMany({
      where: { code: { in: user.roleCodes } },
      select: { code: true, name: true, description: true },
      orderBy: { name: "asc" },
    }),
    prisma.branch.findMany({
      where: { id: { in: user.branchIds } },
      select: { id: true, code: true, name: true },
      orderBy: { name: "asc" },
    }),
    prisma.warehouse.findMany({
      where: { id: { in: user.warehouseIds } },
      select: { id: true, name: true, branch: { select: { name: true } } },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <DashboardShell
      activeHref="/settings"
      isSuperAdmin={user.roleCodes.includes("SUPER_ADMIN")}
      permissionCodes={user.permissionCodes}
      title="Settings"
      userEmail={user.email}
      userName={user.name}
    >
      <SettingsPage
        account={{ name: user.name, email: user.email }}
        branches={branches}
        isSuperAdmin={user.roleCodes.includes("SUPER_ADMIN")}
        permissions={user.permissionCodes}
        roles={roles}
        warehouses={warehouses}
      />
    </DashboardShell>
  );
}
