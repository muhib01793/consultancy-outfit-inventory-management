import { Suspense } from "react";
import { redirect } from "next/navigation";

import DashboardShell from "@/components/dashboard/dashboard-shell";
import TransfersPage from "@/components/workspace/transfers-page";
import { getAuthenticatedUser } from "@/lib/auth/authorization";

export default function TransfersRoute() {
  return (
    <Suspense fallback={<main className="p-8 text-sm text-slate-500">Loading transfers...</main>}>
      <ProtectedTransfersPage />
    </Suspense>
  );
}

async function ProtectedTransfersPage() {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login");
  const isSuperAdmin = user.roleCodes.includes("SUPER_ADMIN");
  if (!isSuperAdmin && !user.permissionCodes.includes("transfers.read")) {
    redirect("/");
  }
  const canWrite =
    isSuperAdmin ||
    (user.permissionCodes.includes("transfers.write") &&
      user.permissionCodes.includes("products.read") &&
      user.permissionCodes.includes("warehouses.read"));
  return (
    <DashboardShell
      activeHref="/transfers"
      isSuperAdmin={isSuperAdmin}
      permissionCodes={user.permissionCodes}
      title="Stock transfers"
      userEmail={user.email}
      userName={user.name}
    >
      <TransfersPage
        canApprove={isSuperAdmin || user.permissionCodes.includes("transfers.approve")}
        canDispatch={isSuperAdmin || user.permissionCodes.includes("transfers.dispatch")}
        canReceive={isSuperAdmin || user.permissionCodes.includes("transfers.receive")}
        canWrite={canWrite}
      />
    </DashboardShell>
  );
}
