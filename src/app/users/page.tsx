import { Suspense } from "react";
import { redirect } from "next/navigation";

import DashboardShell from "@/components/dashboard/dashboard-shell";
import UsersPage from "@/components/workspace/users-page";
import { getAuthenticatedUser } from "@/lib/auth/authorization";

export default function UsersRoute() {
  return (
    <Suspense fallback={<main className="p-8 text-sm text-slate-500">Loading user administration...</main>}>
      <ProtectedUsersPage />
    </Suspense>
  );
}

async function ProtectedUsersPage() {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login");
  if (!user.roleCodes.includes("SUPER_ADMIN")) redirect("/");
  return (
    <DashboardShell
      activeHref="/users"
      isSuperAdmin
      permissionCodes={user.permissionCodes}
      title="Users & Roles"
      userEmail={user.email}
      userName={user.name}
    >
      <UsersPage />
    </DashboardShell>
  );
}
