import { Suspense } from "react";
import { redirect } from "next/navigation";

import DashboardShell from "@/components/dashboard/dashboard-shell";
import AuditLogsPage from "@/components/workspace/audit-logs-page";
import { getAuthenticatedUser } from "@/lib/auth/authorization";

export default function AuditLogsRoute() {
  return (
    <Suspense fallback={<main className="p-8 text-sm text-slate-500">Loading audit logs...</main>}>
      <ProtectedAuditLogsPage />
    </Suspense>
  );
}

async function ProtectedAuditLogsPage() {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login");
  if (!user.roleCodes.includes("SUPER_ADMIN")) redirect("/");
  return (
    <DashboardShell
      activeHref="/audit-logs"
      isSuperAdmin
      title="Audit logs"
      permissionCodes={user.permissionCodes}
      userEmail={user.email}
      userName={user.name}
    >
      <AuditLogsPage />
    </DashboardShell>
  );
}
