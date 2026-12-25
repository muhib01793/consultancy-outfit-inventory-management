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
type TransferPagination = { page: number; limit: number; total: number; totalPages: number };
type PendingTransferAction =
  | { kind: "approve"; transfer: Transfer }
  | { kind: "dispatch"; transfer: Transfer }
  | { kind: "receive"; transfer: Transfer; productId: string };

const transferStatuses = [
  ["REQUESTED", "Requested"],
  ["APPROVED", "Approved"],
  ["REJECTED", "Rejected"],
  ["IN_TRANSIT", "In transit"],
  ["PARTIALLY_RECEIVED", "Partially received"],
  ["RECEIVED", "Received"],
  ["CANCELLED", "Cancelled"],
] as const;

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
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [pagination, setPagination] = useState<TransferPagination>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0,
  });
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
  const [pendingAction, setPendingAction] = useState<PendingTransferAction | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isProcessingAction, setIsProcessingAction] = useState(false);

  const requestTransfers = useCallback(async (
    searchTerm = "",
    status = "",
    page = 1,
  ): Promise<{ data: Transfer[]; pagination: TransferPagination }> => {
    const params = new URLSearchParams({ limit: "20", page: String(page) });
    if (searchTerm.trim()) params.set("search", searchTerm.trim());
    if (status) params.set("status", status);
    const response = await fetch(`/api/transfers?${params.toString()}`);
    const result = await response.json();
    if (!response.ok || !result.success) throw new Error(result.message || "Unable to load transfers.");
    if (!result.pagination) throw new Error("The transfer response is missing pagination data.");
    return { data: result.data as Transfer[], pagination: result.pagination };
  }, []);

  const loadTransfers = useCallback(async (
    searchTerm = search,
    status = statusFilter,
    page = 1,
  ) => {
    setLoading(true);
    try {
      let result = await requestTransfers(searchTerm, status, page);
      if (result.pagination.totalPages > 0 && page > result.pagination.totalPages) {
        result = await requestTransfers(searchTerm, status, result.pagination.totalPages);
      }
      setTransfers(result.data);
      setPagination(result.pagination);
      setError("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load transfers.");
    } finally {
      setLoading(false);
    }
  }, [requestTransfers, search, statusFilter]);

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
    await loadTransfers(search, statusFilter, pagination.page);
  }, [loadTransfers, pagination.page, search, statusFilter]);

  useEffect(() => {
    let active = true;
    Promise.all([requestTransfers(), canWrite ? requestOptions() : Promise.resolve(null)])
      .then(([result, options]) => {
        if (!active) return;
        setTransfers(result.data);
        setPagination(result.pagination);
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
      setSearch("");
      setStatusFilter("");
      await loadTransfers("", "", 1);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to create transfer.");
    } finally {
      setSaving(false);
    }
  }

  async function runAction(transferId: string, action: "approve" | "dispatch") {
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

  async function confirmAction() {
    if (!pendingAction) return;
    setIsProcessingAction(true);
    setError("");
    setMessage("");
    try {
      if (pendingAction.kind === "approve" || pendingAction.kind === "dispatch") {
        await runAction(pendingAction.transfer.id, pendingAction.kind);
      } else {
        await receiveItem(pendingAction.transfer, pendingAction.productId);
      }
    } finally {
      setPendingAction(null);
      setIsProcessingAction(false);
    }
  }

  function updateLineItem(index: number, key: "productId" | "quantity", value: string) {
    setLineItems((current) => current.map((item, itemIndex) =>
      itemIndex === index ? { ...item, [key]: value } : item,
    ));
  }

  const statusTone = (status: string): "neutral" | "info" | "warning" | "success" | "danger" => {
    if (status === "REQUESTED" || status === "IN_TRANSIT") return "info";
    if (status === "APPROVED" || status === "PARTIALLY_RECEIVED") return "warning";
    if (status === "RECEIVED") return "success";
    if (status === "REJECTED" || status === "CANCELLED") return "danger";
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
              void loadTransfers(search, statusFilter, 1);
            }}
            role="search"
          >
            <label className="sr-only" htmlFor="transfer-search">Search transfers</label>
            <input
              className="h-10 min-w-0 rounded-xl border border-slate-200 bg-white px-3 text-sm shadow-sm outline-none transition focus:border-[var(--app-brand)] focus:ring-4 focus:ring-emerald-500/10"
              id="transfer-search"
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search transfer reference"
              type="search"
              value={search}
            />
            <label className="sr-only" htmlFor="transfer-status">Filter transfer status</label>
            <select
              className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm shadow-sm outline-none focus:border-[var(--app-brand)] focus:ring-4 focus:ring-emerald-500/10"
              id="transfer-status"
              onChange={(event) => {
                const nextStatus = event.target.value;
                setStatusFilter(nextStatus);
                void loadTransfers(search, nextStatus, 1);
              }}
              value={statusFilter}
            >
              <option value="">All statuses</option>
              {transferStatuses.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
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
                  void loadTransfers("", "", 1);
                }}
                type="button"
              >
                Clear filters
              </button>
            )}
          </form>
        }
        description="Request and track stock movements between authorized warehouses."
        title="Stock transfers"
      />

      {error && <InlineFeedback kind="error">{error}</InlineFeedback>}
      {message && <InlineFeedback kind="success">{message}</InlineFeedback>}

      <div className={`grid items-start gap-5 ${canWrite ? "xl:grid-cols-[minmax(0,1.6fr)_minmax(20rem,0.8fr)]" : ""}`}>
        <section className="overflow-hidden rounded-2xl border border-[var(--app-line)] bg-white shadow-sm">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Transfer requests</h2>
              <p className="mt-1 text-xs text-slate-500">
                {pagination.total} {pagination.total === 1 ? "transfer" : "transfers"}
              </p>
            </div>
          </div>
          {loading ? (
            <StatePanel description="Loading transfer requests and line items." loading title="Loading transfers" />
          ) : transfers.length === 0 ? (
            <StatePanel
              action={error ? (
                <button className="h-9 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50" onClick={() => void loadTransfers(search, statusFilter, pagination.page)} type="button">
                  Try again
                </button>
              ) : undefined}
              description={
                error
                  ? "Check the connection and retry, or adjust the search and status filters."
                  : search || statusFilter
                    ? "Try a different reference or status."
                    : canWrite
                      ? "Create a request to begin tracking a warehouse transfer."
                      : "Transfer requests will appear here when available."
              }
              title={error ? "Transfers could not be loaded" : search || statusFilter ? "No matching transfers" : "No transfer requests yet"}
            />
          ) : (
            <div className="divide-y divide-slate-100">
              {transfers.map((transfer) => (
                <article className="p-5 sm:p-6" key={transfer.id}>
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900">{transfer.reference}</p>
                      <p className="mt-1.5 text-[13px] leading-5 text-slate-600">
                        {transfer.sourceWarehouse.name}, {transfer.sourceWarehouse.branch.name}
                        <span className="px-2 text-slate-300">→</span>
                        {transfer.destinationWarehouse.name}, {transfer.destinationWarehouse.branch.name}
                      </p>
                      <p className="mt-1 text-xs leading-5 text-slate-500">{transfer.reason}</p>
                    </div>
                    <StatusBadge tone={statusTone(transfer.status)}>
                      {transfer.status.toLowerCase().replaceAll("_", " ")}
                    </StatusBadge>
                  </div>

                  <div className="mt-4 space-y-2.5">
                    {transfer.items.map((item) => (
                      <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 sm:p-4" key={item.productId}>
                        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-800">
                              {item.product.name}
                              <span className="ml-2 font-mono text-xs font-normal text-slate-500">{item.product.sku}</span>
                            </p>
                            <p className="mt-1.5 text-xs leading-5 text-slate-500">
                              Requested <span className="font-semibold tabular-nums text-slate-700">{item.requestedQuantity} {item.product.unit}</span>
                              <span className="px-1.5 text-slate-300">·</span>
                              Dispatched <span className="font-semibold tabular-nums text-slate-700">{item.shippedQuantity}</span>
                              <span className="px-1.5 text-slate-300">·</span>
                              Received <span className="font-semibold tabular-nums text-slate-700">{item.receivedQuantity}</span>
                            </p>
                          </div>
                          {canReceive && (transfer.status === "IN_TRANSIT" || transfer.status === "PARTIALLY_RECEIVED") && (
                            <div className="flex w-full gap-2 sm:w-auto">
                              <label className="sr-only" htmlFor={`transfer-receive-${transfer.id}-${item.productId}`}>
                                Receive quantity for {item.product.name}
                              </label>
                              <input
                                className="h-10 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 text-sm shadow-sm outline-none focus:border-[var(--app-brand)] focus:ring-4 focus:ring-emerald-500/10 sm:w-28"
                                id={`transfer-receive-${transfer.id}-${item.productId}`}
                                inputMode="decimal"
                                onChange={(event) => setReceiveQuantities((current) => ({ ...current, [`${transfer.id}:${item.productId}`]: event.target.value }))}
                                placeholder="Quantity"
                                value={receiveQuantities[`${transfer.id}:${item.productId}`] ?? ""}
                              />
                              <button
                                className="h-10 shrink-0 rounded-xl bg-[var(--app-brand-strong)] px-3 text-xs font-semibold text-white transition hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-50"
                                disabled={!receiveQuantities[`${transfer.id}:${item.productId}`] || isProcessingAction}
                                onClick={() => setPendingAction({ kind: "receive", transfer, productId: item.productId })}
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

                  {(canApprove && transfer.status === "REQUESTED" || canDispatch && transfer.status === "APPROVED") && (
                    <div className="mt-4 flex flex-wrap gap-2">
                      {canApprove && transfer.status === "REQUESTED" && (
                        <button className="h-9 rounded-xl border border-emerald-200 px-3 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-50" onClick={() => setPendingAction({ kind: "approve", transfer })} type="button">
                          Approve request
                        </button>
                      )}
                      {canDispatch && transfer.status === "APPROVED" && (
                        <button className="h-9 rounded-xl border border-emerald-200 px-3 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-50" onClick={() => setPendingAction({ kind: "dispatch", transfer })} type="button">
                          Dispatch stock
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
            onPageChange={(page) => void loadTransfers(search, statusFilter, page)}
            page={pagination.page}
            total={pagination.total}
            totalPages={pagination.totalPages}
          />
        </section>

        {canWrite && (
          <section className="h-fit rounded-2xl border border-[var(--app-line)] bg-white p-5 shadow-sm sm:p-6">
            <h2 className="text-base font-semibold text-slate-900">Request a transfer</h2>
            <p className="mt-1.5 text-sm leading-5 text-slate-500">
              Select source and destination locations and the products to move.
            </p>
            <form className="mt-5 space-y-4" onSubmit={createTransfer}>
              <label className="block text-[13px] font-medium text-slate-700">
                From warehouse
                <select className={inputClass} onChange={(event) => setForm({ ...form, sourceWarehouseId: event.target.value })} required value={form.sourceWarehouseId}>
                  <option value="">Select source</option>
                  {warehouses.map((item) => <option key={item.id} value={item.id}>{item.name}{item.branch ? ` — ${item.branch.name}` : ""}</option>)}
                </select>
              </label>
              <label className="block text-[13px] font-medium text-slate-700">
                To warehouse
                <select className={inputClass} onChange={(event) => setForm({ ...form, destinationWarehouseId: event.target.value })} required value={form.destinationWarehouseId}>
                  <option value="">Select destination</option>
                  {warehouses.filter((item) => item.id !== form.sourceWarehouseId).map((item) => <option key={item.id} value={item.id}>{item.name}{item.branch ? ` — ${item.branch.name}` : ""}</option>)}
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
                    <label className="mt-3 block text-[13px] font-medium text-slate-700">
                      Quantity
                      <input className={inputClass} inputMode="decimal" onChange={(event) => updateLineItem(index, "quantity", event.target.value)} required value={item.quantity} />
                    </label>
                  </div>
                ))}
                {lineItems.length < 100 && (
                  <button className="h-9 rounded-lg px-2 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-50" onClick={() => setLineItems((current) => [...current, { productId: "", quantity: "" }])} type="button">
                    + Add another product
                  </button>
                )}
              </div>
              <label className="block text-[13px] font-medium text-slate-700">
                Reason
                <textarea className={`${inputClass} min-h-24 resize-y py-3`} maxLength={500} onChange={(event) => setForm({ ...form, reason: event.target.value })} required value={form.reason} />
              </label>
              <button className="h-11 w-full rounded-xl bg-[var(--app-brand-strong)] px-4 text-sm font-semibold text-white transition hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-50" disabled={saving || !products.length || warehouses.length < 2} type="submit">
                {saving ? "Creating..." : "Create transfer request"}
              </button>
              {(!products.length || warehouses.length < 2) && (
                <p className="text-xs leading-5 text-slate-500">
                  At least one active product and two active warehouses are required.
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
            pendingAction.kind === "approve"
              ? "Approve request"
              : pendingAction.kind === "dispatch"
                ? "Dispatch stock"
                : "Confirm receipt"
          }
          description={
            pendingAction.kind === "approve"
              ? `Approve transfer ${pendingAction.transfer.reference} from ${pendingAction.transfer.sourceWarehouse.name} to ${pendingAction.transfer.destinationWarehouse.name}?`
              : pendingAction.kind === "dispatch"
                ? `Dispatch the requested items for transfer ${pendingAction.transfer.reference}? This will move it into transit.`
                : `Receive ${receiveQuantities[`${pendingAction.transfer.id}:${pendingAction.productId}`]} units of ${pendingAction.transfer.items.find((item) => item.productId === pendingAction.productId)?.product.name ?? "the selected product"} at ${pendingAction.transfer.destinationWarehouse.name}? This records stock at the destination.`
          }
          onCancel={() => setPendingAction(null)}
          onConfirm={() => void confirmAction()}
          title={
            pendingAction.kind === "approve"
              ? "Approve this transfer?"
              : pendingAction.kind === "dispatch"
                ? "Dispatch this transfer?"
                : "Confirm stock receipt"
          }
        />
      )}
    </div>
  );
}
