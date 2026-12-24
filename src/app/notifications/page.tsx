import { Suspense } from "react";
import { redirect } from "next/navigation";

import DashboardShell from "@/components/dashboard/dashboard-shell";
import NotificationsPage from "@/components/workspace/notifications-page";
import { getAuthenticatedUser } from "@/lib/auth/authorization";

export default function NotificationsRoute() {
  return (
    <Suspense fallback={<main className="p-8 text-sm text-slate-500">Loading notifications...</main>}>
      <ProtectedNotificationsPage />
    </Suspense>
  );
}

async function ProtectedNotificationsPage() {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login");
  if (
    !user.roleCodes.includes("SUPER_ADMIN") &&
    !user.permissionCodes.includes("notifications.read")
  ) {
    redirect("/");
  }
  return (
    <DashboardShell
      title="Notifications"
      isSuperAdmin={user.roleCodes.includes("SUPER_ADMIN")}
      permissionCodes={user.permissionCodes}
      userEmail={user.email}
      userName={user.name}
    >
      <NotificationsPage />
    </DashboardShell>
  );
}
