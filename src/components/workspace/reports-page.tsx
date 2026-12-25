"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  InlineFeedback,
  PageHeader,
  PaginationControls,
  StatePanel,
  StatusBadge,
} from "@/components/workspace/workspace-ui";
import ReportNavigation from "@/components/workspace/report-navigation";

type Report = {
  summary: {
    totalStockQuantity: string;
    inventoryRecordCount: number;
    distinctProductCount: number;
    movementCount: number;
  };
  byWarehouse: Array<{
    warehouseId: string;
    warehouseName: string;
    branchName: string;
    productCount: number;
    stockQuantity: string;
  }>;
  movementSummary: Array<{
    type: string;
    label: string;
    count: number;
    netQuantityDelta: string;
  }>;
  inventory: {
    data: Array<{
      sku: string;
      productName: string;
      unit: string;
      quantity: string;
      reorderLevel: string;
      warehouseName: string;
      branchName: string;
      status: string;
    }>;
    pagination: { page: number; limit: number; total: number; totalPages: number };
  };
};

function localDateTime(value: string) {
  return value ? new Date(value).toISOString() : "";
}

type ReportFilters = { from: string; to: string; warehouseId: string };
type WarehouseOption = { warehouseId: string; warehouseName: string; branchName: string };

export default function ReportsPage() {
  const [report, setReport] = useState<Report | null>(null);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [warehouseId, setWarehouseId] = useState("");
  const [warehouseOptions, setWarehouseOptions] = useState<WarehouseOption[]>([]);
  const [appliedFilters, setAppliedFilters] = useState<ReportFilters>({
    from: "",
    to: "",
    warehouseId: "",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const requestReport = useCallback(async (
    filters: ReportFilters,
    page = 1,
    limit = 20,
  ): Promise<Report> => {
    const params = new URLSearchParams({
      page: String(page),
      limit: String(limit),
    });
    if (filters.from) params.set("from", localDateTime(filters.from));
    if (filters.to) params.set("to", localDateTime(filters.to));
    if (filters.warehouseId) params.set("warehouseId", filters.warehouseId);
    const response = await fetch(`/api/reports/inventory?${params.toString()}`);
    const result = await response.json();
    if (!response.ok || !result.success) throw new Error(result.message || "Unable to load report.");
    return result.data;
  }, []);

  const loadReport = useCallback(async (filters: ReportFilters, page = 1) => {
    setLoading(true);
    try {
      const data = await requestReport(filters, page);
      setReport(data);
      if (!filters.warehouseId) {
        setWarehouseOptions(data.byWarehouse.map((warehouse) => ({
          warehouseId: warehouse.warehouseId,
          warehouseName: warehouse.warehouseName,
          branchName: warehouse.branchName,
        })));
      }
      setError("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load report.");
    } finally {
      setLoading(false);
    }
  }, [requestReport]);

  useEffect(() => {
    let active = true;
    requestReport({ from: "", to: "", warehouseId: "" })
      .then((data) => {
        if (active) {
          setReport(data);
          setWarehouseOptions(data.byWarehouse.map((warehouse) => ({
            warehouseId: warehouse.warehouseId,
            warehouseName: warehouse.warehouseName,
            branchName: warehouse.branchName,
          })));
        }
      })
      .catch((caught: unknown) => {
        if (active) setError(caught instanceof Error ? caught.message : "Unable to load report.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [requestReport]);

  function applyRange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (from && to && new Date(from) > new Date(to)) {
      setError("The start date must be before the end date.");
      return;
    }
    const filters = { from, to, warehouseId };
    setAppliedFilters(filters);
    void loadReport(filters, 1);
  }

  function clearFilters() {
    const emptyFilters = { from: "", to: "", warehouseId: "" };
    setFrom("");
    setTo("");
    setWarehouseId("");
    setAppliedFilters(emptyFilters);
    void loadReport(emptyFilters, 1);
  }

  const csvParams = new URLSearchParams({ limit: "500", format: "csv" });
  if (appliedFilters.from) csvParams.set("from", localDateTime(appliedFilters.from));
  if (appliedFilters.to) csvParams.set("to", localDateTime(appliedFilters.to));
  if (appliedFilters.warehouseId) csvParams.set("warehouseId", appliedFilters.warehouseId);
  const csvHref = `/api/reports/inventory?${csvParams.toString()}`;

  return (
    <div className="space-y-6">
      <ReportNavigation activeHref="/reports" />
      <PageHeader
        actions={
          <a
            className="inline-flex h-10 items-center justify-center rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            href={csvHref}
          >
            Export filtered CSV
          </a>
        }
        description="Review current stock position and recorded movement totals using live inventory data."
        title="Inventory analytics"
      />

      <form
        className="grid gap-4 rounded-2xl border border-[var(--app-line)] bg-white p-5 shadow-sm sm:grid-cols-2 sm:p-6 xl:grid-cols-[minmax(12rem,1fr)_minmax(12rem,1fr)_minmax(14rem,1.4fr)_auto]"
        onSubmit={applyRange}
      >
        <label className="text-[13px] font-medium text-slate-600">
          Movement from
          <input className="mt-1.5 block h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm shadow-sm outline-none focus:border-[var(--app-brand)] focus:ring-4 focus:ring-emerald-500/10" onChange={(event) => setFrom(event.target.value)} type="datetime-local" value={from} />
        </label>
        <label className="text-[13px] font-medium text-slate-600">
          Movement to
          <input className="mt-1.5 block h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm shadow-sm outline-none focus:border-[var(--app-brand)] focus:ring-4 focus:ring-emerald-500/10" onChange={(event) => setTo(event.target.value)} type="datetime-local" value={to} />
        </label>
        <label className="text-[13px] font-medium text-slate-600">
          Warehouse
          <select className="mt-1.5 block h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm shadow-sm outline-none focus:border-[var(--app-brand)] focus:ring-4 focus:ring-emerald-500/10" onChange={(event) => setWarehouseId(event.target.value)} value={warehouseId}>
            <option value="">All authorized warehouses</option>
            {warehouseOptions.map((warehouse) => (
              <option key={warehouse.warehouseId} value={warehouse.warehouseId}>
                {warehouse.warehouseName} — {warehouse.branchName}
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-end gap-2 sm:col-span-2 xl:col-span-1">
          <button className="h-11 rounded-xl bg-[var(--app-brand-strong)] px-4 text-sm font-semibold text-white transition hover:bg-emerald-900 disabled:opacity-60" disabled={loading} type="submit">
            Apply filters
          </button>
          {(from || to || warehouseId) && (
            <button className="h-11 rounded-xl px-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-100" disabled={loading} onClick={clearFilters} type="button">
              Reset
            </button>
          )}
        </div>
      </form>

      {error && <InlineFeedback kind="error">{error}</InlineFeedback>}
      {loading ? (
        <StatePanel description="Loading live inventory and movement totals." loading title="Generating report" />
      ) : report ? (
        <>
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[
            ["Total stock quantity", report.summary.totalStockQuantity],
            ["Inventory records", report.summary.inventoryRecordCount],
            ["Distinct products", report.summary.distinctProductCount],
            ["Movements in period", report.summary.movementCount],
          ].map(([label, value]) => <article className="rounded-2xl border border-[var(--app-line)] bg-white p-5 shadow-sm sm:p-6" key={label}><p className="text-[13px] font-medium text-slate-500">{label}</p><p className="mt-2.5 text-[28px] font-semibold leading-none tracking-tight text-slate-900">{value}</p></article>)}
        </section>
        <div className="grid gap-5 xl:grid-cols-2">
          <section className="overflow-hidden rounded-2xl border border-[var(--app-line)] bg-white shadow-sm">
            <div className="border-b border-slate-100 px-5 py-4 sm:px-6"><h2 className="text-sm font-semibold text-slate-900">Stock by warehouse</h2><p className="mt-1 text-xs text-slate-500">Current quantity within the selected scope</p></div>
            <div className="divide-y divide-slate-100">
              {report.byWarehouse.length ? report.byWarehouse.map((row) => <div className="flex items-center justify-between gap-4 px-5 py-4 sm:px-6" key={row.warehouseId}><div><p className="text-sm font-semibold text-slate-900">{row.warehouseName}</p><p className="mt-1 text-xs text-slate-500">{row.branchName} · {row.productCount} product records</p></div><p className="text-sm font-semibold tabular-nums text-slate-800">{row.stockQuantity}</p></div>) : <StatePanel description="There are no inventory records in the selected scope." title="No warehouse stock to report" />}
            </div>
          </section>
          <section className="overflow-hidden rounded-2xl border border-[var(--app-line)] bg-white shadow-sm">
            <div className="border-b border-slate-100 px-5 py-4 sm:px-6"><h2 className="text-sm font-semibold text-slate-900">Movement summary</h2><p className="mt-1 text-xs text-slate-500">Recorded activity for the selected date range</p></div>
            <div className="divide-y divide-slate-100">
              {report.movementSummary.length ? report.movementSummary.map((row) => <div className="flex items-center justify-between gap-4 px-5 py-4 sm:px-6" key={row.type}><div><p className="text-sm font-medium text-slate-700">{row.label}</p><p className="mt-1 text-xs text-slate-500">Net quantity change</p></div><div className="text-right"><p className="text-sm font-semibold tabular-nums text-slate-900">{row.count} events</p><p className="mt-1 text-xs text-slate-500">{row.netQuantityDelta}</p></div></div>) : <StatePanel description="No stock movements match the selected date range." title="No movement activity" />}
            </div>
          </section>
        </div>
        <section className="overflow-hidden rounded-2xl border border-[var(--app-line)] bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Inventory snapshot</h2>
              <p className="mt-1 text-xs text-slate-500">{report.inventory.pagination.total} records in this view</p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr><th className="px-5 py-3.5 sm:px-6">Product</th><th className="px-5 py-3.5">Location</th><th className="px-5 py-3.5">Quantity</th><th className="px-5 py-3.5">Reorder level</th><th className="px-5 py-3.5">Status</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {report.inventory.data.length ? report.inventory.data.map((row) => <tr className="transition-colors hover:bg-slate-50/70" key={`${row.sku}-${row.warehouseName}`}><td className="px-5 py-4 sm:px-6"><p className="font-semibold text-slate-900">{row.productName}</p><p className="mt-1 font-mono text-xs text-slate-500">{row.sku}</p></td><td className="px-5 py-4 text-[13px] text-slate-600"><p>{row.warehouseName}</p><p className="mt-1 text-xs text-slate-400">{row.branchName}</p></td><td className="px-5 py-4 font-semibold tabular-nums text-slate-800">{row.quantity} <span className="font-normal text-slate-500">{row.unit}</span></td><td className="px-5 py-4 tabular-nums text-slate-600">{row.reorderLevel}</td><td className="px-5 py-4"><StatusBadge tone={row.status === "low_stock" ? "warning" : row.status === "out_of_stock" ? "danger" : "success"}>{row.status.replaceAll("_", " ")}</StatusBadge></td></tr>) : <tr><td colSpan={5}><StatePanel description="There are no inventory records in the selected scope." title="No inventory to display" /></td></tr>}
              </tbody>
            </table>
          </div>
          <PaginationControls
            disabled={loading}
            limit={report.inventory.pagination.limit}
            onPageChange={(page) => void loadReport(appliedFilters, page)}
            page={report.inventory.pagination.page}
            total={report.inventory.pagination.total}
            totalPages={report.inventory.pagination.totalPages}
          />
        </section>
        </>
      ) : (
        <StatePanel
          action={
            <button className="h-9 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50" onClick={() => void loadReport(appliedFilters, 1)} type="button">
              Try again
            </button>
          }
          description="Check the report service and try again."
          title="Report could not be generated"
        />
      )}
    </div>
  );
}
