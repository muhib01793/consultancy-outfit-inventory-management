import Link from "next/link";
import DashboardIcon, {
  type DashboardIconName,
} from "@/components/dashboard/dashboard-icons";
import { getDashboardData } from "@/modules/dashboard/queries";

type DashboardLoadResult =
  | { status: "success"; data: Awaited<ReturnType<typeof getDashboardData>> }
  | { status: "error" };

async function loadDashboardData(searchTerm: string): Promise<DashboardLoadResult> {
  try {
    return {
      status: "success",
      data: await getDashboardData(searchTerm),
    };
  } catch (error) {
    console.error("Dashboard data loading failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return { status: "error" };
  }
}

function formatQuantity(value: string) {
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 3,
  }).format(Number(value));
}

function formatDate(value: Date) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(value);
}

function StatCard({
  label,
  value,
  caption,
  icon,
  accent,
}: {
  label: string;
  value: string;
  caption: string;
  icon: DashboardIconName;
  accent: string;
}) {
  return (
    <article className="rounded-2xl border border-[var(--app-line)] bg-white p-5 shadow-sm sm:p-5.5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[13px] font-medium text-slate-500">{label}</p>
          <p className="mt-3 truncate text-[28px] font-semibold leading-none tracking-tight text-slate-900">
            {value}
          </p>
        </div>
        <span
          className={`grid size-11 shrink-0 place-items-center rounded-xl ${accent}`}
        >
          <DashboardIcon className="size-5" name={icon} />
        </span>
      </div>
      <p className="mt-3 text-xs leading-5 text-slate-500">{caption}</p>
    </article>
  );
}

function Panel({
  title,
  subtitle,
  icon,
  children,
  className = "",
}: {
  title: string;
  subtitle: string;
  icon: DashboardIconName;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`overflow-hidden rounded-2xl border border-[var(--app-line)] bg-white shadow-sm ${className}`}
    >
      <div className="flex items-center gap-3.5 border-b border-slate-100 px-5 py-4.5 sm:px-6">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-slate-50 text-slate-600">
          <DashboardIcon className="size-[19px]" name={icon} />
        </span>
        <div className="min-w-0">
          <h2 className="truncate text-[15px] font-semibold text-slate-900">
            {title}
          </h2>
          <p className="mt-1 text-xs leading-5 text-slate-500">{subtitle}</p>
        </div>
      </div>
      <div className="p-5 sm:p-6">{children}</div>
    </section>
  );
}

function EmptyState({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="flex min-h-36 flex-col items-center justify-center px-4 text-center">
      <span className="grid size-10 place-items-center rounded-full bg-slate-100 text-slate-500">
        <DashboardIcon className="size-5" name="package" />
      </span>
      <p className="mt-3 text-sm font-medium text-slate-700">{title}</p>
      <p className="mt-1 max-w-sm text-xs leading-5 text-slate-500">
        {description}
      </p>
    </div>
  );
}

