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
type PurchasePagination = { page: number; limit: number; total: number; totalPages: number };
type PendingPurchaseAction =
  | { kind: "place"; order: PurchaseOrder }
  | { kind: "cancel"; order: PurchaseOrder }
  | { kind: "receive"; order: PurchaseOrder; productId: string };

const orderStatuses = [
  ["DRAFT", "Draft"],
  ["ORDERED", "Ordered"],
  ["PARTIALLY_RECEIVED", "Partially received"],
  ["RECEIVED", "Received"],
  ["CANCELLED", "Cancelled"],
] as const;

export default function PurchasesPage({
  canWrite,
  canReceive,
}: {
  canWrite: boolean;
  canReceive: boolean;
}) {
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [pagination, setPagination] = useState<PurchasePagination>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0,
  });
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
  const [pendingAction, setPendingAction] = useState<PendingPurchaseAction | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isProcessingAction, setIsProcessingAction] = useState(false);

  const requestOrders = useCallback(async (
    searchTerm = "",
    status = "",
    page = 1,
  ): Promise<{ data: PurchaseOrder[]; pagination: PurchasePagination }> => {
    const params = new URLSearchParams({ limit: "20", page: String(page) });
    if (searchTerm.trim()) params.set("search", searchTerm.trim());
    if (status) params.set("status", status);
    const response = await fetch(`/api/purchases?${params.toString()}`);
    const result = await response.json();
    if (!response.ok || !result.success) throw new Error(result.message || "Unable to load purchase orders.");
    if (!result.pagination) throw new Error("The purchase-order response is missing pagination data.");
    return { data: result.data as PurchaseOrder[], pagination: result.pagination };
  }, []);

  const loadOrders = useCallback(async (
    searchTerm = search,
    status = statusFilter,
    page = 1,
  ) => {
    setLoading(true);
    try {
      let result = await requestOrders(searchTerm, status, page);
      if (result.pagination.totalPages > 0 && page > result.pagination.totalPages) {
        result = await requestOrders(searchTerm, status, result.pagination.totalPages);
      }
      setOrders(result.data);
      setPagination(result.pagination);
      setError("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load purchase orders.");
    } finally {
      setLoading(false);
    }
  }, [requestOrders, search, statusFilter]);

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
    await loadOrders(search, statusFilter, pagination.page);
  }, [loadOrders, pagination.page, search, statusFilter]);

  useEffect(() => {
    let active = true;
    Promise.all([requestOrders(), canWrite ? requestOptions() : Promise.resolve(null)])
      .then(([result, options]) => {
        if (!active) return;
        setOrders(result.data);
        setPagination(result.pagination);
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
      setSearch("");
      setStatusFilter("");
      await loadOrders("", "", 1);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to create purchase order.");
    } finally {
      setSaving(false);
    }
  }

  async function changeStatus(orderId: string, status: "ORDERED" | "CANCELLED") {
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

  async function confirmAction() {
    if (!pendingAction) return;
    setIsProcessingAction(true);
    setError("");
    setMessage("");
    try {
      if (pendingAction.kind === "place") {
        await changeStatus(pendingAction.order.id, "ORDERED");
      } else if (pendingAction.kind === "cancel") {
        await changeStatus(pendingAction.order.id, "CANCELLED");
      } else {
        await receiveItem(pendingAction.order, pendingAction.productId);
      }
    } finally {
      setPendingAction(null);
      setIsProcessingAction(false);
    }
  }

  function updateLineItem(index: number, key: "productId" | "quantity" | "unitCost", value: string) {
    setLineItems((current) => current.map((item, itemIndex) =>
      itemIndex === index ? { ...item, [key]: value } : item,
    ));
  }

  const statusTone = (status: string): "neutral" | "info" | "warning" | "success" | "danger" => {
    if (status === "ORDERED") return "info";
    if (status === "PARTIALLY_RECEIVED") return "warning";
    if (status === "RECEIVED") return "success";
    if (status === "CANCELLED") return "danger";
    return "neutral";
  };
  const inputClass =
    "mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 shadow-sm outline-none transition focus:border-[var(--app-brand)] focus:ring-4 focus:ring-emerald-500/10";

  return (
    <div className="space-y-6">
      <PageHeader
        actions={
          <form
            className="grid w-full gap-2 sm:w-auto sm:grid-cols-[minmax(13rem,1fr)_12rem_auto]"
            onSubmit={(event) => {
              event.preventDefault();
              void loadOrders(search, statusFilter, 1);
            }}
            role="search"
          >
            <label className="sr-only" htmlFor="purchase-search">Search purchase orders</label>
            <input
              className="h-10 min-w-0 rounded-xl border border-slate-200 bg-white px-3 text-sm shadow-sm outline-none transition focus:border-[var(--app-brand)] focus:ring-4 focus:ring-emerald-500/10"
              id="purchase-search"
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search reference or supplier"
              type="search"
              value={search}
            />
            <label className="sr-only" htmlFor="purchase-status">Filter purchase order status</label>
            <select
              className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm shadow-sm outline-none focus:border-[var(--app-brand)] focus:ring-4 focus:ring-emerald-500/10"
              id="purchase-status"
              onChange={(event) => {
                const nextStatus = event.target.value;
                setStatusFilter(nextStatus);
                void loadOrders(search, nextStatus, 1);
              }}
              value={statusFilter}
            >
              <option value="">All statuses</option>
              {orderStatuses.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
            <button className="h-10 rounded-xl bg-[var(--app-brand-strong)] px-4 text-sm font-semibold text-white transition hover:bg-emerald-900 disabled:opacity-60" disabled={loading} type="submit">
              Search
            </button>
            {(search || statusFilter) && (
              <button
                className="h-9 justify-self-start rounded-lg px-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 sm:col-span-3"
                disabled={loading}
                onClick={() => {
                  setSearch("");
                  setStatusFilter("");
                  void loadOrders("", "", 1);
                }}
                type="button"
              >
                Clear filters
              </button>
            )}
          </form>
        }
        description="Track supplier orders, review received quantities, and record incoming stock."
        title="Purchase orders"
      />

      {error && <InlineFeedback kind="error">{error}</InlineFeedback>}
      {message && <InlineFeedback kind="success">{message}</InlineFeedback>}

      <div className={`grid items-start gap-5 ${canWrite ? "xl:grid-cols-[minmax(0,1.6fr)_minmax(20rem,0.8fr)]" : ""}`}>
        <section className="overflow-hidden rounded-2xl border border-[var(--app-line)] bg-white shadow-sm">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Orders</h2>
              <p className="mt-1 text-xs text-slate-500">
                {pagination.total} {pagination.total === 1 ? "purchase order" : "purchase orders"}
              </p>
            </div>
          </div>
          {loading ? (
            <StatePanel description="Loading purchase orders and line items." loading title="Loading orders" />
          ) : orders.length === 0 ? (
            <StatePanel
              action={error ? (
                <button className="h-9 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50" onClick={() => void loadOrders(search, statusFilter, pagination.page)} type="button">
                  Try again
                </button>
              ) : undefined}
              description={
                error
                  ? "Check the connection and retry, or adjust the search and status filters."
                  : search || statusFilter
                    ? "Try a different reference, supplier, or status."
                    : canWrite
                      ? "Create a draft order to begin tracking a supplier delivery."
                      : "Purchase orders will appear here when available."
              }
              title={error ? "Orders could not be loaded" : search || statusFilter ? "No matching orders" : "No purchase orders yet"}
            />
          ) : (
            <div className="divide-y divide-slate-100">
              {orders.map((order) => (
                <article className="p-5 sm:p-6" key={order.id}>
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900">{order.reference}</p>
                      <p className="mt-1.5 text-[13px] text-slate-600">
                        {order.supplier.name}
                        <span className="px-1.5 text-slate-300">·</span>
                        {order.warehouse.name}, {order.warehouse.branch.name}
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        Created {new Intl.DateTimeFormat("en-US", { dateStyle: "medium" }).format(new Date(order.createdAt))}
                      </p>
                    </div>
                    <StatusBadge tone={statusTone(order.status)}>
                      {order.status.toLowerCase().replaceAll("_", " ")}
                    </StatusBadge>
                  </div>

                  <div className="mt-4 space-y-2.5">
                    {order.items.map((item) => (
                      <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 sm:p-4" key={item.productId}>
                        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-800">
                              {item.product.name}
                              <span className="ml-2 font-mono text-xs font-normal text-slate-500">{item.product.sku}</span>
                            </p>
                            <p className="mt-1.5 text-xs leading-5 text-slate-500">
                              Ordered <span className="font-semibold tabular-nums text-slate-700">{item.orderedQuantity} {item.product.unit}</span>
                              <span className="px-1.5 text-slate-300">·</span>
                              Received <span className="font-semibold tabular-nums text-slate-700">{item.receivedQuantity}</span>
                              <span className="px-1.5 text-slate-300">·</span>
                              Unit cost <span className="font-semibold tabular-nums text-slate-700">{item.unitCost}</span>
                            </p>
                          </div>
                          {canReceive && (order.status === "ORDERED" || order.status === "PARTIALLY_RECEIVED") && (
                            <div className="flex w-full gap-2 sm:w-auto">
                              <label className="sr-only" htmlFor={`receive-${order.id}-${item.productId}`}>
                                Receive quantity for {item.product.name}
                              </label>
                              <input
                                className="h-10 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 text-sm shadow-sm outline-none focus:border-[var(--app-brand)] focus:ring-4 focus:ring-emerald-500/10 sm:w-28"
                                id={`receive-${order.id}-${item.productId}`}
                                inputMode="decimal"
                                onChange={(event) => setReceiptQuantities((current) => ({ ...current, [`${order.id}:${item.productId}`]: event.target.value }))}
                                placeholder="Quantity"
                                value={receiptQuantities[`${order.id}:${item.productId}`] ?? ""}
                              />
                              <button
                                className="h-10 shrink-0 rounded-xl bg-[var(--app-brand-strong)] px-3 text-xs font-semibold text-white transition hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-50"
                                disabled={!receiptQuantities[`${order.id}:${item.productId}`] || isProcessingAction}
                                onClick={() => setPendingAction({ kind: "receive", order, productId: item.productId })}
                                type="button"
                              >
                                Receive
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {canWrite && (
                    <div className="mt-4 flex flex-wrap gap-2">
                      {order.status === "DRAFT" && (
                        <button
                          className="h-9 rounded-xl border border-emerald-200 px-3 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-50"
                          onClick={() => setPendingAction({ kind: "place", order })}
                          type="button"
                        >
                          Place order
                        </button>
                      )}
                      {(order.status === "DRAFT" || order.status === "ORDERED") && (
                        <button
                          className="h-9 rounded-xl border border-rose-200 px-3 text-xs font-semibold text-rose-700 transition hover:bg-rose-50"
                          onClick={() => setPendingAction({ kind: "cancel", order })}
                          type="button"
                        >
                          Cancel order
                        </button>
                      )}
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
          <PaginationControls
            disabled={loading}
            limit={pagination.limit}
            onPageChange={(page) => void loadOrders(search, statusFilter, page)}
            page={pagination.page}
            total={pagination.total}
            totalPages={pagination.totalPages}
          />
        </section>

        {canWrite && (
          <section className="h-fit rounded-2xl border border-[var(--app-line)] bg-white p-5 shadow-sm sm:p-6">
            <h2 className="text-base font-semibold text-slate-900">Create purchase order</h2>
            <p className="mt-1.5 text-sm leading-5 text-slate-500">
              Start with a supplier, receiving location, and one or more products.
            </p>
            <form className="mt-5 space-y-4" onSubmit={createOrder}>
              <label className="block text-[13px] font-medium text-slate-700">
                Supplier
                <select className={inputClass} onChange={(event) => setForm({ ...form, supplierId: event.target.value })} required value={form.supplierId}>
                  <option value="">Select supplier</option>
                  {suppliers.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
              </label>
              <label className="block text-[13px] font-medium text-slate-700">
                Receiving warehouse
                <select className={inputClass} onChange={(event) => setForm({ ...form, warehouseId: event.target.value })} required value={form.warehouseId}>
                  <option value="">Select warehouse</option>
                  {warehouses.map((item) => <option key={item.id} value={item.id}>{item.name}{item.branch ? ` — ${item.branch.name}` : ""}</option>)}
                </select>
              </label>
              <div className="space-y-3">
                {lineItems.map((item, index) => (
                  <div className="rounded-xl border border-slate-200 p-3.5" key={index}>
                    <div className="mb-3 flex items-center justify-between gap-3">
                      <p className="text-xs font-semibold text-slate-700">Line item {index + 1}</p>
                      {lineItems.length > 1 && (
                        <button className="text-xs font-semibold text-rose-700 hover:text-rose-900" onClick={() => setLineItems((current) => current.filter((_, itemIndex) => itemIndex !== index))} type="button">
                          Remove
                        </button>
                      )}
                    </div>
                    <label className="block text-[13px] font-medium text-slate-700">
                      Product
                      <select className={inputClass} onChange={(event) => updateLineItem(index, "productId", event.target.value)} required value={item.productId}>
                        <option value="">Select product</option>
                        {products.map((product) => (
                          <option disabled={lineItems.some((selected, selectedIndex) => selectedIndex !== index && selected.productId === product.id)} key={product.id} value={product.id}>
                            {product.sku} — {product.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <label className="block text-[13px] font-medium text-slate-700">
                        Quantity
                        <input className={inputClass} inputMode="decimal" onChange={(event) => updateLineItem(index, "quantity", event.target.value)} required value={item.quantity} />
                      </label>
                      <label className="block text-[13px] font-medium text-slate-700">
                        Unit cost
                        <input className={inputClass} inputMode="decimal" onChange={(event) => updateLineItem(index, "unitCost", event.target.value)} required value={item.unitCost} />
                      </label>
                    </div>
                  </div>
                ))}
                {lineItems.length < 100 && (
                  <button className="h-9 rounded-lg px-2 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-50" onClick={() => setLineItems((current) => [...current, { productId: "", quantity: "", unitCost: "" }])} type="button">
                    + Add another product
                  </button>
                )}
              </div>
              <label className="block text-[13px] font-medium text-slate-700">
                Notes <span className="font-normal text-slate-400">(optional)</span>
                <textarea className={`${inputClass} min-h-24 resize-y py-3`} maxLength={500} onChange={(event) => setForm({ ...form, notes: event.target.value })} value={form.notes} />
              </label>
              <button className="h-11 w-full rounded-xl bg-[var(--app-brand-strong)] px-4 text-sm font-semibold text-white transition hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-50" disabled={saving || !products.length || !suppliers.length || !warehouses.length} type="submit">
                {saving ? "Creating..." : "Create draft order"}
              </button>
              {(!products.length || !suppliers.length || !warehouses.length) && (
                <p className="text-xs leading-5 text-slate-500">
                  Active suppliers, products, and warehouses are required to create an order.
                </p>
              )}
            </form>
          </section>
        )}
      </div>

      {pendingAction && (
        <ConfirmationDialog
          busy={isProcessingAction}
          confirmLabel={
            pendingAction.kind === "place"
              ? "Place order"
              : pendingAction.kind === "cancel"
                ? "Cancel order"
                : "Confirm receipt"
          }
          destructive={pendingAction.kind === "cancel"}
          description={
            pendingAction.kind === "place"
              ? `Place purchase order ${pendingAction.order.reference} with ${pendingAction.order.supplier.name}?`
              : pendingAction.kind === "cancel"
                ? `Cancel purchase order ${pendingAction.order.reference}? This does not delete its history.`
                : `Receive ${receiptQuantities[`${pendingAction.order.id}:${pendingAction.productId}`]} units of ${pendingAction.order.items.find((item) => item.productId === pendingAction.productId)?.product.name ?? "the selected product"} into ${pendingAction.order.warehouse.name}? This records stock in the inventory ledger.`
          }
          onCancel={() => setPendingAction(null)}
          onConfirm={() => void confirmAction()}
          title={
            pendingAction.kind === "place"
              ? "Place this purchase order?"
              : pendingAction.kind === "cancel"
                ? "Cancel this purchase order?"
                : "Confirm stock receipt"
          }
        />
      )}
    </div>
  );
}
