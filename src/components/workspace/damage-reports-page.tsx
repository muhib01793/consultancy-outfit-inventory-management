"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  InlineFeedback,
  PageHeader,
  PaginationControls,
  StatePanel,
} from "@/components/workspace/workspace-ui";
import ReportNavigation from "@/components/workspace/report-navigation";

type Filters = {
  from: string;
  to: string;
  productSearch: string;
  warehouseSearch: string;
  branchSearch: string;
};

type DamageReport = {
  summary: {
    damageCount: number;
    damagedQuantity: string;
    statusTracking: null;
    reasonCounts: Array<{ reason: string; count: number; damagedQuantity: string }>;
  };
  data: Array<{
    id: string;
    createdAt: string;
    sku: string;
    productName: string;
    unit: string;
    damagedQuantity: string;
    warehouseName: string;
    branchName: string;
    reason: string | null;
    reference: string | null;
    actor: { id: string; name: string } | null;
  }>;
  pagination: { page: number; limit: number; total: number; totalPages: number };
};

const emptyFilters: Filters = {
  from: "",
  to: "",
  productSearch: "",
  warehouseSearch: "",
  branchSearch: "",
};

const fieldClass = "mt-1.5 block h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm shadow-sm outline-none focus:border-[var(--app-brand)] focus:ring-4 focus:ring-emerald-500/10";

function toIso(value: string) {
  return value ? new Date(value).toISOString() : "";
}

function buildParams(filters: Filters, page?: number, csv = false) {
  const params = new URLSearchParams();
  if (page) params.set("page", String(page));
  if (!csv) params.set("limit", "50");
  if (filters.from) params.set("from", toIso(filters.from));
  if (filters.to) params.set("to", toIso(filters.to));
  if (filters.productSearch) params.set("productSearch", filters.productSearch);
  if (filters.warehouseSearch) params.set("warehouseSearch", filters.warehouseSearch);
  if (filters.branchSearch) params.set("branchSearch", filters.branchSearch);
  if (csv) params.set("format", "csv");
  return params;
}

