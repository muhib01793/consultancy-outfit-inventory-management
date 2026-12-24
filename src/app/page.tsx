import { Suspense } from "react";
import DashboardContent from "@/components/dashboard/dashboard-content";
import DashboardShell from "@/components/dashboard/dashboard-shell";
import DashboardSkeleton from "@/components/dashboard/dashboard-skeleton";

export default function Home(props: PageProps<"/">) {
  return (
    <DashboardShell>
      <Suspense fallback={<DashboardSkeleton />}>
        <DashboardContent searchParams={props.searchParams} />
      </Suspense>
    </DashboardShell>
  );
}
