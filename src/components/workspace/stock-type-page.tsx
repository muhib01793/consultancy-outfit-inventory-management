"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  ConfirmationDialog,
  InlineFeedback,
  PageHeader,
  PaginationControls,
  StatePanel,
  StatusBadge,
} from "@/components/workspace/workspace-ui";

type StockType = "RETURN" | "DAMAGE";
type Option = { id: string; name: string; sku?: string; branch?: { name: string } };
type Entry = {
  id: string;
  quantityDelta: string;
  reason: string | null;
  reference: string | null;
  createdAt: string;
  inventory: {
    product: { name: string; sku: string };
    warehouse: { name: string; branch: { name: string } };
  };
};
type MovementPagination = { page: number; limit: number; total: number; totalPages: number };

export default function StockTypePage({
  type,
  title,
  canWrite,
}: {
  type: StockType;
  title: string;
  canWrite: boolean;
}) {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [products, setProducts] = useState<Option[]>([]);
  const [warehouses, setWarehouses] = useState<Option[]>([]);
  const [form, setForm] = useState({ productId: "", warehouseId: "", quantity: "", reason: "", reference: "" });
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [pagination, setPagination] = useState<MovementPagination>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0,
  });
  const [isConfirming, setIsConfirming] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const requestEntries = useCallback(async (
    start = "",
    end = "",
    page = 1,
  ): Promise<{ data: Entry[]; pagination: MovementPagination }> => {
    const params = new URLSearchParams({
      type,
      limit: "20",
      page: String(page),
    });
    if (start) params.set("from", new Date(start).toISOString());
    if (end) params.set("to", new Date(end).toISOString());
    const response = await fetch(`/api/inventory/movements?${params.toString()}`);
    const result = await response.json();
    if (!response.ok || !result.success) throw new Error(result.message || `Unable to load ${title.toLowerCase()}.`);
    if (!result.pagination) throw new Error(`The ${title.toLowerCase()} response is missing pagination data.`);
    return { data: result.data as Entry[], pagination: result.pagination };
  }, [title, type]);

  const loadEntries = useCallback(async (
    start = from,
    end = to,
    page = 1,
  ) => {
    setLoading(true);
    try {
      let result = await requestEntries(start, end, page);
      if (result.pagination.totalPages > 0 && page > result.pagination.totalPages) {
        result = await requestEntries(start, end, result.pagination.totalPages);
      }
      setEntries(result.data);
      setPagination(result.pagination);
      setError("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : `Unable to load ${title.toLowerCase()}.`);
    } finally {
      setLoading(false);
    }
  }, [from, requestEntries, title, to]);

  const requestOptions = useCallback(async () => {
    const [productResponse, warehouseResponse] = await Promise.all([
      fetch("/api/products?limit=100&isActive=true"),
      fetch("/api/warehouses?limit=100&isActive=true"),
    ]);
    const [productResult, warehouseResult] = await Promise.all([productResponse.json(), warehouseResponse.json()]);
    if (!productResponse.ok || !productResult.success) throw new Error(productResult.message || "Unable to load products.");
    if (!warehouseResponse.ok || !warehouseResult.success) throw new Error(warehouseResult.message || "Unable to load warehouses.");
    return { products: productResult.data as Option[], warehouses: warehouseResult.data as Option[] };
  }, []);

  const refresh = useCallback(async () => {
    await loadEntries(from, to, pagination.page);
  }, [from, loadEntries, pagination.page, to]);

  useEffect(() => {
    let active = true;
    Promise.all([
      requestEntries(),
      canWrite ? requestOptions() : Promise.resolve({ products: [] as Option[], warehouses: [] as Option[] }),
    ])
      .then(([result, options]) => {
        if (active) {
          setEntries(result.data);
          setPagination(result.pagination);
          setProducts(options.products);
          setWarehouses(options.warehouses);
        }
      })
      .catch((caught: unknown) => {
        if (active) setError(caught instanceof Error ? caught.message : `Unable to load ${title.toLowerCase()}.`);
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [canWrite, requestEntries, requestOptions, title]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsConfirming(true);
  }

  async function confirmSubmit() {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/inventory/movements", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": globalThis.crypto.randomUUID(),
        },
        body: JSON.stringify({
          ...form,
          type,
          reference: form.reference || undefined,
        }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || `Unable to record ${title.toLowerCase()}.`);
      setMessage(result.message);
      setForm({ productId: "", warehouseId: "", quantity: "", reason: "", reference: "" });
      setIsConfirming(false);
      await refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : `Unable to record ${title.toLowerCase()}.`);
      setIsConfirming(false);
    } finally {
      setSaving(false);
    }
  }

  async function applyDateRange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (from && to && new Date(from) > new Date(to)) {
      setError("The start date must be before the end date.");
      return;
    }
    await loadEntries(from, to, 1);
  }

  async function clearDateRange() {
    setFrom("");
    setTo("");
    await loadEntries("", "", 1);
  }

  const inputClass =
    "mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 shadow-sm outline-none transition focus:border-[var(--app-brand)] focus:ring-4 focus:ring-emerald-500/10";
  const selectedProduct = products.find((item) => item.id === form.productId);
  const selectedWarehouse = warehouses.find((item) => item.id === form.warehouseId);

  return (
    <div className="space-y-6">
      <PageHeader
        actions={
          <form
            className="grid w-full gap-2 sm:w-auto sm:grid-cols-[minmax(10rem,1fr)_minmax(10rem,1fr)_auto]"
            onSubmit={applyDateRange}
          >
            <label className="text-xs font-medium text-slate-600">
              From
              <input className="mt-1 block h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm shadow-sm outline-none focus:border-[var(--app-brand)] focus:ring-4 focus:ring-emerald-500/10" onChange={(event) => setFrom(event.target.value)} type="datetime-local" value={from} />
            </label>
            <label className="text-xs font-medium text-slate-600">
              To
              <input className="mt-1 block h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm shadow-sm outline-none focus:border-[var(--app-brand)] focus:ring-4 focus:ring-emerald-500/10" onChange={(event) => setTo(event.target.value)} type="datetime-local" value={to} />
            </label>
            <div className="flex items-end gap-2">
              <button className="h-10 rounded-xl bg-[var(--app-brand-strong)] px-4 text-sm font-semibold text-white transition hover:bg-emerald-900 disabled:opacity-60" disabled={loading} type="submit">
                Apply
              </button>
              {(from || to) && (
                <button className="h-10 rounded-xl px-3 text-xs font-semibold text-slate-600 transition hover:bg-slate-100" disabled={loading} onClick={() => void clearDateRange()} type="button">
                  Clear
                </button>
              )}
            </div>
          </form>
        }
        description={`Review ${title.toLowerCase()} posted to movement history and applied to warehouse balances.`}
        title={`${title} history`}
      />

      {error && <InlineFeedback kind="error">{error}</InlineFeedback>}
      {message && <InlineFeedback kind="success">{message}</InlineFeedback>}

      {canWrite && (
        <section className="rounded-2xl border border-[var(--app-line)] bg-white p-5 shadow-sm sm:p-6">
          <h2 className="text-base font-semibold text-slate-900">
            Record {type === "RETURN" ? "a return" : "a damage"}
          </h2>
          <p className="mt-1.5 text-sm leading-5 text-slate-500">
            This entry is permanent in the stock movement ledger.
          </p>
          <form className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3" onSubmit={submit}>
            <label className="block text-[13px] font-medium text-slate-700">
              Product
              <select className={inputClass} onChange={(event) => setForm({ ...form, productId: event.target.value })} required value={form.productId}>
                <option value="">Select product</option>
                {products.map((item) => <option key={item.id} value={item.id}>{item.sku} — {item.name}</option>)}
              </select>
            </label>
            <label className="block text-[13px] font-medium text-slate-700">
              Warehouse
              <select className={inputClass} onChange={(event) => setForm({ ...form, warehouseId: event.target.value })} required value={form.warehouseId}>
                <option value="">Select warehouse</option>
                {warehouses.map((item) => <option key={item.id} value={item.id}>{item.name}{item.branch ? ` — ${item.branch.name}` : ""}</option>)}
              </select>
            </label>
            <label className="block text-[13px] font-medium text-slate-700">
              Quantity
              <input className={inputClass} inputMode="decimal" onChange={(event) => setForm({ ...form, quantity: event.target.value })} required value={form.quantity} />
            </label>
            <label className="block text-[13px] font-medium text-slate-700">
              Reason
              <input className={inputClass} maxLength={500} onChange={(event) => setForm({ ...form, reason: event.target.value })} required value={form.reason} />
            </label>
            <label className="block text-[13px] font-medium text-slate-700">
              Reference <span className="font-normal text-slate-400">(optional)</span>
              <input className={inputClass} maxLength={128} onChange={(event) => setForm({ ...form, reference: event.target.value })} value={form.reference} />
            </label>
            <div className="flex flex-col justify-end gap-2">
              <button className="h-11 w-full rounded-xl bg-[var(--app-brand-strong)] px-4 text-sm font-semibold text-white transition hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-50" disabled={saving || !products.length || !warehouses.length} type="submit">
                Review {type === "RETURN" ? "return" : "damage"}
              </button>
              {(!products.length || !warehouses.length) && (
                <p className="text-xs text-slate-500">An active product and warehouse are required.</p>
              )}
            </div>
          </form>
        </section>
      )}

      <section className="overflow-hidden rounded-2xl border border-[var(--app-line)] bg-white shadow-sm">
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">{title} records</h2>
            <p className="mt-1 text-xs text-slate-500">
              {pagination.total} {pagination.total === 1 ? "movement" : "movements"}
            </p>
          </div>
        </div>
        {loading ? (
          <StatePanel description={`Loading ${title.toLowerCase()} movement history.`} loading title={`Loading ${title.toLowerCase()}`} />
        ) : entries.length === 0 ? (
          <StatePanel
            action={error ? (
              <button className="h-9 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50" onClick={() => void loadEntries(from, to, pagination.page)} type="button">
                Try again
              </button>
            ) : undefined}
            description={
              error
                ? "Check the connection and retry, or change the date range."
                : from || to
                  ? "There are no matching movements in this date range."
                  : `Recorded ${title.toLowerCase()} will appear here.`
            }
            title={error ? "History could not be loaded" : from || to ? "No movements in this range" : `No ${title.toLowerCase()} recorded`}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead className="bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3.5 sm:px-6">Product</th>
                  <th className="px-5 py-3.5">Warehouse</th>
                  <th className="px-5 py-3.5">Quantity</th>
                  <th className="px-5 py-3.5">Reason / reference</th>
                  <th className="px-5 py-3.5">Recorded</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {entries.map((entry) => (
                  <tr className="transition-colors hover:bg-slate-50/70" key={entry.id}>
                    <td className="px-5 py-4 sm:px-6">
                      <p className="font-semibold text-slate-900">{entry.inventory.product.name}</p>
                      <p className="mt-1 font-mono text-xs text-slate-500">{entry.inventory.product.sku}</p>
                    </td>
                    <td className="px-5 py-4 text-[13px] text-slate-600">
                      <p>{entry.inventory.warehouse.name}</p>
                      <p className="mt-1 text-xs text-slate-400">{entry.inventory.warehouse.branch.name}</p>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex flex-col items-start gap-1.5">
                        <StatusBadge tone={type === "RETURN" ? "success" : "danger"}>
                          {type === "RETURN" ? "Return" : "Damage"}
                        </StatusBadge>
                        <span className="font-semibold tabular-nums text-slate-800">{entry.quantityDelta}</span>
                      </div>
                    </td>
                    <td className="max-w-64 px-5 py-4 text-[13px] text-slate-600">
                      <p className="line-clamp-2">{entry.reason || "—"}</p>
                      {entry.reference && <p className="mt-1 font-mono text-xs text-slate-400">{entry.reference}</p>}
                    </td>
                    <td className="whitespace-nowrap px-5 py-4 text-xs text-slate-500">
                      {new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" }).format(new Date(entry.createdAt))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <PaginationControls
          disabled={loading}
          limit={pagination.limit}
          onPageChange={(page) => void loadEntries(from, to, page)}
          page={pagination.page}
          total={pagination.total}
          totalPages={pagination.totalPages}
        />
      </section>

      {isConfirming && (
        <ConfirmationDialog
          busy={saving}
          confirmLabel={`Record ${type === "RETURN" ? "return" : "damage"}`}
          destructive={type === "DAMAGE"}
          description={`Record ${form.quantity} units of ${selectedProduct?.name ?? "the selected product"} at ${selectedWarehouse?.name ?? "the selected warehouse"} as a ${type.toLowerCase()}? This will ${type === "RETURN" ? "increase" : "reduce"} the recorded stock balance.`}
          onCancel={() => setIsConfirming(false)}
          onConfirm={() => void confirmSubmit()}
          title={`Confirm ${type === "RETURN" ? "return" : "damage"}`}
        />
      )}
    </div>
  );
}
