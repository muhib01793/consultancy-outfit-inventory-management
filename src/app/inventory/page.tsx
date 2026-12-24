import { Suspense } from "react";
import { redirect } from "next/navigation";

import DashboardShell from "@/components/dashboard/dashboard-shell";
import InventoryPage from "@/components/workspace/inventory-page";
import { getAuthenticatedUser } from "@/lib/auth/authorization";

export default function InventoryRoute() {
  return (
    <Suspense fallback={<main className="p-8 text-sm text-slate-500">Loading inventory...</main>}>
      <ProtectedInventoryPage />
    </Suspense>
  );
}

async function ProtectedInventoryPage() {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login");
  const isSuperAdmin = user.roleCodes.includes("SUPER_ADMIN");
  if (!isSuperAdmin && !user.permissionCodes.includes("inventory.read")) {
    redirect("/");
  }
  const canWrite =
    isSuperAdmin ||
    (user.permissionCodes.includes("inventory.write") &&
      user.permissionCodes.includes("products.read") &&
      user.permissionCodes.includes("warehouses.read"));

  return (
    <DashboardShell
      activeHref="/inventory"
      isSuperAdmin={isSuperAdmin}
      permissionCodes={user.permissionCodes}
      title="Inventory"
      userEmail={user.email}
      userName={user.name}
    >
      <InventoryPage canWrite={canWrite} />
    </DashboardShell>
  );
}
