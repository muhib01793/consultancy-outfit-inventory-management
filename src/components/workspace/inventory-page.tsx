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
type InventoryPagination = { page: number; limit: number; total: number; totalPages: number };

const movementTypes = ["OPENING", "RECEIPT", "ISSUE", "ADJUSTMENT", "RETURN", "DAMAGE"] as const;

export default function InventoryPage({ canWrite }: { canWrite: boolean }) {
  const [inventory, setInventory] = useState<InventoryRow[]>([]);
  const [movements, setMovements] = useState<Movement[]>([]);
  const [products, setProducts] = useState<Option[]>([]);
  const [warehouses, setWarehouses] = useState<Option[]>([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [pagination, setPagination] = useState<InventoryPagination>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0,
  });
  const [isConfirmingOperation, setIsConfirmingOperation] = useState(false);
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

  const requestInventory = useCallback(async (
    searchTerm: string,
    statusFilter: string,
    page = 1,
  ) => {
    const params = new URLSearchParams({ limit: "20", page: String(page) });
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
    if (!inventoryResult.pagination) {
      throw new Error("The inventory response is missing pagination data.");
    }
    return {
      inventory: inventoryResult.data as InventoryRow[],
      pagination: inventoryResult.pagination as InventoryPagination,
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

  const loadInventory = useCallback(async (
    searchTerm: string,
    statusFilter: string,
    page = 1,
  ) => {
    const data = await requestInventory(searchTerm, statusFilter, page);
    setInventory(data.inventory);
    setPagination(data.pagination);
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

  function submitOperation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsConfirmingOperation(true);
  }

  async function confirmOperation() {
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
      setIsConfirmingOperation(false);
      await loadInventory(search, status, pagination.page);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Stock operation failed.");
      setIsConfirmingOperation(false);
    } finally {
      setSaving(false);
    }
  }

  async function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    try {
      await loadInventory(search, status, 1);
      setError("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load inventory.");
    } finally {
      setLoading(false);
    }
  }

  async function clearFilters() {
    setSearch("");
    setStatus("");
    setLoading(true);
    try {
      await loadInventory("", "", 1);
      setError("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load inventory.");
    } finally {
      setLoading(false);
    }
  }

  const inputClass =
    "mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 shadow-sm outline-none transition focus:border-[var(--app-brand)] focus:ring-4 focus:ring-emerald-500/10";
  const selectedProduct = products.find((product) => product.id === operation.productId);
  const selectedWarehouse = warehouses.find((warehouse) => warehouse.id === operation.warehouseId);
  const statusLabel = (value: string) =>
    value === "low_stock" ? "Low stock" : value === "out_of_stock" ? "Out of stock" : "Available";
  const statusTone = (value: string): "warning" | "danger" | "success" =>
    value === "low_stock" ? "warning" : value === "out_of_stock" ? "danger" : "success";

  return (
    <div className="space-y-6">
      <PageHeader
        actions={
          <form
            className="grid w-full gap-2 sm:w-auto sm:grid-cols-[minmax(14rem,1fr)_10rem_auto]"
            onSubmit={applyFilters}
            role="search"
          >
            <label className="sr-only" htmlFor="inventory-search">Search inventory</label>
            <input
              className="h-10 min-w-0 rounded-xl border border-slate-200 bg-white px-3 text-sm shadow-sm outline-none transition placeholder:text-slate-400 focus:border-[var(--app-brand)] focus:ring-4 focus:ring-emerald-500/10"
              id="inventory-search"
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search products or locations"
              type="search"
              value={search}
            />
            <label className="sr-only" htmlFor="inventory-status">Filter inventory status</label>
            <select
              className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm shadow-sm outline-none focus:border-[var(--app-brand)] focus:ring-4 focus:ring-emerald-500/10"
              id="inventory-status"
              onChange={(event) => setStatus(event.target.value)}
              value={status}
            >
              <option value="">All stock</option>
              <option value="low">Low stock</option>
              <option value="out">Out of stock</option>
            </select>
            <button
              className="h-10 rounded-xl bg-[var(--app-brand-strong)] px-4 text-sm font-semibold text-white transition hover:bg-emerald-900 disabled:opacity-60"
              disabled={loading}
              type="submit"
            >
              Apply filters
            </button>
            {(search || status) && (
              <button
                className="h-9 justify-self-start rounded-lg px-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 sm:col-span-3"
                disabled={loading}
                onClick={() => void clearFilters()}
                type="button"
              >
                Clear filters
              </button>
            )}
          </form>
        }
        description="Review on-hand balances and stock health. All balance changes are recorded as stock movements."
        title="Inventory balances"
      />

      {error && <InlineFeedback kind="error">{error}</InlineFeedback>}
      {success && <InlineFeedback kind="success">{success}</InlineFeedback>}

      <div className={`grid items-start gap-5 ${canWrite ? "xl:grid-cols-[minmax(0,1.7fr)_minmax(20rem,0.8fr)]" : ""}`}>
        <section className="overflow-hidden rounded-2xl border border-[var(--app-line)] bg-white shadow-sm">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Stock balances</h2>
              <p className="mt-1 text-xs text-slate-500">
                {pagination.total} inventory {pagination.total === 1 ? "record" : "records"}
              </p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3.5 sm:px-6">Product</th>
                  <th className="px-5 py-3.5">Location</th>
                  <th className="px-5 py-3.5">On hand</th>
                  <th className="px-5 py-3.5">Reorder level</th>
                  <th className="px-5 py-3.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr><td colSpan={5}><StatePanel description="Loading balances for your assigned locations." loading title="Loading inventory" /></td></tr>
                ) : inventory.length === 0 ? (
                  <tr>
                    <td colSpan={5}>
                      <StatePanel
                        description={
                          search || status
                            ? "Adjust your search or stock-status filter and try again."
                            : "Record opening stock to create the first balance for a product and warehouse."
                        }
                        title={search || status ? "No matching balances" : "No stock balances yet"}
                      />
                    </td>
                  </tr>
                ) : inventory.map((row) => (
                  <tr className="transition-colors hover:bg-slate-50/70" key={`${row.warehouseId}-${row.productId}`}>
                    <td className="px-5 py-4 sm:px-6">
                      <p className="font-semibold text-slate-900">{row.productName}</p>
                      <p className="mt-1 font-mono text-xs text-slate-500">{row.sku}</p>
                    </td>
                    <td className="px-5 py-4 text-[13px] text-slate-600">
                      <p>{row.warehouseName}</p>
                      <p className="mt-1 text-xs text-slate-400">{row.branchName}</p>
                    </td>
                    <td className="px-5 py-4 font-semibold tabular-nums text-slate-900">
                      {row.quantity} <span className="font-normal text-slate-500">{row.unit}</span>
                    </td>
                    <td className="px-5 py-4 tabular-nums text-slate-600">{row.reorderLevel}</td>
                    <td className="px-5 py-4">
                      <StatusBadge tone={statusTone(row.status)}>{statusLabel(row.status)}</StatusBadge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PaginationControls
            disabled={loading}
            limit={pagination.limit}
            onPageChange={(page) => {
              setLoading(true);
              void loadInventory(search, status, page)
                .catch((caught: unknown) => setError(caught instanceof Error ? caught.message : "Unable to load inventory."))
                .finally(() => setLoading(false));
            }}
            page={pagination.page}
            total={pagination.total}
            totalPages={pagination.totalPages}
          />
        </section>

        {canWrite && (
          <section className="h-fit rounded-2xl border border-[var(--app-line)] bg-white p-5 shadow-sm sm:p-6">
            <h2 className="text-base font-semibold text-slate-900">Record stock movement</h2>
            <p className="mt-1.5 text-sm leading-5 text-slate-500">
              Every operation is recorded in the stock ledger and updates the balance.
            </p>
            <form className="mt-5 space-y-4" onSubmit={submitOperation}>
              <label className="block text-[13px] font-medium text-slate-700">
                Product
                <select className={inputClass} onChange={(event) => setOperation({ ...operation, productId: event.target.value })} required value={operation.productId}>
                  <option value="">Select product</option>
                  {products.map((product) => <option key={product.id} value={product.id}>{product.sku} — {product.name}</option>)}
                </select>
              </label>
              <label className="block text-[13px] font-medium text-slate-700">
                Warehouse
                <select className={inputClass} onChange={(event) => setOperation({ ...operation, warehouseId: event.target.value })} required value={operation.warehouseId}>
                  <option value="">Select warehouse</option>
                  {warehouses.map((warehouse) => <option key={warehouse.id} value={warehouse.id}>{warehouse.name}{warehouse.branch ? ` — ${warehouse.branch.name}` : ""}</option>)}
                </select>
              </label>
              <label className="block text-[13px] font-medium text-slate-700">
                Movement type
                <select className={inputClass} onChange={(event) => setOperation({ ...operation, type: event.target.value as (typeof movementTypes)[number] })} value={operation.type}>
                  {movementTypes.map((type) => <option key={type} value={type}>{type.replaceAll("_", " ").toLowerCase()}</option>)}
                </select>
              </label>
              {operation.type === "ADJUSTMENT" && (
                <label className="block text-[13px] font-medium text-slate-700">
                  Adjustment direction
                  <select className={inputClass} onChange={(event) => setOperation({ ...operation, direction: event.target.value })} value={operation.direction}>
                    <option value="increase">Increase</option>
                    <option value="decrease">Decrease</option>
                  </select>
                </label>
              )}
              <label className="block text-[13px] font-medium text-slate-700">
                Quantity
                <input className={inputClass} inputMode="decimal" onChange={(event) => setOperation({ ...operation, quantity: event.target.value })} required value={operation.quantity} />
              </label>
              <label className="block text-[13px] font-medium text-slate-700">
                Reason
                <input className={inputClass} maxLength={500} onChange={(event) => setOperation({ ...operation, reason: event.target.value })} required value={operation.reason} />
              </label>
              <label className="block text-[13px] font-medium text-slate-700">
                Reference <span className="font-normal text-slate-400">(optional)</span>
                <input className={inputClass} maxLength={128} onChange={(event) => setOperation({ ...operation, reference: event.target.value })} value={operation.reference} />
              </label>
              <button
                className="h-11 w-full rounded-xl bg-[var(--app-brand-strong)] px-4 text-sm font-semibold text-white transition hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-50"
                disabled={saving || !products.length || !warehouses.length}
                type="submit"
              >
                Review movement
              </button>
              {(!products.length || !warehouses.length) && (
                <p className="text-xs leading-5 text-slate-500">
                  An active product and warehouse are required before recording stock.
                </p>
              )}
            </form>
          </section>
        )}
      </div>

      <section className="overflow-hidden rounded-2xl border border-[var(--app-line)] bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-4 sm:px-6">
          <h2 className="text-sm font-semibold text-slate-900">Recent stock movements</h2>
          <p className="mt-1 text-xs text-slate-500">Latest 12 recorded movements</p>
        </div>
        {movements.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-sm">
              <thead className="bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                <tr><th className="px-5 py-3.5 sm:px-6">Product</th><th className="px-5 py-3.5">Warehouse</th><th className="px-5 py-3.5">Movement</th><th className="px-5 py-3.5">Quantity</th><th className="px-5 py-3.5">Date</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {movements.map((movement) => (
                  <tr className="transition-colors hover:bg-slate-50/70" key={movement.id}>
                    <td className="px-5 py-4 sm:px-6">
                      <p className="font-medium text-slate-900">{movement.inventory.product.name}</p>
                      <p className="mt-1 font-mono text-xs text-slate-500">{movement.inventory.product.sku}</p>
                    </td>
                    <td className="px-5 py-4 text-[13px] text-slate-600">{movement.inventory.warehouse.name}</td>
                    <td className="px-5 py-4 text-[13px] text-slate-600">{movement.type.replaceAll("_", " ")}</td>
                    <td className="px-5 py-4 font-semibold tabular-nums text-slate-800">{movement.quantityDelta}</td>
                    <td className="whitespace-nowrap px-5 py-4 text-xs text-slate-500">{new Date(movement.createdAt).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <StatePanel description="Stock operations will appear here after they are recorded." title="No stock movements yet" />
        )}
      </section>

      {isConfirmingOperation && (
        <ConfirmationDialog
          busy={saving}
          confirmLabel="Record movement"
          description={`Record ${operation.quantity} ${operation.type.replaceAll("_", " ").toLowerCase()} for ${selectedProduct?.name ?? "the selected product"} at ${selectedWarehouse?.name ?? "the selected warehouse"}? This action will update the inventory ledger.`}
          onCancel={() => setIsConfirmingOperation(false)}
          onConfirm={() => void confirmOperation()}
          title="Confirm stock movement"
        />
      )}
    </div>
  );
}
