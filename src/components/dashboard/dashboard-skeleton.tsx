export default function DashboardSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading dashboard data">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-5">
        {Array.from({ length: 5 }, (_, index) => (
          <div
            className="h-[132px] animate-pulse rounded-xl border border-slate-200 bg-white"
            key={index}
          />
        ))}
      </div>
      <div className="mt-6 grid gap-5 xl:grid-cols-2">
        <div className="h-[330px] animate-pulse rounded-xl border border-slate-200 bg-white" />
        <div className="h-[330px] animate-pulse rounded-xl border border-slate-200 bg-white" />
        <div className="h-[390px] animate-pulse rounded-xl border border-slate-200 bg-white" />
        <div className="h-[390px] animate-pulse rounded-xl border border-slate-200 bg-white" />
      </div>
    </div>
  );
}
