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

type CatalogModule = "products" | "categories" | "branches" | "warehouses";
type CatalogItem = {
  id: string;
  name: string;
  code?: string;
  sku?: string;
  description?: string | null;
  brand?: string | null;
  unit?: string;
  categoryId?: string | null;
  branchId?: string;
  isActive: boolean;
  category?: { name: string } | null;
  branch?: { name: string; code?: string };
  _count?: { products?: number; warehouses?: number; inventory?: number };
};
type Option = { id: string; name: string; code?: string };
type Field = { key: string; label: string; required?: boolean; type?: "select"; options?: Option[]; maxLength?: number };
type CatalogPagination = { page: number; limit: number; total: number; totalPages: number };

const singularTitles: Record<CatalogModule, string> = {
  products: "product",
  categories: "category",
  branches: "branch",
  warehouses: "warehouse",
};

const fieldDefinitions: Record<CatalogModule, Array<Omit<Field, "options">>> = {
  products: [
    { key: "sku", label: "SKU", required: true, maxLength: 64 },
    { key: "name", label: "Product name", required: true, maxLength: 200 },
    { key: "categoryId", label: "Category", type: "select" },
    { key: "brand", label: "Brand", maxLength: 120 },
    { key: "unit", label: "Unit", required: true, maxLength: 24 },
    { key: "description", label: "Description", maxLength: 1000 },
  ],
  categories: [
    { key: "name", label: "Category name", required: true, maxLength: 100 },
    { key: "description", label: "Description", maxLength: 500 },
  ],
  branches: [
    { key: "code", label: "Branch code", required: true, maxLength: 20 },
    { key: "name", label: "Branch name", required: true, maxLength: 120 },
  ],
  warehouses: [
    { key: "branchId", label: "Branch", type: "select", required: true },
    { key: "name", label: "Warehouse name", required: true, maxLength: 120 },
  ],
};

const emptyValues: Record<CatalogModule, Record<string, string>> = {
  products: { sku: "", name: "", categoryId: "", brand: "", unit: "pcs", description: "" },
  categories: { name: "", description: "" },
  branches: { code: "", name: "" },
  warehouses: { branchId: "", name: "" },
};

