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

type Supplier = {
  id: string;
  name: string;
  contactName: string | null;
  email: string | null;
  phone: string | null;
  isActive: boolean;
  _count: { purchaseOrders: number };
};

type SupplierForm = {
  name: string;
  contactName: string;
  email: string;
  phone: string;
};
type SupplierPagination = { page: number; limit: number; total: number; totalPages: number };

const emptyForm: SupplierForm = { name: "", contactName: "", email: "", phone: "" };

export default function SuppliersPage({ canWrite }: { canWrite: boolean }) {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [pagination, setPagination] = useState<SupplierPagination>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0,
  });
  const [form, setForm] = useState<SupplierForm>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [pendingStatus, setPendingStatus] = useState<Supplier | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  const requestSuppliers = useCallback(async (
    term = "",
    page = 1,
    status = "all",
  ): Promise<{ data: Supplier[]; pagination: SupplierPagination }> => {
    const params = new URLSearchParams({ page: String(page), limit: "20" });
    if (term.trim()) params.set("search", term.trim());
    if (status !== "all") params.set("isActive", status);
    const response = await fetch(`/api/suppliers?${params.toString()}`);
    const result = await response.json();
    if (!response.ok || !result.success) throw new Error(result.message || "Unable to load suppliers.");
    if (!result.pagination) throw new Error("The supplier response is missing pagination data.");
    return { data: result.data, pagination: result.pagination };
  }, []);

  const loadSuppliers = useCallback(async (
    term = search,
    page = 1,
    status = statusFilter,
  ) => {
    setIsLoading(true);
    try {
      let result = await requestSuppliers(term, page, status);
      if (result.pagination.totalPages > 0 && page > result.pagination.totalPages) {
        result = await requestSuppliers(term, result.pagination.totalPages, status);
      }
      setSuppliers(result.data);
      setPagination(result.pagination);
      setError("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load suppliers.");
    } finally {
      setIsLoading(false);
    }
  }, [requestSuppliers, search, statusFilter]);

  useEffect(() => {
    let active = true;
    requestSuppliers()
      .then((result) => {
        if (active) {
          setSuppliers(result.data);
          setPagination(result.pagination);
        }
      })
      .catch((caught: unknown) => {
        if (active) setError(caught instanceof Error ? caught.message : "Unable to load suppliers.");
      })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, [requestSuppliers]);

  function beginEdit(supplier: Supplier) {
    setEditingId(supplier.id);
    setForm({
      name: supplier.name,
      contactName: supplier.contactName ?? "",
      email: supplier.email ?? "",
      phone: supplier.phone ?? "",
    });
  }

  async function saveSupplier(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(editingId ? `/api/suppliers/${editingId}` : "/api/suppliers", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          contactName: form.contactName || null,
          email: form.email || null,
          phone: form.phone || null,
        }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Unable to save supplier.");
      setMessage(result.message);
      setForm(emptyForm);
      setEditingId(null);
      await loadSuppliers(search, pagination.page, statusFilter);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to save supplier.");
    } finally {
      setIsSaving(false);
    }
  }

  async function toggleActive() {
    if (!pendingStatus) return;
    const supplier = pendingStatus;
    setIsUpdatingStatus(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/suppliers/${supplier.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !supplier.isActive }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Unable to update supplier.");
      setMessage(result.message);
      setPendingStatus(null);
      await loadSuppliers(search, pagination.page, statusFilter);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to update supplier.");
      setPendingStatus(null);
    } finally {
      setIsUpdatingStatus(false);
    }
  }

  const inputClass =
    "mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 shadow-sm outline-none transition focus:border-[var(--app-brand)] focus:ring-4 focus:ring-emerald-500/10";

  return (
    <div className="space-y-6">
      <PageHeader
        actions={
          <form
            className="grid w-full gap-2 sm:w-auto sm:grid-cols-[minmax(13rem,1fr)_9rem_auto]"
            onSubmit={(event) => {
              event.preventDefault();
              void loadSuppliers(search, 1, statusFilter);
            }}
            role="search"
          >
            <label className="sr-only" htmlFor="supplier-search">Search suppliers</label>
            <input
              className="h-10 min-w-0 rounded-xl border border-slate-200 bg-white px-3 text-sm shadow-sm outline-none transition focus:border-[var(--app-brand)] focus:ring-4 focus:ring-emerald-500/10"
              id="supplier-search"
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search suppliers or contacts"
              type="search"
              value={search}
            />
            <label className="sr-only" htmlFor="supplier-status">Filter supplier status</label>
            <select
              className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm shadow-sm outline-none focus:border-[var(--app-brand)] focus:ring-4 focus:ring-emerald-500/10"
              id="supplier-status"
              onChange={(event) => {
                const nextStatus = event.target.value;
                setStatusFilter(nextStatus);
                void loadSuppliers(search, 1, nextStatus);
              }}
              value={statusFilter}
            >
              <option value="all">All statuses</option>
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </select>
            <button
              className="h-10 rounded-xl bg-[var(--app-brand-strong)] px-4 text-sm font-semibold text-white transition hover:bg-emerald-900 disabled:opacity-60"
              disabled={isLoading}
              type="submit"
            >
              Search
            </button>
            {(search || statusFilter !== "all") && (
              <button
                className="h-9 justify-self-start rounded-lg px-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 sm:col-span-3"
                disabled={isLoading}
                onClick={() => {
                  setSearch("");
                  setStatusFilter("all");
                  void loadSuppliers("", 1, "all");
                }}
                type="button"
              >
                Clear filters
              </button>
            )}
          </form>
        }
        description="Manage supplier contacts and review their purchase-order history."
        title="Supplier directory"
      />

      {error && <InlineFeedback kind="error">{error}</InlineFeedback>}
      {message && <InlineFeedback kind="success">{message}</InlineFeedback>}

      <div className={`grid items-start gap-5 ${canWrite ? "xl:grid-cols-[minmax(0,1.6fr)_minmax(19rem,0.8fr)]" : ""}`}>
        <section className="overflow-hidden rounded-2xl border border-[var(--app-line)] bg-white shadow-sm">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Suppliers</h2>
              <p className="mt-1 text-xs text-slate-500">
                {pagination.total} {pagination.total === 1 ? "supplier" : "suppliers"}
              </p>
            </div>
            {canWrite && (
              <button
                className="h-9 rounded-xl border border-emerald-200 px-3 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-50"
                onClick={() => {
                  setEditingId(null);
                  setForm(emptyForm);
                }}
                type="button"
              >
                Add supplier
              </button>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-sm">
              <thead className="bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3.5 sm:px-6">Supplier</th>
                  <th className="px-5 py-3.5">Contact</th>
                  <th className="px-5 py-3.5">Orders</th>
                  <th className="px-5 py-3.5">Status</th>
                  {canWrite && <th className="px-5 py-3.5">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {isLoading ? (
                  <tr>
                    <td colSpan={canWrite ? 5 : 4}>
                      <StatePanel description="Loading supplier records." loading title="Loading suppliers" />
                    </td>
                  </tr>
                ) : suppliers.length === 0 ? (
                  <tr>
                    <td colSpan={canWrite ? 5 : 4}>
                      <StatePanel
                        action={error ? (
                          <button
                            className="h-9 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                            onClick={() => void loadSuppliers(search, pagination.page, statusFilter)}
                            type="button"
                          >
                            Try again
                          </button>
                        ) : undefined}
                        description={
                          error
                            ? "Check the connection and retry, or adjust the search and status filters."
                            : search || statusFilter !== "all"
                              ? "Try changing the search text or status filter."
                              : canWrite
                                ? "Add a supplier to make it available for purchasing."
                                : "Supplier records will appear here when available."
                        }
                        title={error ? "Suppliers could not be loaded" : search || statusFilter !== "all" ? "No matching suppliers" : "No suppliers yet"}
                      />
                    </td>
                  </tr>
                ) : suppliers.map((supplier) => (
                  <tr className="transition-colors hover:bg-slate-50/70" key={supplier.id}>
                    <td className="px-5 py-4 sm:px-6">
                      <p className="font-semibold text-slate-900">{supplier.name}</p>
                      <p className="mt-1 text-xs text-slate-500">{supplier.email || "No email provided"}</p>
                    </td>
                    <td className="px-5 py-4 text-[13px] text-slate-600">
                      {supplier.contactName || "No contact name"}
                      {supplier.phone && <p className="mt-1 text-xs text-slate-500">{supplier.phone}</p>}
                    </td>
                    <td className="px-5 py-4 text-[13px] tabular-nums text-slate-600">
                      {supplier._count.purchaseOrders}
                    </td>
                    <td className="px-5 py-4">
                      <StatusBadge tone={supplier.isActive ? "success" : "neutral"}>
                        {supplier.isActive ? "Active" : "Inactive"}
                      </StatusBadge>
                    </td>
                    {canWrite && (
                      <td className="px-5 py-4">
                        <div className="flex flex-wrap gap-x-4 gap-y-2">
                          <button
                            className="text-xs font-semibold text-emerald-800 transition hover:text-emerald-950"
                            onClick={() => beginEdit(supplier)}
                            type="button"
                          >
                            Edit
                          </button>
                          <button
                            className={`text-xs font-semibold ${supplier.isActive ? "text-rose-700 hover:text-rose-900" : "text-slate-600 hover:text-slate-900"}`}
                            onClick={() => setPendingStatus(supplier)}
                            type="button"
                          >
                            {supplier.isActive ? "Deactivate" : "Activate"}
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PaginationControls
            disabled={isLoading}
            limit={pagination.limit}
            onPageChange={(page) => void loadSuppliers(search, page, statusFilter)}
            page={pagination.page}
            total={pagination.total}
            totalPages={pagination.totalPages}
          />
        </section>

        {canWrite && (
          <section className="h-fit rounded-2xl border border-[var(--app-line)] bg-white p-5 shadow-sm sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  {editingId ? "Edit supplier" : "Add supplier"}
                </h2>
                <p className="mt-1 text-xs leading-5 text-slate-500">
                  Keep contact details current for purchase orders.
                </p>
              </div>
              {editingId && (
                <button
                  className="rounded-lg px-2 py-1 text-xs font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
                  onClick={() => {
                    setEditingId(null);
                    setForm(emptyForm);
                  }}
                  type="button"
                >
                  Cancel
                </button>
              )}
            </div>
            <form className="mt-5 space-y-4" onSubmit={saveSupplier}>
              <label className="block text-[13px] font-medium text-slate-700">
                Supplier name
                <input className={inputClass} maxLength={160} onChange={(event) => setForm({ ...form, name: event.target.value })} required value={form.name} />
              </label>
              <label className="block text-[13px] font-medium text-slate-700">
                Contact name
                <input className={inputClass} maxLength={120} onChange={(event) => setForm({ ...form, contactName: event.target.value })} value={form.contactName} />
              </label>
              <label className="block text-[13px] font-medium text-slate-700">
                Email
                <input className={inputClass} maxLength={320} onChange={(event) => setForm({ ...form, email: event.target.value })} type="email" value={form.email} />
              </label>
              <label className="block text-[13px] font-medium text-slate-700">
                Phone
                <input className={inputClass} maxLength={32} onChange={(event) => setForm({ ...form, phone: event.target.value })} value={form.phone} />
              </label>
              <button className="h-11 w-full rounded-xl bg-[var(--app-brand-strong)] px-4 text-sm font-semibold text-white transition hover:bg-emerald-900 disabled:cursor-wait disabled:opacity-60" disabled={isSaving} type="submit">
                {isSaving ? "Saving..." : editingId ? "Save changes" : "Create supplier"}
              </button>
            </form>
          </section>
        )}
      </div>

      {pendingStatus && (
        <ConfirmationDialog
          busy={isUpdatingStatus}
          confirmLabel={pendingStatus.isActive ? "Deactivate supplier" : "Activate supplier"}
          destructive={pendingStatus.isActive}
          description={pendingStatus.isActive
            ? `Deactivate “${pendingStatus.name}”? Existing purchase history will remain unchanged.`
            : `Reactivate “${pendingStatus.name}” for new purchasing activity?`}
          onCancel={() => setPendingStatus(null)}
          onConfirm={() => void toggleActive()}
          title={pendingStatus.isActive ? "Deactivate supplier" : "Activate supplier"}
        />
      )}
    </div>
  );
}
