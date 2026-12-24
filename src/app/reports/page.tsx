import { Suspense } from "react";
import { redirect } from "next/navigation";

import DashboardShell from "@/components/dashboard/dashboard-shell";
import ReportsPage from "@/components/workspace/reports-page";
import { getAuthenticatedUser } from "@/lib/auth/authorization";

export default function ReportsRoute() {
  return (
    <Suspense fallback={<main className="p-8 text-sm text-slate-500">Loading reports...</main>}>
      <ProtectedReportsPage />
    </Suspense>
  );
}

async function ProtectedReportsPage() {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login");
  if (
    !user.roleCodes.includes("SUPER_ADMIN") &&
    !user.permissionCodes.includes("reports.read")
  ) {
    redirect("/");
  }
  return (
    <DashboardShell
      activeHref="/reports"
      isSuperAdmin={user.roleCodes.includes("SUPER_ADMIN")}
      permissionCodes={user.permissionCodes}
      title="Reports & Analytics"
      userEmail={user.email}
      userName={user.name}
    >
      <ReportsPage />
    </DashboardShell>
  );
}
