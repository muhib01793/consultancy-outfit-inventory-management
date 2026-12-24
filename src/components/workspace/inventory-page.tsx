"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

type InventoryRow = {
  warehouseId: string;
  productId: string;
  quantity: string;
  reorderLevel: string;
  status: string;
  sku: string;
  productName: string;
  unit: string;
  warehouseName: string;
  branchName: string;
};

type Option = { id: string; name: string; sku?: string; branch?: { name: string } };
type Movement = {
  id: string;
  type: string;
  quantityDelta: string;
  reason: string | null;
  createdAt: string;
  inventory: { product: { name: string; sku: string }; warehouse: { name: string } };
};

const movementTypes = ["OPENING", "RECEIPT", "ISSUE", "ADJUSTMENT", "RETURN", "DAMAGE"] as const;

export default function InventoryPage({ canWrite }: { canWrite: boolean }) {
  const [inventory, setInventory] = useState<InventoryRow[]>([]);
  const [movements, setMovements] = useState<Movement[]>([]);
  const [products, setProducts] = useState<Option[]>([]);
  const [warehouses, setWarehouses] = useState<Option[]>([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [operation, setOperation] = useState({
    productId: "",
    warehouseId: "",
    type: "RECEIPT" as (typeof movementTypes)[number],
    quantity: "",
    direction: "increase",
    reason: "",
    reference: "",
  });
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const requestInventory = useCallback(async (searchTerm: string, statusFilter: string) => {
    const params = new URLSearchParams({ limit: "100" });
    if (searchTerm.trim()) params.set("search", searchTerm.trim());
    if (statusFilter) params.set("status", statusFilter);
    const [inventoryResponse, movementResponse] = await Promise.all([
      fetch(`/api/inventory?${params}`),
      fetch("/api/inventory/movements?limit=12"),
    ]);
    const [inventoryResult, movementResult] = await Promise.all([
      inventoryResponse.json(),
      movementResponse.json(),
    ]);
    if (!inventoryResponse.ok || !inventoryResult.success) {
      throw new Error(inventoryResult.message || "Unable to load inventory.");
    }
    if (!movementResponse.ok || !movementResult.success) {
      throw new Error(movementResult.message || "Unable to load stock movements.");
    }
    return {
      inventory: inventoryResult.data as InventoryRow[],
      movements: movementResult.data as Movement[],
    };
  }, []);

  const requestOptions = useCallback(async () => {
    const [productsResponse, warehousesResponse] = await Promise.all([
      fetch("/api/products?limit=100&isActive=true"),
      fetch("/api/warehouses?limit=100&isActive=true"),
    ]);
    const [productsResult, warehousesResult] = await Promise.all([
      productsResponse.json(),
      warehousesResponse.json(),
    ]);
    if (!productsResponse.ok || !productsResult.success) {
      throw new Error(productsResult.message || "Unable to load products.");
    }
    if (!warehousesResponse.ok || !warehousesResult.success) {
      throw new Error(warehousesResult.message || "Unable to load warehouses.");
    }
    return {
      products: productsResult.data as Option[],
      warehouses: warehousesResult.data as Option[],
    };
  }, []);

  const loadInventory = useCallback(async (searchTerm: string, statusFilter: string) => {
    const data = await requestInventory(searchTerm, statusFilter);
    setInventory(data.inventory);
    setMovements(data.movements);
  }, [requestInventory]);

  useEffect(() => {
    let active = true;
    Promise.all([
      requestInventory("", ""),
      canWrite
        ? requestOptions()
        : Promise.resolve({ products: [] as Option[], warehouses: [] as Option[] }),
    ])
      .then(([data, options]) => {
        if (active) {
          setInventory(data.inventory);
          setMovements(data.movements);
          setProducts(options.products);
          setWarehouses(options.warehouses);
        }
      })
      .catch((caught: unknown) => {
        if (active) setError(caught instanceof Error ? caught.message : "Unable to load inventory workspace.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [canWrite, requestInventory, requestOptions]);

  async function submitOperation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const response = await fetch("/api/inventory/movements", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": globalThis.crypto.randomUUID(),
        },
        body: JSON.stringify({
          productId: operation.productId,
          warehouseId: operation.warehouseId,
          type: operation.type,
          quantity: operation.quantity,
          ...(operation.type === "ADJUSTMENT" && { direction: operation.direction }),
          reason: operation.reason,
          ...(operation.reference && { reference: operation.reference }),
        }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Stock operation failed.");
      setSuccess(result.message);
      setOperation((current) => ({ ...current, quantity: "", reason: "", reference: "" }));
      await loadInventory(search, status);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Stock operation failed.");
    } finally {
      setSaving(false);
    }
  }

  async function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    try {
      await loadInventory(search, status);
      setError("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load inventory.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center">
        <div><h2 className="text-base font-semibold text-slate-900">Inventory</h2><p className="mt-1 text-sm text-slate-500">Balances are updated only through recorded stock movements.</p></div>
        <form className="flex gap-2" onSubmit={applyFilters}>
          <input aria-label="Search inventory" className="h-10 min-w-0 rounded-lg border border-slate-200 px-3 text-sm sm:w-56" onChange={(event) => setSearch(event.target.value)} placeholder="Search products or locations" value={search} />
          <select aria-label="Inventory status" className="h-10 rounded-lg border border-slate-200 px-2 text-sm" onChange={(event) => setStatus(event.target.value)} value={status}><option value="">All stock</option><option value="low">Low stock</option><option value="out">Out of stock</option></select>
          <button className="rounded-lg bg-slate-900 px-3 text-sm font-semibold text-white" type="submit">Filter</button>
        </form>
      </section>

      {error && <p className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700" role="alert">{error}</p>}
      {success && <p className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800" role="status">{success}</p>}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.7fr)_minmax(20rem,0.8fr)]">
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 px-5 py-4"><h2 className="text-sm font-semibold text-slate-900">Stock balances</h2></div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-5 py-3">Product</th><th className="px-5 py-3">Location</th><th className="px-5 py-3">On hand</th><th className="px-5 py-3">Reorder level</th><th className="px-5 py-3">Status</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? <tr><td className="px-5 py-8 text-slate-500" colSpan={5}>Loading inventory...</td></tr> : inventory.length ? inventory.map((row) => <tr key={`${row.warehouseId}-${row.productId}`}><td className="px-5 py-4"><p className="font-medium text-slate-900">{row.productName}</p><p className="mt-1 text-xs text-slate-500">{row.sku}</p></td><td className="px-5 py-4 text-slate-600">{row.warehouseName}, {row.branchName}</td><td className="px-5 py-4 font-medium text-slate-900">{row.quantity} {row.unit}</td><td className="px-5 py-4 text-slate-600">{row.reorderLevel}</td><td className="px-5 py-4"><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">{row.status.replaceAll("_", " ")}</span></td></tr>) : <tr><td className="px-5 py-10 text-center text-slate-500" colSpan={5}>No inventory balances yet. Record opening stock to create one.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>

        {canWrite && <section className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-900">Record stock operation</h2>
          <p className="mt-1 text-xs leading-5 text-slate-500">Each operation updates the balance and ledger atomically.</p>
          <form className="mt-4 space-y-3.5" onSubmit={submitOperation}>
            <label className="block text-xs font-medium text-slate-700">Product<select className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm" onChange={(event) => setOperation({ ...operation, productId: event.target.value })} required value={operation.productId}><option value="">Select product</option>{products.map((product) => <option key={product.id} value={product.id}>{product.sku} — {product.name}</option>)}</select></label>
            <label className="block text-xs font-medium text-slate-700">Warehouse<select className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm" onChange={(event) => setOperation({ ...operation, warehouseId: event.target.value })} required value={operation.warehouseId}><option value="">Select warehouse</option>{warehouses.map((warehouse) => <option key={warehouse.id} value={warehouse.id}>{warehouse.name}{warehouse.branch ? ` — ${warehouse.branch.name}` : ""}</option>)}</select></label>
            <label className="block text-xs font-medium text-slate-700">Operation<select className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm" onChange={(event) => setOperation({ ...operation, type: event.target.value as (typeof movementTypes)[number] })} value={operation.type}>{movementTypes.map((type) => <option key={type} value={type}>{type.replaceAll("_", " ").toLowerCase()}</option>)}</select></label>
            {operation.type === "ADJUSTMENT" && <label className="block text-xs font-medium text-slate-700">Adjustment direction<select className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm" onChange={(event) => setOperation({ ...operation, direction: event.target.value })} value={operation.direction}><option value="increase">Increase</option><option value="decrease">Decrease</option></select></label>}
            <label className="block text-xs font-medium text-slate-700">Quantity<input className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm" inputMode="decimal" onChange={(event) => setOperation({ ...operation, quantity: event.target.value })} required value={operation.quantity} /></label>
            <label className="block text-xs font-medium text-slate-700">Reason<input className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm" maxLength={500} onChange={(event) => setOperation({ ...operation, reason: event.target.value })} required value={operation.reason} /></label>
            <label className="block text-xs font-medium text-slate-700">Reference (optional)<input className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm" maxLength={128} onChange={(event) => setOperation({ ...operation, reference: event.target.value })} value={operation.reference} /></label>
            <button className="h-10 w-full rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60" disabled={saving || !products.length || !warehouses.length} type="submit">{saving ? "Recording..." : "Record movement"}</button>
          </form>
        </section>}
      </div>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-4"><h2 className="text-sm font-semibold text-slate-900">Recent stock movements</h2></div>
        {movements.length ? <div className="overflow-x-auto"><table className="w-full min-w-[680px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-5 py-3">Product</th><th className="px-5 py-3">Warehouse</th><th className="px-5 py-3">Movement</th><th className="px-5 py-3">Quantity</th><th className="px-5 py-3">Date</th></tr></thead><tbody className="divide-y divide-slate-100">{movements.map((movement) => <tr key={movement.id}><td className="px-5 py-4"><p className="font-medium text-slate-900">{movement.inventory.product.name}</p><p className="mt-1 text-xs text-slate-500">{movement.inventory.product.sku}</p></td><td className="px-5 py-4 text-slate-600">{movement.inventory.warehouse.name}</td><td className="px-5 py-4 text-slate-600">{movement.type.replaceAll("_", " ")}</td><td className="px-5 py-4 font-medium text-slate-800">{movement.quantityDelta}</td><td className="px-5 py-4 text-xs text-slate-500">{new Date(movement.createdAt).toLocaleString()}</td></tr>)}</tbody></table></div> : <p className="px-5 py-8 text-sm text-slate-500">No stock movements recorded.</p>}
      </section>
    </div>
  );
}
