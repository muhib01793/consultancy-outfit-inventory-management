import { Suspense } from "react";
import { redirect } from "next/navigation";

import DashboardShell from "@/components/dashboard/dashboard-shell";
import SuppliersPage from "@/components/workspace/suppliers-page";
import { getAuthenticatedUser } from "@/lib/auth/authorization";

export default function SuppliersRoute() {
  return (
    <Suspense fallback={<main className="p-8 text-sm text-slate-500">Loading suppliers...</main>}>
      <ProtectedSuppliersPage />
    </Suspense>
  );
}

async function ProtectedSuppliersPage() {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login");
  const isSuperAdmin = user.roleCodes.includes("SUPER_ADMIN");
  if (!isSuperAdmin && !user.permissionCodes.includes("suppliers.read")) {
    redirect("/");
  }
  return (
    <DashboardShell
      activeHref="/suppliers"
      permissionCodes={user.permissionCodes}
      title="Suppliers"
      isSuperAdmin={isSuperAdmin}
      userEmail={user.email}
      userName={user.name}
    >
      <SuppliersPage canWrite={isSuperAdmin || user.permissionCodes.includes("suppliers.write")} />
    </DashboardShell>
  );
}