function DashboardUnavailable() {
  return (
    <div
      className="rounded-xl border border-amber-200 bg-amber-50 p-6 sm:p-8"
      role="alert"
    >
      <div className="flex items-start gap-3">
        <span className="mt-0.5 text-amber-700">
          <DashboardIcon name="info" />
        </span>
        <div>
          <h2 className="text-sm font-semibold text-amber-950">
            Dashboard data is temporarily unavailable
          </h2>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-amber-900/80">
            The live inventory data could not be loaded. Check the database
            connection and try again. No database details are shown here.
          </p>
          <form action="/" className="mt-4" method="get">
            <button
              className="inline-flex items-center gap-1 text-sm font-semibold text-amber-950 underline decoration-amber-500/50 underline-offset-4 hover:decoration-amber-800"
              type="submit"
            >
              Refresh dashboard
              <DashboardIcon className="size-4" name="arrowUpRight" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export default async function DashboardContent({
  searchParams,
}: {
  searchParams: PageProps<"/">["searchParams"];
}) {
  const parameters = await searchParams;
  const rawSearch = parameters.q;
  const searchTerm = (
    Array.isArray(rawSearch) ? rawSearch[0] : rawSearch
  )?.trim().slice(0, 100);

  const result = await loadDashboardData(searchTerm ?? "");
  if (result.status === "error") {
    return <DashboardUnavailable />;
  }

  const data = result.data;
  const totalQuantity = Number(data.totalStockQuantity);
  const maxMovementCount = Math.max(
    ...data.movementSummary.map((item) => item.count),
    0,
  );

  return (
      <div className="space-y-6">
        <section className="flex flex-col justify-between gap-5 rounded-2xl border border-emerald-100 bg-gradient-to-br from-white via-white to-emerald-50/70 p-5 shadow-sm sm:flex-row sm:items-center sm:px-6 sm:py-5">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-800">
              Operations overview
            </p>
            <h2 className="mt-1.5 text-xl font-semibold tracking-tight text-slate-900">
              Inventory at a glance
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              Live totals across your products, locations, and stock activity.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-white/80 px-3 py-2 text-xs font-semibold text-emerald-800">
              <span className="relative flex size-2">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-500 opacity-40" />
                <span className="relative inline-flex size-2 rounded-full bg-emerald-500" />
              </span>
              Live data
            </span>
            <Link
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-[var(--app-brand-strong)] px-4 text-sm font-semibold text-white transition hover:bg-emerald-900"
              href="/inventory"
            >
              Open inventory
              <DashboardIcon className="size-4" name="arrowUpRight" />
            </Link>
          </div>
        </section>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
          <StatCard
            accent="bg-blue-50 text-blue-700"
            caption="Active and inactive catalog items"
            icon="products"
            label="Total products"
            value={data.productCount.toLocaleString("en-US")}
          />
          <StatCard
            accent="bg-violet-50 text-violet-700"
            caption="Company locations"
            icon="branches"
            label="Total branches"
            value={data.branchCount.toLocaleString("en-US")}
          />
          <StatCard
            accent="bg-amber-50 text-amber-700"
            caption="Across all branches"
            icon="warehouses"
            label="Total warehouses"
            value={data.warehouseCount.toLocaleString("en-US")}
          />
          <StatCard
            accent="bg-emerald-50 text-emerald-700"
            caption="Stored quantities; units are not modeled yet"
            icon="layers"
            label="Total stock quantity"
            value={formatQuantity(data.totalStockQuantity)}
          />
          <StatCard
            accent="bg-cyan-50 text-cyan-700"
            caption="All recorded stock movements"
            icon="activity"
            label="Stock movements"
            value={data.movementCount.toLocaleString("en-US")}
          />
        </div>

        <div className="grid gap-5 xl:grid-cols-2">
          <Panel
            icon="inventory"
            subtitle="Quantity currently recorded by warehouse"
            title="Inventory overview"
          >
            {data.inventoryRecordCount > 0 ? (
              <div>
                <div className="mb-5 flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <p className="text-2xl font-semibold tracking-tight text-slate-900">
                      {formatQuantity(data.totalStockQuantity)}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Total across {data.warehouseCount.toLocaleString("en-US")}{" "}
                      warehouses
                    </p>
                  </div>
                  <span className="text-xs text-slate-400">
                    Top 5 warehouses by name
                  </span>
                </div>
                <div className="space-y-5">
                  {data.warehouses.map((warehouse) => {
                    const quantity = Number(warehouse.quantity);
                    const percent =
                      totalQuantity > 0
                        ? Math.min(
                            100,
                            Math.max(0, (quantity / totalQuantity) * 100),
                          )
                        : 0;

                    return (
                      <div key={warehouse.id}>
                        <div className="mb-2 flex items-center justify-between gap-3 text-[13px]">
                          <span className="min-w-0 truncate font-medium text-slate-700">
                            {warehouse.name}
                            <span className="ml-1.5 font-normal text-slate-400">
                              · {warehouse.branchName}
                            </span>
                          </span>
                          <span className="shrink-0 font-semibold tabular-nums text-slate-700">
                            {formatQuantity(warehouse.quantity)}
                          </span>
                        </div>
                        <div
                          aria-label={`${warehouse.name} share of recorded stock`}
                          aria-valuemax={100}
                          aria-valuemin={0}
                          aria-valuenow={percent}
                          className="h-2 overflow-hidden rounded-full bg-slate-100"
                          role="progressbar"
                        >
                          <div
                            className="h-full rounded-full bg-[var(--app-brand)] transition-[width]"
                            style={{ width: `${percent}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
                <p className="mt-5 text-xs leading-5 text-slate-400">
                  Quantities are summed as stored; the current schema does not
                  define product units.
                </p>
              </div>
            ) : (
              <EmptyState
                description={
                  data.warehouseCount > 0
                    ? "Warehouses exist, but no inventory balances have been recorded yet."
                    : "Create a branch, warehouse, and product records to begin tracking stock."
                }
                title="No inventory records yet"
              />
            )}
            <div className="mt-5 rounded-lg border border-dashed border-slate-200 bg-slate-50/70 p-4">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 text-slate-500">
                  <DashboardIcon className="size-[18px]" name="info" />
                </span>
                <div>
                  <p className="text-xs font-semibold text-slate-700">
                    Low-stock thresholds
                  </p>
                  <p className="mt-1 text-xs leading-5 text-slate-500">
                    Configuration needed. The current Product schema has no
                    reorder threshold, so low-stock alerts cannot be calculated.
                  </p>
                </div>
              </div>
            </div>
          </Panel>

          <Panel
            icon="activity"
            subtitle="All-time movement counts by recorded type"
            title="Stock movement summary"
          >
            {data.movementSummary.length > 0 ? (
              <div className="space-y-4">
                {data.movementSummary.map((movement) => (
                  <div key={movement.type}>
                    <div className="mb-2 flex items-center justify-between gap-3 text-[13px]">
                      <span className="font-medium text-slate-700">
                        {movement.label}
                      </span>
                      <span className="font-semibold tabular-nums text-slate-700">
                        {movement.count.toLocaleString("en-US")}
                      </span>
                    </div>
                    <div
                      aria-label={`${movement.label} share of all recorded movements`}
                      aria-valuemax={100}
                      aria-valuemin={0}
                      aria-valuenow={
                        maxMovementCount > 0
                          ? (movement.count / maxMovementCount) * 100
                          : 0
                      }
                      className="h-2 overflow-hidden rounded-full bg-slate-100"
                      role="progressbar"
                    >
                      <div
                        className="h-full rounded-full bg-[var(--app-brand)]"
                        style={{
                          width: `${
                            maxMovementCount > 0
                              ? (movement.count / maxMovementCount) * 100
                              : 0
                          }%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                description="Movement totals will appear after stock operations are recorded."
                title="No stock movements yet"
              />
            )}
          </Panel>
        </div>

        <div className="grid gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(360px,0.9fr)]">
          <Panel
            className="min-w-0"
            icon="clock"
            subtitle={
              searchTerm
                ? `Filtered by “${searchTerm}” · showing up to 8`
                : "The latest recorded stock activity"
            }
            title="Recent stock movements"
          >
            {data.movements.length > 0 ? (
              <div className="-mx-5 overflow-x-auto sm:-mx-6">
                <table className="w-full min-w-[700px] border-collapse text-left">
                  <thead>
                    <tr className="border-y border-slate-100 bg-slate-50/70 text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-500">
                      <th className="px-5 py-3 sm:px-6">Product</th>
                      <th className="px-4 py-3">Movement</th>
                      <th className="px-4 py-3">Quantity</th>
                      <th className="px-4 py-3">Location</th>
                      <th className="px-4 py-3">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.movements.map((movement) => (
                      <tr
                      className="text-[13px] transition-colors hover:bg-slate-50/80"
                        key={movement.id}
                      >
                        <td className="px-5 py-3.5 sm:px-6">
                          <p className="text-[13px] font-medium text-slate-800">
                            {movement.productName}
                          </p>
                          <p className="mt-1 font-mono text-[11px] text-slate-400">
                            {movement.sku}
                          </p>
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-medium text-slate-700">
                            {movement.label}
                          </span>
                        </td>
                        <td
                          className={`px-4 py-3.5 font-semibold tabular-nums ${
                            Number(movement.quantityDelta) < 0
                              ? "text-rose-700"
                              : "text-emerald-700"
                          }`}
                        >
                          {Number(movement.quantityDelta) > 0 ? "+" : ""}
                          {formatQuantity(movement.quantityDelta)}
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="font-medium text-slate-700">
                            {movement.warehouseName}
                          </p>
                          <p className="mt-1 text-[10px] text-slate-400">
                            {movement.branchName}
                          </p>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-slate-500">
                          {formatDate(movement.createdAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState
                description={
                  searchTerm
                    ? "Try another product, SKU, warehouse, branch, or movement term."
                    : "Stock activity will be listed here as soon as the first movement is recorded."
                }
                title={
                  searchTerm
                    ? "No matching movements"
                    : "No stock movements yet"
                }
              />
            )}
            {searchTerm && (
              <div className="mt-4 flex justify-end">
                <Link
                  className="text-xs font-semibold text-emerald-700 hover:text-emerald-800"
                  href="/"
                >
                  Clear search
                </Link>
              </div>
            )}
          </Panel>

          <Panel
            icon="branches"
            subtitle="Branches and their associated warehouses"
            title="Branch & warehouse overview"
          >
            {data.branches.length === 0 ? (
              <EmptyState
                description="Branch and warehouse records will appear here once they are added."
                title="No branches configured"
              />
            ) : (
              <div className="space-y-6">
                <div>
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Branches
                    </h3>
                    {data.branchCount > data.branches.length && (
                      <span className="text-[10px] text-slate-400">
                        Showing {data.branches.length} of {data.branchCount}
                      </span>
                    )}
                  </div>
                  <div className="space-y-2">
                    {data.branches.map((branch) => (
                      <div
                        className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 px-3 py-2.5"
                        key={branch.id}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            className={`size-2 shrink-0 rounded-full ${
                              branch.isActive ? "bg-emerald-500" : "bg-slate-300"
                            }`}
                          />
                          <div className="min-w-0">
                            <p className="truncate text-xs font-medium text-slate-800">
                              {branch.name}
                            </p>
                            <p className="mt-0.5 font-mono text-[10px] text-slate-400">
                              {branch.code}
                            </p>
                          </div>
                        </div>
                        <span className="shrink-0 text-[10px] text-slate-500">
                          {branch.warehouseCount}{" "}
                          {branch.warehouseCount === 1
                            ? "warehouse"
                            : "warehouses"}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Warehouses
                    </h3>
                    {data.warehouseCount > data.warehouses.length && (
                      <span className="text-[10px] text-slate-400">
                        Showing {data.warehouses.length} of{" "}
                        {data.warehouseCount}
                      </span>
                    )}
                  </div>
                  {data.warehouses.length > 0 ? (
                    <div className="space-y-2">
                      {data.warehouses.map((warehouse) => (
                        <div
                          className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2.5"
                          key={warehouse.id}
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <DashboardIcon
                              className="size-4 shrink-0 text-slate-400"
                              name="warehouses"
                            />
                            <div className="min-w-0">
                              <p className="truncate text-xs font-medium text-slate-800">
                                {warehouse.name}
                              </p>
                              <p className="mt-0.5 truncate text-[10px] text-slate-400">
                                {warehouse.branchName} ·{" "}
                                {warehouse.productCount} products
                              </p>
                            </div>
                          </div>
                          <span className="shrink-0 text-xs font-semibold tabular-nums text-slate-700">
                            {formatQuantity(warehouse.quantity)}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="rounded-lg bg-slate-50 px-3 py-4 text-center text-xs text-slate-500">
                      No warehouses configured yet.
                    </p>
                  )}
                </div>
              </div>
            )}
          </Panel>
        </div>
      </div>
  );
}