export default function CatalogPage({
  module,
  title,
  canWrite,
  canReadOptions,
}: {
  module: CatalogModule;
  title: string;
  canWrite: boolean;
  canReadOptions: boolean;
}) {
  const [items, setItems] = useState<CatalogItem[]>([]);
  const [options, setOptions] = useState<Option[]>([]);
  const [form, setForm] = useState<Record<string, string>>(emptyValues[module]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [pagination, setPagination] = useState<CatalogPagination>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0,
  });
  const [pendingStatus, setPendingStatus] = useState<CatalogItem | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  const fetchItems = useCallback(async (
    term = "",
    page = 1,
    status = "all",
  ): Promise<{ items: CatalogItem[]; pagination: CatalogPagination }> => {
    const params = new URLSearchParams({
      page: String(page),
      limit: "20",
    });
    if (term.trim()) params.set("search", term.trim());
    if (status !== "all") params.set("isActive", status);

    const response = await fetch(`/api/${module}?${params.toString()}`);
    const result = await response.json();
    if (!response.ok || !result.success) throw new Error(result.message || `Unable to load ${title.toLowerCase()}.`);
    if (!result.pagination) throw new Error(`The ${title.toLowerCase()} response is missing pagination data.`);
    return { items: result.data, pagination: result.pagination };
  }, [module, title]);

  const loadItems = useCallback(async (
    term = search,
    page = 1,
    status = statusFilter,
  ) => {
    setLoading(true);
    try {
      let result = await fetchItems(term, page, status);
      if (result.pagination.totalPages > 0 && page > result.pagination.totalPages) {
        result = await fetchItems(term, result.pagination.totalPages, status);
      }
      setItems(result.items);
      setPagination(result.pagination);
      setError("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : `Unable to load ${title.toLowerCase()}.`);
    } finally {
      setLoading(false);
    }
  }, [fetchItems, search, statusFilter, title]);

  const fetchOptions = useCallback(async (): Promise<Option[]> => {
    if (!canReadOptions) return [];
    const endpoint = module === "products" ? "/api/categories?limit=100&isActive=true" : "/api/branches?limit=100&isActive=true";
    const response = await fetch(endpoint);
    const result = await response.json();
    if (!response.ok || !result.success) throw new Error(result.message || "Unable to load form options.");
    return result.data;
  }, [canReadOptions, module]);

  useEffect(() => {
    let active = true;
    Promise.all([fetchItems("", 1, "all"), fetchOptions()])
      .then(([result, optionData]) => {
        if (active) {
          setItems(result.items);
          setPagination(result.pagination);
          setOptions(optionData);
        }
      })
      .catch((caught: unknown) => {
        if (active) setError(caught instanceof Error ? caught.message : `Unable to load ${title.toLowerCase()}.`);
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [fetchItems, fetchOptions, title]);

  function startEdit(item: CatalogItem) {
    const next = { ...emptyValues[module] };
    for (const key of Object.keys(next)) {
      const value = item[key as keyof CatalogItem];
      next[key] = value == null ? "" : String(value);
    }
    setForm(next);
    setEditingId(item.id);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const payload: Record<string, string | null> = { ...form };
      if (module === "products") {
        payload.categoryId = form.categoryId || null;
        payload.brand = form.brand || null;
        payload.description = form.description || null;
      }
      if (module === "categories") payload.description = form.description || null;
      const response = await fetch(editingId ? `/api/${module}/${editingId}` : `/api/${module}`, {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || `Unable to save ${title.toLowerCase()}.`);
      setForm({ ...emptyValues[module] });
      setEditingId(null);
      await loadItems(search);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : `Unable to save ${title.toLowerCase()}.`);
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive() {
    if (!pendingStatus) return;
    const item = pendingStatus;
    setIsUpdatingStatus(true);
    setError("");
    try {
      const response = await fetch(`/api/${module}/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !item.isActive }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Unable to update status.");
      setPendingStatus(null);
      await loadItems(search, pagination.page, statusFilter);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to update status.");
      setPendingStatus(null);
    } finally {
      setIsUpdatingStatus(false);
    }
  }

  const fields: Field[] = fieldDefinitions[module].map((field) => ({
    ...field,
    options: field.type === "select" ? options : undefined,
  }));
  const canShowForm = canWrite && (module !== "warehouses" || canReadOptions);
  const inputClass =
    "mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-[var(--app-brand)] focus:ring-4 focus:ring-emerald-500/10";
  const singularTitle = singularTitles[module];

  return (
    <div className="space-y-6">
      <PageHeader
        actions={
          <form
            className="grid w-full grid-cols-1 gap-2 sm:w-auto sm:grid-cols-[minmax(12rem,1fr)_9rem_auto]"
            onSubmit={(event) => {
              event.preventDefault();
              void loadItems(search, 1, statusFilter);
            }}
            role="search"
          >
            <label className="sr-only" htmlFor={`${module}-search`}>Search {title.toLowerCase()}</label>
            <input
              className="h-10 min-w-0 rounded-xl border border-slate-200 bg-white px-3 text-sm shadow-sm outline-none transition placeholder:text-slate-400 focus:border-[var(--app-brand)] focus:ring-4 focus:ring-emerald-500/10"
              id={`${module}-search`}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={`Search ${title.toLowerCase()}`}
              type="search"
              value={search}
            />
            <label className="sr-only" htmlFor={`${module}-status`}>Filter by status</label>
            <select
              className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm shadow-sm outline-none focus:border-[var(--app-brand)] focus:ring-4 focus:ring-emerald-500/10"
              id={`${module}-status`}
              onChange={(event) => {
                const nextStatus = event.target.value;
                setStatusFilter(nextStatus);
                void loadItems(search, 1, nextStatus);
              }}
              value={statusFilter}
            >
              <option value="all">All statuses</option>
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </select>
            <button
              className="h-10 rounded-xl bg-[var(--app-brand-strong)] px-4 text-sm font-semibold text-white transition hover:bg-emerald-900"
              type="submit"
            >
              Search
            </button>
            {(search || statusFilter !== "all") && (
              <button
                className="h-10 rounded-xl px-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 sm:col-span-3"
                onClick={() => {
                  setSearch("");
                  setStatusFilter("all");
                  void loadItems("", 1, "all");
                }}
                type="button"
              >
                Clear filters
              </button>
            )}
          </form>
        }
        description="Search and filter records, review linked inventory, and update active status without deleting history."
        title={`${title} directory`}
      />

      {error && <InlineFeedback kind="error">{error}</InlineFeedback>}

      <div className={`grid items-start gap-5 ${canShowForm ? "xl:grid-cols-[minmax(0,1.6fr)_minmax(19rem,0.8fr)]" : ""}`}>
        <section className="overflow-hidden rounded-2xl border border-[var(--app-line)] bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4 sm:px-6">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
              <p className="mt-1 text-xs text-slate-500">
                {pagination.total}{" "}
                {pagination.total === 1 ? singularTitle : title.toLowerCase()}
              </p>
            </div>
            {canWrite && (
              <button
                className="h-9 rounded-xl border border-emerald-200 px-3 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-50"
                onClick={() => {
                  setEditingId(null);
                  setForm({ ...emptyValues[module] });
                }}
                type="button"
              >
                Add {singularTitle}
              </button>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-sm">
              <thead className="bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3.5 sm:px-6">Name / identifier</th>
                  <th className="px-5 py-3.5">Details</th>
                  <th className="px-5 py-3.5">Linked records</th>
                  <th className="px-5 py-3.5">Status</th>
                  {canWrite && <th className="px-5 py-3.5">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={canWrite ? 5 : 4}>
                      <StatePanel
                        description={`Fetching ${title.toLowerCase()} records.`}
                        loading
                        title={`Loading ${title.toLowerCase()}`}
                      />
                    </td>
                  </tr>
                ) : items.length === 0 ? (
                  <tr>
                    <td colSpan={canWrite ? 5 : 4}>
                      <StatePanel
                        description={
                          search || statusFilter !== "all"
                            ? "Try changing the search text or status filter."
                            : `There are no ${title.toLowerCase()} to show yet. Create one to start building this directory.`
                        }
                        title={
                          search || statusFilter !== "all"
                            ? "No matching records"
                            : `No ${title.toLowerCase()} yet`
                        }
                      />
                    </td>
                  </tr>
                ) : (
                  items.map((item) => {
                    const identifier =
                      module === "products"
                        ? item.sku
                        : module === "branches"
                          ? item.code
                          : undefined;
                    const details =
                      module === "products"
                        ? [item.category?.name, item.brand, item.unit].filter(Boolean).join(" · ")
                        : module === "warehouses"
                          ? item.branch?.name
                          : item.description;
                    const linkedCount =
                      module === "products"
                        ? item._count?.inventory
                        : module === "categories"
                          ? item._count?.products
                          : module === "branches"
                            ? item._count?.warehouses
                            : item._count?.inventory;

                    return (
                      <tr className="transition-colors hover:bg-slate-50/70" key={item.id}>
                        <td className="px-5 py-4 sm:px-6">
                          <p className="font-semibold text-slate-900">{item.name}</p>
                          {identifier && (
                            <p className="mt-1 font-mono text-xs text-slate-500">{identifier}</p>
                          )}
                        </td>
                        <td className="max-w-64 px-5 py-4 text-[13px] text-slate-600">
                          <span className="line-clamp-2">{details || "—"}</span>
                        </td>
                        <td className="px-5 py-4 text-[13px] tabular-nums text-slate-600">
                          {linkedCount ?? 0}
                        </td>
                        <td className="px-5 py-4">
                          <StatusBadge tone={item.isActive ? "success" : "neutral"}>
                            {item.isActive ? "Active" : "Inactive"}
                          </StatusBadge>
                        </td>
                        {canWrite && (
                          <td className="px-5 py-4">
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                              <button
                                className="text-xs font-semibold text-emerald-800 transition hover:text-emerald-950"
                                onClick={() => startEdit(item)}
                                type="button"
                              >
                                Edit
                              </button>
                              <button
                                className={`text-xs font-semibold transition ${
                                  item.isActive
                                    ? "text-rose-700 hover:text-rose-900"
                                    : "text-slate-600 hover:text-slate-900"
                                }`}
                                onClick={() => setPendingStatus(item)}
                                type="button"
                              >
                                {item.isActive ? "Deactivate" : "Activate"}
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          <PaginationControls
            disabled={loading}
            limit={pagination.limit}
            onPageChange={(nextPage) => void loadItems(search, nextPage, statusFilter)}
            page={pagination.page}
            total={pagination.total}
            totalPages={pagination.totalPages}
          />
        </section>

        {canShowForm && (
          <section className="h-fit rounded-2xl border border-[var(--app-line)] bg-white p-5 shadow-sm sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  {editingId ? `Edit ${singularTitle}` : `Add ${singularTitle}`}
                </h2>
                <p className="mt-1 text-xs leading-5 text-slate-500">
                  {editingId
                    ? "Update the record details below."
                    : "Enter the details to add a record to this directory."}
                </p>
              </div>
              {editingId && (
                <button
                  aria-label="Cancel editing"
                  className="rounded-lg px-2 py-1 text-xs font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
                  onClick={() => {
                    setEditingId(null);
                    setForm({ ...emptyValues[module] });
                  }}
                  type="button"
                >
                  Cancel
                </button>
              )}
            </div>
            <form className="mt-5 space-y-4" onSubmit={submit}>
              {fields.map((field) => (
                <label className="block text-[13px] font-medium text-slate-700" key={field.key}>
                  {field.label}
                  {field.type === "select" ? (
                    <select
                      className={inputClass}
                      onChange={(event) => setForm({ ...form, [field.key]: event.target.value })}
                      required={field.required}
                      value={form[field.key]}
                    >
                      <option value="">Select {field.label.toLowerCase()}</option>
                      {field.options?.map((option) => (
                        <option key={option.id} value={option.id}>
                          {option.code ? `${option.code} — ` : ""}
                          {option.name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      className={inputClass}
                      maxLength={field.maxLength}
                      onChange={(event) => setForm({ ...form, [field.key]: event.target.value })}
                      required={field.required}
                      value={form[field.key]}
                    />
                  )}
                </label>
              ))}
              <button
                className="h-11 w-full rounded-xl bg-[var(--app-brand-strong)] px-4 text-sm font-semibold text-white transition hover:bg-emerald-900 disabled:cursor-wait disabled:opacity-60"
                disabled={saving}
                type="submit"
              >
                {saving ? "Saving..." : editingId ? "Save changes" : `Create ${singularTitle}`}
              </button>
            </form>
          </section>
        )}
      </div>

      {pendingStatus && (
        <ConfirmationDialog
          busy={isUpdatingStatus}
          confirmLabel={pendingStatus.isActive ? "Deactivate record" : "Activate record"}
          destructive={pendingStatus.isActive}
          description={
            pendingStatus.isActive
              ? `Deactivate “${pendingStatus.name}”? It will remain in history, but may no longer be available for new operations.`
              : `Reactivate “${pendingStatus.name}” for new operations?`
          }
          onCancel={() => setPendingStatus(null)}
          onConfirm={() => void toggleActive()}
          title={pendingStatus.isActive ? `Deactivate ${singularTitle}` : `Activate ${singularTitle}`}
        />
      )}
    </div>
  );
}
