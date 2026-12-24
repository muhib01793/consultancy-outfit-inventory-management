"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

type Transfer = {
  id: string;
  reference: string;
  status: string;
  reason: string;
  sourceWarehouse: { id: string; name: string; branch: { name: string } };
  destinationWarehouse: { id: string; name: string; branch: { name: string } };
  items: Array<{
    productId: string;
    requestedQuantity: string;
    shippedQuantity: string;
    receivedQuantity: string;
    product: { sku: string; name: string; unit: string };
  }>;
};
type Option = { id: string; name: string; sku?: string; branch?: { name: string } };

export default function TransfersPage({
  canWrite,
  canApprove,
  canDispatch,
  canReceive,
}: {
  canWrite: boolean;
  canApprove: boolean;
  canDispatch: boolean;
  canReceive: boolean;
}) {
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [warehouses, setWarehouses] = useState<Option[]>([]);
  const [products, setProducts] = useState<Option[]>([]);
  const [form, setForm] = useState({
    sourceWarehouseId: "",
    destinationWarehouseId: "",
    reason: "",
  });
  const [lineItems, setLineItems] = useState([{ productId: "", quantity: "" }]);
  const [receiveQuantities, setReceiveQuantities] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const requestTransfers = useCallback(async () => {
    const response = await fetch("/api/transfers?limit=100");
    const result = await response.json();
    if (!response.ok || !result.success) throw new Error(result.message || "Unable to load transfers.");
    return result.data as Transfer[];
  }, []);

  const requestOptions = useCallback(async () => {
    const [warehouseResponse, productResponse] = await Promise.all([
      fetch("/api/warehouses?limit=100&isActive=true"),
      fetch("/api/products?limit=100&isActive=true"),
    ]);
    const [warehouseResult, productResult] = await Promise.all([
      warehouseResponse.json(), productResponse.json(),
    ]);
    if (!warehouseResponse.ok || !warehouseResult.success) {
      throw new Error(warehouseResult.message || "Unable to load warehouses.");
    }
    if (!productResponse.ok || !productResult.success) {
      throw new Error(productResult.message || "Unable to load products.");
    }
    return {
      warehouses: warehouseResult.data as Option[],
      products: productResult.data as Option[],
    };
  }, []);

  const refresh = useCallback(async () => {
    setTransfers(await requestTransfers());
    setError("");
  }, [requestTransfers]);

  useEffect(() => {
    let active = true;
    Promise.all([requestTransfers(), canWrite ? requestOptions() : Promise.resolve(null)])
      .then(([data, options]) => {
        if (!active) return;
        setTransfers(data);
        if (options) {
          setWarehouses(options.warehouses);
          setProducts(options.products);
        }
      })
      .catch((caught: unknown) => {
        if (active) setError(caught instanceof Error ? caught.message : "Unable to load transfers.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [canWrite, requestOptions, requestTransfers]);

  async function createTransfer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/transfers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceWarehouseId: form.sourceWarehouseId,
          destinationWarehouseId: form.destinationWarehouseId,
          reason: form.reason,
          items: lineItems,
        }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Unable to create transfer.");
      setMessage(result.message);
      setForm({ ...form, reason: "" });
      setLineItems([{ productId: "", quantity: "" }]);
      await refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to create transfer.");
    } finally {
      setSaving(false);
    }
  }

  async function runAction(transferId: string, action: "approve" | "dispatch") {
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/transfers/${transferId}/${action}`, {
        method: "POST",
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Transfer action failed.");
      setMessage(result.message);
      await refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Transfer action failed.");
    }
  }

  async function receiveItem(transfer: Transfer, productId: string) {
    const quantity = receiveQuantities[`${transfer.id}:${productId}`];
    if (!quantity) return;
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/transfers/${transfer.id}/receive`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": globalThis.crypto.randomUUID(),
        },
        body: JSON.stringify({ items: [{ productId, quantity }] }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Unable to receive transfer.");
      setMessage(result.message);
      setReceiveQuantities((current) => ({ ...current, [`${transfer.id}:${productId}`]: "" }));
      await refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to receive transfer.");
    }
  }

  function updateLineItem(index: number, key: "productId" | "quantity", value: string) {
    setLineItems((current) => current.map((item, itemIndex) =>
      itemIndex === index ? { ...item, [key]: value } : item,
    ));
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><h2 className="text-base font-semibold text-slate-900">Stock transfers</h2><p className="mt-1 text-sm text-slate-500">Request, approve, dispatch, and receive stock between assigned warehouses.</p></section>
      {error && <p className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700" role="alert">{error}</p>}
      {message && <p className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800" role="status">{message}</p>}
      <div className={`grid gap-6 ${canWrite ? "xl:grid-cols-[minmax(0,1.6fr)_minmax(19rem,0.8fr)]" : ""}`}>
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 px-5 py-4"><h2 className="text-sm font-semibold text-slate-900">Transfers</h2></div>
          {loading ? <p className="p-6 text-sm text-slate-500">Loading transfers...</p> : transfers.length ? <div className="divide-y divide-slate-100">{transfers.map((transfer) => <article className="p-5" key={transfer.id}>
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start"><div><p className="font-semibold text-slate-900">{transfer.reference}</p><p className="mt-1 text-xs text-slate-500">{transfer.sourceWarehouse.name}, {transfer.sourceWarehouse.branch.name} → {transfer.destinationWarehouse.name}, {transfer.destinationWarehouse.branch.name}</p><p className="mt-1 text-xs text-slate-500">{transfer.reason}</p></div><span className="w-fit rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">{transfer.status.toLowerCase().replaceAll("_", " ")}</span></div>
            <div className="mt-4 space-y-3">{transfer.items.map((item) => <div className="flex flex-col justify-between gap-2 rounded-xl bg-slate-50 p-3 sm:flex-row sm:items-center" key={item.productId}><div><p className="text-sm font-medium text-slate-800">{item.product.name} <span className="text-xs text-slate-500">({item.product.sku})</span></p><p className="mt-1 text-xs text-slate-500">Requested {item.requestedQuantity} · Dispatched {item.shippedQuantity} · Received {item.receivedQuantity} {item.product.unit}</p></div>{canReceive && (transfer.status === "IN_TRANSIT" || transfer.status === "PARTIALLY_RECEIVED") && <div className="flex gap-2"><input aria-label={`Receive quantity for ${item.product.name}`} className="h-9 w-24 rounded-lg border border-slate-200 px-2 text-sm" inputMode="decimal" onChange={(event) => setReceiveQuantities((current) => ({ ...current, [`${transfer.id}:${item.productId}`]: event.target.value }))} placeholder="Qty" value={receiveQuantities[`${transfer.id}:${item.productId}`] ?? ""} /><button className="rounded-lg bg-emerald-700 px-3 text-xs font-semibold text-white hover:bg-emerald-800" onClick={() => void receiveItem(transfer, item.productId)} type="button">Receive</button></div>}</div>)}</div>
            <div className="mt-4 flex flex-wrap gap-2">{canApprove && transfer.status === "REQUESTED" && <button className="rounded-lg border border-emerald-200 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-50" onClick={() => void runAction(transfer.id, "approve")} type="button">Approve</button>}{canDispatch && transfer.status === "APPROVED" && <button className="rounded-lg border border-emerald-200 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-50" onClick={() => void runAction(transfer.id, "dispatch")} type="button">Dispatch</button>}</div>
          </article>)}</div> : <p className="p-10 text-center text-sm text-slate-500">No transfer requests yet.</p>}
        </section>

        {canWrite && <section className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-900">Request a transfer</h2>
          <form className="mt-4 space-y-3.5" onSubmit={createTransfer}>
            <label className="block text-xs font-medium text-slate-700">From warehouse<select className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm" onChange={(event) => setForm({ ...form, sourceWarehouseId: event.target.value })} required value={form.sourceWarehouseId}><option value="">Select source</option>{warehouses.map((item) => <option key={item.id} value={item.id}>{item.name}{item.branch ? ` — ${item.branch.name}` : ""}</option>)}</select></label>
            <label className="block text-xs font-medium text-slate-700">To warehouse<select className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm" onChange={(event) => setForm({ ...form, destinationWarehouseId: event.target.value })} required value={form.destinationWarehouseId}><option value="">Select destination</option>{warehouses.filter((item) => item.id !== form.sourceWarehouseId).map((item) => <option key={item.id} value={item.id}>{item.name}{item.branch ? ` — ${item.branch.name}` : ""}</option>)}</select></label>
            <div className="space-y-3">
              {lineItems.map((item, index) => <div className="rounded-xl border border-slate-200 p-3" key={index}>
                <div className="mb-3 flex items-center justify-between"><p className="text-xs font-semibold text-slate-700">Line item {index + 1}</p>{lineItems.length > 1 && <button className="text-xs font-medium text-rose-600" onClick={() => setLineItems((current) => current.filter((_, itemIndex) => itemIndex !== index))} type="button">Remove</button>}</div>
                <label className="block text-xs font-medium text-slate-700">Product<select className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm" onChange={(event) => updateLineItem(index, "productId", event.target.value)} required value={item.productId}><option value="">Select product</option>{products.map((product) => <option disabled={lineItems.some((selected, selectedIndex) => selectedIndex !== index && selected.productId === product.id)} key={product.id} value={product.id}>{product.sku} — {product.name}</option>)}</select></label>
                <label className="mt-3 block text-xs font-medium text-slate-700">Quantity<input className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm" inputMode="decimal" onChange={(event) => updateLineItem(index, "quantity", event.target.value)} required value={item.quantity} /></label>
              </div>)}
              {lineItems.length < 100 && <button className="text-xs font-semibold text-emerald-700 hover:text-emerald-900" onClick={() => setLineItems((current) => [...current, { productId: "", quantity: "" }])} type="button">+ Add another product</button>}
            </div>
            <label className="block text-xs font-medium text-slate-700">Reason<input className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm" maxLength={500} onChange={(event) => setForm({ ...form, reason: event.target.value })} required value={form.reason} /></label>
            <button className="h-10 w-full rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60" disabled={saving || !products.length || warehouses.length < 2} type="submit">{saving ? "Creating..." : "Create transfer request"}</button>
          </form>
        </section>}
      </div>
    </div>
  );
}
