export default function DashboardSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading dashboard data" className="space-y-6">
      <div className="h-28 animate-pulse rounded-2xl border border-emerald-100 bg-white shadow-sm" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
        {Array.from({ length: 5 }, (_, index) => (
          <div
            className="h-[138px] animate-pulse rounded-2xl border border-[var(--app-line)] bg-white shadow-sm"
            key={index}
          />
        ))}
      </div>
      <div className="mt-6 grid gap-5 xl:grid-cols-2">
        <div className="h-[350px] animate-pulse rounded-2xl border border-[var(--app-line)] bg-white shadow-sm" />
        <div className="h-[350px] animate-pulse rounded-2xl border border-[var(--app-line)] bg-white shadow-sm" />
        <div className="h-[410px] animate-pulse rounded-2xl border border-[var(--app-line)] bg-white shadow-sm" />
        <div className="h-[410px] animate-pulse rounded-2xl border border-[var(--app-line)] bg-white shadow-sm" />
      </div>
    </div>
  );
}
