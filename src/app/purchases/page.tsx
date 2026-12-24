import { Suspense } from "react";
import { redirect } from "next/navigation";

import DashboardShell from "@/components/dashboard/dashboard-shell";
import PurchasesPage from "@/components/workspace/purchases-page";
import { getAuthenticatedUser } from "@/lib/auth/authorization";

export default function PurchasesRoute() {
  return (
    <Suspense fallback={<main className="p-8 text-sm text-slate-500">Loading purchases...</main>}>
      <ProtectedPurchasesPage />
    </Suspense>
  );
}

async function ProtectedPurchasesPage() {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login");
  const isSuperAdmin = user.roleCodes.includes("SUPER_ADMIN");
  if (!isSuperAdmin && !user.permissionCodes.includes("purchases.read")) {
    redirect("/");
  }
  const canWrite =
    isSuperAdmin ||
    (user.permissionCodes.includes("purchases.write") &&
      user.permissionCodes.includes("suppliers.read") &&
      user.permissionCodes.includes("products.read") &&
      user.permissionCodes.includes("warehouses.read"));
  const canReceive = isSuperAdmin || user.permissionCodes.includes("purchases.receive");
  return (
    <DashboardShell
      activeHref="/purchases"
      isSuperAdmin={isSuperAdmin}
      permissionCodes={user.permissionCodes}
      title="Purchases"
      userEmail={user.email}
      userName={user.name}
    >
      <PurchasesPage canReceive={canReceive} canWrite={canWrite} />
    </DashboardShell>
  );
}
