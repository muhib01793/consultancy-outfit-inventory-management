import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/auth/authorization";
import DashboardContent from "@/components/dashboard/dashboard-content";
import DashboardShell from "@/components/dashboard/dashboard-shell";
import DashboardSkeleton from "@/components/dashboard/dashboard-skeleton";

export default function Home(props: PageProps<"/">) {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <ProtectedDashboard searchParams={props.searchParams} />
    </Suspense>
  );
}

async function ProtectedDashboard({
  searchParams,
}: {
  searchParams: PageProps<"/">["searchParams"];
}) {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login");
  if (!user.roleCodes.includes("SUPER_ADMIN")) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-24 text-center">
        <h1 className="text-xl font-semibold text-slate-900">
          Dashboard access is not assigned
        </h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">
          Your account is signed in, but this company-wide dashboard is restricted.
          Ask an administrator to configure a branch-scoped workspace.
        </p>
      </main>
    );
  }

  return (
    <DashboardShell
      isSuperAdmin
      permissionCodes={user.permissionCodes}
      userEmail={user.email}
      userName={user.name}
    >
      <Suspense fallback={<DashboardSkeleton />}>
        <DashboardContent searchParams={searchParams} />
      </Suspense>
    </DashboardShell>
  );
}