export default function DamageReportsPage() {
  const [report, setReport] = useState<DamageReport | null>(null);
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [appliedFilters, setAppliedFilters] = useState<Filters>(emptyFilters);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const requestReport = useCallback(async (nextFilters: Filters, page = 1) => {
    const response = await fetch(`/api/reports/damages?${buildParams(nextFilters, page)}`);
    const result = await response.json();
    if (!response.ok || !result.success) {
      throw new Error(result.message || "Unable to load damage report.");
    }
    return result.data as DamageReport;
  }, []);

  const loadReport = useCallback(async (nextFilters: Filters, page = 1) => {
    setLoading(true);
    try {
      setReport(await requestReport(nextFilters, page));
      setError("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load damage report.");
    } finally {
      setLoading(false);
    }
  }, [requestReport]);

  useEffect(() => {
    let active = true;
    requestReport(emptyFilters)
      .then((data) => {
        if (active) {
          setReport(data);
          setError("");
        }
      })
      .catch((caught: unknown) => {
        if (active) setError(caught instanceof Error ? caught.message : "Unable to load damage report.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [requestReport]);

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const from = filters.from ? new Date(filters.from).getTime() : 0;
    const to = filters.to ? new Date(filters.to).getTime() : 0;
    if ((filters.from && !Number.isFinite(from)) || (filters.to && !Number.isFinite(to))) {
      setError("Enter valid date filters.");
      return;
    }
    if (from && to && from > to) {
      setError("The start date must be before the end date.");
      return;
    }
    setAppliedFilters(filters);
    void loadReport(filters);
  }

  const csvHref = `/api/reports/damages?${buildParams(appliedFilters, undefined, true)}`;

  return (
    <div className="space-y-6">
      <ReportNavigation activeHref="/reports/damages" />
      <PageHeader
        actions={<a className="inline-flex h-10 items-center justify-center rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50" href={csvHref}>Export filtered CSV</a>}
        description="Review recorded damage movements, quantities, locations, and reasons."
        title="Damage report"
      />

      <form className="grid gap-4 rounded-2xl border border-[var(--app-line)] bg-white p-5 shadow-sm sm:grid-cols-2 xl:grid-cols-3" onSubmit={applyFilters}>
        <label className="text-[13px] font-medium text-slate-600">Damaged from<input className={fieldClass} onChange={(event) => setFilters({ ...filters, from: event.target.value })} type="datetime-local" value={filters.from} /></label>
        <label className="text-[13px] font-medium text-slate-600">Damaged to<input className={fieldClass} onChange={(event) => setFilters({ ...filters, to: event.target.value })} type="datetime-local" value={filters.to} /></label>
        <label className="text-[13px] font-medium text-slate-600">Product or SKU contains<input className={fieldClass} maxLength={100} onChange={(event) => setFilters({ ...filters, productSearch: event.target.value })} placeholder="Product name or SKU" value={filters.productSearch} /></label>
        <label className="text-[13px] font-medium text-slate-600">Warehouse contains<input className={fieldClass} maxLength={100} onChange={(event) => setFilters({ ...filters, warehouseSearch: event.target.value })} placeholder="Warehouse name" value={filters.warehouseSearch} /></label>
        <label className="text-[13px] font-medium text-slate-600">Branch contains<input className={fieldClass} maxLength={100} onChange={(event) => setFilters({ ...filters, branchSearch: event.target.value })} placeholder="Branch name" value={filters.branchSearch} /></label>
        <div className="flex items-end gap-2"><button className="h-11 rounded-xl bg-[var(--app-brand-strong)] px-4 text-sm font-semibold text-white disabled:opacity-60" disabled={loading} type="submit">Apply filters</button><button className="h-11 rounded-xl px-3 text-sm font-semibold text-slate-600 hover:bg-slate-100 disabled:opacity-60" disabled={loading} onClick={() => { setFilters(emptyFilters); setAppliedFilters(emptyFilters); void loadReport(emptyFilters); }} type="button">Reset</button></div>
      </form>

      {error && <InlineFeedback kind="error">{error}</InlineFeedback>}
      {loading ? (
        <StatePanel description="Loading authorized damage history." loading title="Generating damage report" />
      ) : report ? (
        <>
          <section className="grid gap-4 sm:grid-cols-2">
            <article className="rounded-2xl border border-[var(--app-line)] bg-white p-5 shadow-sm"><p className="text-[13px] font-medium text-slate-500">Damage records</p><p className="mt-2 text-2xl font-semibold text-slate-900">{report.summary.damageCount}</p></article>
            <article className="rounded-2xl border border-[var(--app-line)] bg-white p-5 shadow-sm"><p className="text-[13px] font-medium text-slate-500">Damaged quantity</p><p className="mt-2 text-2xl font-semibold text-slate-900">{report.summary.damagedQuantity}</p></article>
          </section>
          <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800" role="status">Damage status is not tracked by the current data model; this report shows recorded damage movements and reasons.</div>
          <section className="rounded-2xl border border-[var(--app-line)] bg-white p-5 shadow-sm">
            <h2 className="text-sm font-semibold text-slate-900">Reason summary</h2>
            <div className="mt-3 flex flex-wrap gap-3">{report.summary.reasonCounts.length ? report.summary.reasonCounts.map((item) => <span className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700" key={item.reason}>{item.reason}: <strong>{item.count} records · {item.damagedQuantity}</strong></span>) : <p className="text-sm text-slate-500">No recorded damage reasons match these filters.</p>}</div>
          </section>
          <section className="overflow-hidden rounded-2xl border border-[var(--app-line)] bg-white shadow-sm">
            <div className="border-b border-slate-100 px-5 py-4"><h2 className="text-sm font-semibold text-slate-900">Damage history</h2><p className="mt-1 text-xs text-slate-500">{report.pagination.total} records match these filters</p></div>
            <div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left text-sm"><thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500"><tr><th className="px-5 py-3">Product</th><th className="px-5 py-3">Damaged quantity</th><th className="px-5 py-3">Warehouse / branch</th><th className="px-5 py-3">Reason</th><th className="px-5 py-3">Recorded by</th><th className="px-5 py-3">Date</th></tr></thead><tbody className="divide-y divide-slate-100">{report.data.length ? report.data.map((movement) => <tr key={movement.id}><td className="px-5 py-4 font-medium">{movement.productName}<p className="mt-1 font-mono text-xs text-slate-500">{movement.sku}</p></td><td className="px-5 py-4 tabular-nums">{movement.damagedQuantity} {movement.unit}</td><td className="px-5 py-4">{movement.warehouseName}<p className="mt-1 text-xs text-slate-500">{movement.branchName}</p></td><td className="px-5 py-4">{movement.reason || "Not recorded"}</td><td className="px-5 py-4">{movement.actor?.name || "System"}</td><td className="px-5 py-4 text-xs">{new Date(movement.createdAt).toLocaleString()}</td></tr>) : <tr><td className="px-5 py-8 text-center text-sm text-slate-500" colSpan={6}>No damage records match these filters.</td></tr>}</tbody></table></div>
            <PaginationControls disabled={loading} limit={report.pagination.limit} onPageChange={(page) => void loadReport(appliedFilters, page)} page={report.pagination.page} total={report.pagination.total} totalPages={report.pagination.totalPages} />
          </section>
        </>
      ) : (
        <StatePanel action={<button className="h-9 rounded-lg border border-slate-200 px-3 text-xs font-semibold" onClick={() => void loadReport(appliedFilters)} type="button">Try again</button>} description="Check the report service and try again." title="Damage report could not be generated" />
      )}
    </div>
  );
}
