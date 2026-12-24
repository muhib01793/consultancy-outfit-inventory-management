"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

type PurchaseOrder = {
  id: string;
  reference: string;
  status: string;
  createdAt: string;
  supplier: { id: string; name: string };
  warehouse: { id: string; name: string; branch: { name: string } };
  items: Array<{
    productId: string;
    orderedQuantity: string;
    receivedQuantity: string;
    unitCost: string;
    product: { sku: string; name: string; unit: string };
  }>;
};
type Option = { id: string; name: string; sku?: string; branch?: { name: string } };

export default function PurchasesPage({
  canWrite,
  canReceive,
}: {
  canWrite: boolean;
  canReceive: boolean;
}) {
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [suppliers, setSuppliers] = useState<Option[]>([]);
  const [warehouses, setWarehouses] = useState<Option[]>([]);
  const [products, setProducts] = useState<Option[]>([]);
  const [form, setForm] = useState({
    supplierId: "",
    warehouseId: "",
    notes: "",
  });
  const [lineItems, setLineItems] = useState([{ productId: "", quantity: "", unitCost: "" }]);
  const [receiptQuantities, setReceiptQuantities] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const requestOrders = useCallback(async () => {
    const response = await fetch("/api/purchases?limit=100");
    const result = await response.json();
    if (!response.ok || !result.success) throw new Error(result.message || "Unable to load purchase orders.");
    return result.data as PurchaseOrder[];
  }, []);

  const requestOptions = useCallback(async () => {
    const [supplierResponse, warehouseResponse, productResponse] = await Promise.all([
      fetch("/api/suppliers?limit=100&isActive=true"),
      fetch("/api/warehouses?limit=100&isActive=true"),
      fetch("/api/products?limit=100&isActive=true"),
    ]);
    const [supplierResult, warehouseResult, productResult] = await Promise.all([
      supplierResponse.json(), warehouseResponse.json(), productResponse.json(),
    ]);
    for (const [response, result] of [[supplierResponse, supplierResult], [warehouseResponse, warehouseResult], [productResponse, productResult]] as const) {
      if (!response.ok || !result.success) throw new Error(result.message || "Unable to load purchase options.");
    }
    return {
      suppliers: supplierResult.data as Option[],
      warehouses: warehouseResult.data as Option[],
      products: productResult.data as Option[],
    };
  }, []);

  const refresh = useCallback(async () => {
    const data = await requestOrders();
    setOrders(data);
    setError("");
  }, [requestOrders]);

  useEffect(() => {
    let active = true;
    Promise.all([requestOrders(), canWrite ? requestOptions() : Promise.resolve(null)])
      .then(([data, options]) => {
        if (!active) return;
        setOrders(data);
        if (options) {
          setSuppliers(options.suppliers);
          setWarehouses(options.warehouses);
          setProducts(options.products);
        }
      })
      .catch((caught: unknown) => {
        if (active) setError(caught instanceof Error ? caught.message : "Unable to load purchase workspace.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [canWrite, requestOptions, requestOrders]);

  async function createOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/purchases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          supplierId: form.supplierId,
          warehouseId: form.warehouseId,
          notes: form.notes || null,
          items: lineItems,
        }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Unable to create purchase order.");
      setMessage(result.message);
      setForm({ ...form, notes: "" });
      setLineItems([{ productId: "", quantity: "", unitCost: "" }]);
      await refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to create purchase order.");
    } finally {
      setSaving(false);
    }
  }

  async function changeStatus(orderId: string, status: "ORDERED" | "CANCELLED") {
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/purchases/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Unable to update purchase order.");
      setMessage(result.message);
      await refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to update purchase order.");
    }
  }

  async function receiveItem(order: PurchaseOrder, productId: string) {
    const quantity = receiptQuantities[`${order.id}:${productId}`];
    if (!quantity) return;
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/purchases/${order.id}/receive`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": globalThis.crypto.randomUUID(),
        },
        body: JSON.stringify({ items: [{ productId, quantity }] }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Unable to receive purchase order.");
      setMessage(result.message);
      setReceiptQuantities((current) => ({ ...current, [`${order.id}:${productId}`]: "" }));
      await refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to receive purchase order.");
    }
  }

  function updateLineItem(index: number, key: "productId" | "quantity" | "unitCost", value: string) {
    setLineItems((current) => current.map((item, itemIndex) =>
      itemIndex === index ? { ...item, [key]: value } : item,
    ));
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-semibold text-slate-900">Purchase orders</h2>
        <p className="mt-1 text-sm text-slate-500">Create orders, place them, and receive stock into assigned warehouses.</p>
      </section>
      {error && <p className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700" role="alert">{error}</p>}
      {message && <p className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800" role="status">{message}</p>}
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(19rem,0.8fr)]">
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 px-5 py-4"><h2 className="text-sm font-semibold text-slate-900">Orders</h2></div>
          {loading ? <p className="p-6 text-sm text-slate-500">Loading purchase orders...</p> : orders.length ? <div className="divide-y divide-slate-100">{orders.map((order) => <article className="p-5" key={order.id}>
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start"><div><p className="font-semibold text-slate-900">{order.reference}</p><p className="mt-1 text-xs text-slate-500">{order.supplier.name} · {order.warehouse.name}, {order.warehouse.branch.name}</p></div><span className="w-fit rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">{order.status.toLowerCase().replaceAll("_", " ")}</span></div>
            <div className="mt-4 space-y-3">{order.items.map((item) => <div className="flex flex-col justify-between gap-2 rounded-xl bg-slate-50 p-3 sm:flex-row sm:items-center" key={item.productId}><div><p className="text-sm font-medium text-slate-800">{item.product.name} <span className="text-xs text-slate-500">({item.product.sku})</span></p><p className="mt-1 text-xs text-slate-500">Ordered {item.orderedQuantity} {item.product.unit} · Received {item.receivedQuantity} · Unit cost {item.unitCost}</p></div>{canReceive && (order.status === "ORDERED" || order.status === "PARTIALLY_RECEIVED") && <div className="flex gap-2"><input aria-label={`Receive quantity for ${item.product.name}`} className="h-9 w-24 rounded-lg border border-slate-200 px-2 text-sm" inputMode="decimal" onChange={(event) => setReceiptQuantities((current) => ({ ...current, [`${order.id}:${item.productId}`]: event.target.value }))} placeholder="Qty" value={receiptQuantities[`${order.id}:${item.productId}`] ?? ""} /><button className="rounded-lg bg-emerald-700 px-3 text-xs font-semibold text-white hover:bg-emerald-800" onClick={() => void receiveItem(order, item.productId)} type="button">Receive</button></div>}</div>)}</div>
            {canWrite && <div className="mt-4 flex gap-2">{order.status === "DRAFT" && <button className="rounded-lg border border-emerald-200 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-50" onClick={() => void changeStatus(order.id, "ORDERED")} type="button">Place order</button>}{(order.status === "DRAFT" || order.status === "ORDERED") && <button className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50" onClick={() => void changeStatus(order.id, "CANCELLED")} type="button">Cancel order</button>}</div>}
          </article>)}</div> : <p className="p-10 text-center text-sm text-slate-500">No purchase orders yet.</p>}
        </section>

        {canWrite && <section className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-900">Create purchase order</h2>
          <form className="mt-4 space-y-3.5" onSubmit={createOrder}>
            <label className="block text-xs font-medium text-slate-700">Supplier<select className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm" onChange={(event) => setForm({ ...form, supplierId: event.target.value })} required value={form.supplierId}><option value="">Select supplier</option>{suppliers.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
            <label className="block text-xs font-medium text-slate-700">Receiving warehouse<select className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm" onChange={(event) => setForm({ ...form, warehouseId: event.target.value })} required value={form.warehouseId}><option value="">Select warehouse</option>{warehouses.map((item) => <option key={item.id} value={item.id}>{item.name}{item.branch ? ` — ${item.branch.name}` : ""}</option>)}</select></label>
            <div className="space-y-3">
              {lineItems.map((item, index) => <div className="rounded-xl border border-slate-200 p-3" key={index}>
                <div className="mb-3 flex items-center justify-between"><p className="text-xs font-semibold text-slate-700">Line item {index + 1}</p>{lineItems.length > 1 && <button className="text-xs font-medium text-rose-600" onClick={() => setLineItems((current) => current.filter((_, itemIndex) => itemIndex !== index))} type="button">Remove</button>}</div>
                <label className="block text-xs font-medium text-slate-700">Product<select className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm" onChange={(event) => updateLineItem(index, "productId", event.target.value)} required value={item.productId}><option value="">Select product</option>{products.map((product) => <option disabled={lineItems.some((selected, selectedIndex) => selectedIndex !== index && selected.productId === product.id)} key={product.id} value={product.id}>{product.sku} — {product.name}</option>)}</select></label>
                <div className="mt-3 grid grid-cols-2 gap-3"><label className="block text-xs font-medium text-slate-700">Quantity<input className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm" inputMode="decimal" onChange={(event) => updateLineItem(index, "quantity", event.target.value)} required value={item.quantity} /></label><label className="block text-xs font-medium text-slate-700">Unit cost<input className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm" inputMode="decimal" onChange={(event) => updateLineItem(index, "unitCost", event.target.value)} required value={item.unitCost} /></label></div>
              </div>)}
              {lineItems.length < 100 && <button className="text-xs font-semibold text-emerald-700 hover:text-emerald-900" onClick={() => setLineItems((current) => [...current, { productId: "", quantity: "", unitCost: "" }])} type="button">+ Add another product</button>}
            </div>
            <label className="block text-xs font-medium text-slate-700">Notes<input className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm" maxLength={500} onChange={(event) => setForm({ ...form, notes: event.target.value })} value={form.notes} /></label>
            <button className="h-10 w-full rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60" disabled={saving || !products.length || !suppliers.length || !warehouses.length} type="submit">{saving ? "Creating..." : "Create draft order"}</button>
          </form>
        </section>}
      </div>
    </div>
  );
}
