"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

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
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const requestEntries = useCallback(async () => {
    const response = await fetch(`/api/inventory/movements?type=${type}&limit=100`);
    const result = await response.json();
    if (!response.ok || !result.success) throw new Error(result.message || `Unable to load ${title.toLowerCase()}.`);
    return result.data as Entry[];
  }, [title, type]);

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
    setEntries(await requestEntries());
    setError("");
  }, [requestEntries]);

  useEffect(() => {
    let active = true;
    Promise.all([
      requestEntries(),
      canWrite ? requestOptions() : Promise.resolve({ products: [] as Option[], warehouses: [] as Option[] }),
    ])
      .then(([data, options]) => {
        if (active) {
          setEntries(data);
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

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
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
      await refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : `Unable to record ${title.toLowerCase()}.`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><h2 className="text-base font-semibold text-slate-900">{title}</h2><p className="mt-1 text-sm text-slate-500">Each record is posted to stock movement history and applied to the warehouse balance transactionally.</p></section>
      {error && <p className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700" role="alert">{error}</p>}
      {message && <p className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800" role="status">{message}</p>}
      {canWrite && <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-sm font-semibold text-slate-900">Record {title.toLowerCase().replace(/s$/, "")}</h2>
        <form className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-5" onSubmit={submit}>
          <label className="text-xs font-medium text-slate-700">Product<select className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm" onChange={(event) => setForm({ ...form, productId: event.target.value })} required value={form.productId}><option value="">Select product</option>{products.map((item) => <option key={item.id} value={item.id}>{item.sku} — {item.name}</option>)}</select></label>
          <label className="text-xs font-medium text-slate-700">Warehouse<select className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm" onChange={(event) => setForm({ ...form, warehouseId: event.target.value })} required value={form.warehouseId}><option value="">Select warehouse</option>{warehouses.map((item) => <option key={item.id} value={item.id}>{item.name}{item.branch ? ` — ${item.branch.name}` : ""}</option>)}</select></label>
          <label className="text-xs font-medium text-slate-700">Quantity<input className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm" inputMode="decimal" onChange={(event) => setForm({ ...form, quantity: event.target.value })} required value={form.quantity} /></label>
          <label className="text-xs font-medium text-slate-700">Reason<input className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm" maxLength={500} onChange={(event) => setForm({ ...form, reason: event.target.value })} required value={form.reason} /></label>
          <label className="text-xs font-medium text-slate-700">Reference (optional)<input className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm" maxLength={128} onChange={(event) => setForm({ ...form, reference: event.target.value })} value={form.reference} /></label>
          <button className="h-10 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60 sm:col-span-2 xl:col-span-5" disabled={saving || !products.length || !warehouses.length} type="submit">{saving ? "Recording..." : `Record ${title.toLowerCase().replace(/s$/, "")}`}</button>
        </form>
      </section>}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-4"><h2 className="text-sm font-semibold text-slate-900">{title} history</h2></div>
        {loading ? <p className="p-6 text-sm text-slate-500">Loading movement history...</p> : entries.length ? <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-5 py-3">Product</th><th className="px-5 py-3">Warehouse</th><th className="px-5 py-3">Quantity</th><th className="px-5 py-3">Reason / reference</th><th className="px-5 py-3">Recorded</th></tr></thead><tbody className="divide-y divide-slate-100">{entries.map((entry) => <tr key={entry.id}><td className="px-5 py-4"><p className="font-medium text-slate-900">{entry.inventory.product.name}</p><p className="mt-1 text-xs text-slate-500">{entry.inventory.product.sku}</p></td><td className="px-5 py-4 text-slate-600">{entry.inventory.warehouse.name}, {entry.inventory.warehouse.branch.name}</td><td className="px-5 py-4 font-medium text-slate-800">{entry.quantityDelta}</td><td className="px-5 py-4 text-slate-600">{entry.reason || "—"}{entry.reference && <span className="mt-1 block text-xs text-slate-400">{entry.reference}</span>}</td><td className="px-5 py-4 text-xs text-slate-500">{new Date(entry.createdAt).toLocaleString()}</td></tr>)}</tbody></table></div> : <p className="p-10 text-center text-sm text-slate-500">No {title.toLowerCase()} have been recorded.</p>}
      </section>
    </div>
  );
}
