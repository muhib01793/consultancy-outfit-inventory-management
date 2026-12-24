"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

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

export default function ReportsPage() {
  const [report, setReport] = useState<Report | null>(null);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [range, setRange] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const requestReport = useCallback(async (filter = ""): Promise<Report> => {
    const response = await fetch(`/api/reports/inventory?limit=100${filter}`);
    const result = await response.json();
    if (!response.ok || !result.success) throw new Error(result.message || "Unable to load report.");
    return result.data;
  }, []);

  const loadReport = useCallback(async (filter = "") => {
    try {
      setReport(await requestReport(filter));
      setError("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load report.");
    } finally {
      setLoading(false);
    }
  }, [requestReport]);

  useEffect(() => {
    let active = true;
    requestReport()
      .then((data) => { if (active) setReport(data); })
      .catch((caught: unknown) => {
        if (active) setError(caught instanceof Error ? caught.message : "Unable to load report.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [requestReport]);

  function applyRange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params = new URLSearchParams();
    if (from) params.set("from", localDateTime(from));
    if (to) params.set("to", localDateTime(to));
    const query = params.toString();
    setRange(query ? `&${query}` : "");
    void loadReport(query ? `&${query}` : "");
  }

  const csvHref = `/api/reports/inventory?limit=500&format=csv${range}`;

  return (
    <div className="space-y-6">
      <section className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Inventory analytics</h2>
          <p className="mt-1 text-sm text-slate-500">Current stock position and movement totals from the inventory ledger.</p>
        </div>
        <a className="inline-flex h-10 items-center justify-center rounded-lg border border-slate-200 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50" href={csvHref}>Export inventory CSV</a>
      </section>

      <form className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm" onSubmit={applyRange}>
        <label className="text-xs font-medium text-slate-600">Movements from<input className="mt-1.5 block h-10 rounded-lg border border-slate-200 px-3 text-sm" onChange={(event) => setFrom(event.target.value)} type="datetime-local" value={from} /></label>
        <label className="text-xs font-medium text-slate-600">Movements to<input className="mt-1.5 block h-10 rounded-lg border border-slate-200 px-3 text-sm" onChange={(event) => setTo(event.target.value)} type="datetime-local" value={to} /></label>
        <button className="h-10 rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-700" type="submit">Apply date range</button>
        {(from || to) && <button className="h-10 rounded-lg px-3 text-sm font-medium text-slate-600 hover:bg-slate-100" onClick={() => { setFrom(""); setTo(""); setRange(""); void loadReport(); }} type="button">Clear</button>}
      </form>

      {error && <p className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700" role="alert">{error}</p>}
      {loading ? <p className="rounded-xl border border-slate-200 bg-white p-8 text-sm text-slate-500">Loading inventory report...</p> : report && <>
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[
            ["Total stock quantity", report.summary.totalStockQuantity],
            ["Inventory records", report.summary.inventoryRecordCount],
            ["Distinct products", report.summary.distinctProductCount],
            ["Movements in period", report.summary.movementCount],
          ].map(([label, value]) => <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm" key={label}><p className="text-sm text-slate-500">{label}</p><p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">{value}</p></article>)}
        </section>
        <div className="grid gap-6 xl:grid-cols-2">
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-100 px-5 py-4"><h2 className="text-sm font-semibold text-slate-900">Stock by warehouse</h2></div>
            <div className="divide-y divide-slate-100">
              {report.byWarehouse.length ? report.byWarehouse.map((row) => <div className="flex items-center justify-between gap-4 px-5 py-4" key={row.warehouseId}><div><p className="text-sm font-medium text-slate-900">{row.warehouseName}</p><p className="mt-1 text-xs text-slate-500">{row.branchName} · {row.productCount} product records</p></div><p className="text-sm font-semibold text-slate-800">{row.stockQuantity}</p></div>) : <p className="px-5 py-8 text-sm text-slate-500">No inventory records yet.</p>}
            </div>
          </section>
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-100 px-5 py-4"><h2 className="text-sm font-semibold text-slate-900">Movement summary</h2></div>
            <div className="divide-y divide-slate-100">
              {report.movementSummary.length ? report.movementSummary.map((row) => <div className="flex items-center justify-between gap-4 px-5 py-4" key={row.type}><p className="text-sm text-slate-700">{row.label}</p><div className="text-right"><p className="text-sm font-semibold text-slate-900">{row.count} events</p><p className="mt-1 text-xs text-slate-500">Net {row.netQuantityDelta}</p></div></div>) : <p className="px-5 py-8 text-sm text-slate-500">No movements for the selected period.</p>}
            </div>
          </section>
        </div>
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 px-5 py-4"><h2 className="text-sm font-semibold text-slate-900">Inventory snapshot</h2></div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-5 py-3">Product</th><th className="px-5 py-3">Location</th><th className="px-5 py-3">Quantity</th><th className="px-5 py-3">Reorder level</th><th className="px-5 py-3">Status</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {report.inventory.data.length ? report.inventory.data.map((row) => <tr key={`${row.sku}-${row.warehouseName}`}><td className="px-5 py-4"><p className="font-medium text-slate-900">{row.productName}</p><p className="mt-1 text-xs text-slate-500">{row.sku}</p></td><td className="px-5 py-4 text-slate-600">{row.warehouseName}, {row.branchName}</td><td className="px-5 py-4 font-medium text-slate-800">{row.quantity} {row.unit}</td><td className="px-5 py-4 text-slate-600">{row.reorderLevel}</td><td className="px-5 py-4 text-xs font-medium text-slate-600">{row.status.replaceAll("_", " ")}</td></tr>) : <tr><td className="px-5 py-8 text-center text-slate-500" colSpan={5}>No inventory records to display.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      </>}
    </div>
  );
}
