"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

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
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const fetchItems = useCallback(async (term = ""): Promise<CatalogItem[]> => {
    const response = await fetch(`/api/${module}?limit=100&search=${encodeURIComponent(term)}`);
    const result = await response.json();
    if (!response.ok || !result.success) throw new Error(result.message || `Unable to load ${title.toLowerCase()}.`);
    return result.data;
  }, [module, title]);

  const loadItems = useCallback(async (term = "") => {
    try {
      setItems(await fetchItems(term));
      setError("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : `Unable to load ${title.toLowerCase()}.`);
    } finally {
      setLoading(false);
    }
  }, [fetchItems, title]);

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
    Promise.all([fetchItems(), fetchOptions()])
      .then(([data, optionData]) => {
        if (active) {
          setItems(data);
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

  async function toggleActive(item: CatalogItem) {
    setError("");
    try {
      const response = await fetch(`/api/${module}/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !item.isActive }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Unable to update status.");
      await loadItems(search);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to update status.");
    }
  }

  const fields: Field[] = fieldDefinitions[module].map((field) => ({
    ...field,
    options: field.type === "select" ? options : undefined,
  }));
  const canShowForm = canWrite && (module !== "warehouses" || canReadOptions);

  return (
    <div className="space-y-6">
      <section className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center">
        <div><h2 className="text-base font-semibold text-slate-900">{title}</h2><p className="mt-1 text-sm text-slate-500">Manage active records without deleting linked inventory or history.</p></div>
        <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); void loadItems(search); }}>
          <input aria-label={`Search ${title.toLowerCase()}`} className="h-10 min-w-0 rounded-lg border border-slate-200 px-3 text-sm sm:w-64" onChange={(event) => setSearch(event.target.value)} placeholder={`Search ${title.toLowerCase()}`} value={search} />
          <button className="rounded-lg border border-slate-200 px-3 text-sm font-medium hover:bg-slate-50" type="submit">Search</button>
        </form>
      </section>
      {error && <p className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700" role="alert">{error}</p>}
      <div className={`grid gap-6 ${canShowForm ? "xl:grid-cols-[minmax(0,1.6fr)_minmax(18rem,0.8fr)]" : ""}`}>
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 px-5 py-4"><h2 className="text-sm font-semibold text-slate-900">{title} directory</h2></div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-5 py-3">Name / identifier</th><th className="px-5 py-3">Details</th><th className="px-5 py-3">Linked records</th><th className="px-5 py-3">Status</th>{canWrite && <th className="px-5 py-3">Actions</th>}</tr></thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? <tr><td className="px-5 py-8 text-slate-500" colSpan={canWrite ? 5 : 4}>Loading records...</td></tr> : items.length ? items.map((item) => {
                  const identifier = module === "products" ? item.sku : module === "branches" ? item.code : undefined;
                  const details = module === "products" ? [item.category?.name, item.brand, item.unit].filter(Boolean).join(" · ") : module === "warehouses" ? item.branch?.name : item.description;
                  const linkedCount = module === "products" ? item._count?.inventory : module === "categories" ? item._count?.products : module === "branches" ? item._count?.warehouses : item._count?.inventory;
                  return <tr key={item.id}><td className="px-5 py-4"><p className="font-medium text-slate-900">{item.name}</p>{identifier && <p className="mt-1 font-mono text-xs text-slate-500">{identifier}</p>}</td><td className="px-5 py-4 text-slate-600">{details || "—"}</td><td className="px-5 py-4 text-slate-600">{linkedCount ?? 0}</td><td className="px-5 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-medium ${item.isActive ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>{item.isActive ? "Active" : "Inactive"}</span></td>{canWrite && <td className="px-5 py-4"><div className="flex gap-3"><button className="text-xs font-semibold text-emerald-700" onClick={() => startEdit(item)} type="button">Edit</button><button className="text-xs font-semibold text-slate-500" onClick={() => void toggleActive(item)} type="button">{item.isActive ? "Deactivate" : "Activate"}</button></div></td>}</tr>;
                }) : <tr><td className="px-5 py-10 text-center text-slate-500" colSpan={canWrite ? 5 : 4}>No records found.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
        {canShowForm && <section className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-900">{editingId ? `Edit ${title.slice(0, -1).toLowerCase()}` : `Add ${title.slice(0, -1).toLowerCase()}`}</h2>
          <form className="mt-4 space-y-4" onSubmit={submit}>
            {fields.map((field) => <label className="block text-xs font-medium text-slate-700" key={field.key}>{field.label}{field.type === "select" ? <select className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm" onChange={(event) => setForm({ ...form, [field.key]: event.target.value })} required={field.required} value={form[field.key]}><option value="">Select {field.label.toLowerCase()}</option>{field.options?.map((option) => <option key={option.id} value={option.id}>{option.code ? `${option.code} — ` : ""}{option.name}</option>)}</select> : <input className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm" maxLength={field.maxLength} onChange={(event) => setForm({ ...form, [field.key]: event.target.value })} required={field.required} value={form[field.key]} />}</label>)}
            <div className="flex gap-2"><button className="h-10 flex-1 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60" disabled={saving} type="submit">{saving ? "Saving..." : editingId ? "Save changes" : "Create"}</button>{editingId && <button className="h-10 rounded-lg border border-slate-200 px-3 text-sm" onClick={() => { setEditingId(null); setForm({ ...emptyValues[module] }); }} type="button">Cancel</button>}</div>
          </form>
        </section>}
      </div>
    </div>
  );
}
