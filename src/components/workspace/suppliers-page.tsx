"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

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

const emptyForm: SupplierForm = { name: "", contactName: "", email: "", phone: "" };

export default function SuppliersPage() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [search, setSearch] = useState("");
  const [form, setForm] = useState<SupplierForm>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const requestSuppliers = useCallback(async (term = ""): Promise<Supplier[]> => {
    const response = await fetch(`/api/suppliers?limit=100&search=${encodeURIComponent(term)}`);
    const result = await response.json();
    if (!response.ok || !result.success) throw new Error(result.message || "Unable to load suppliers.");
    return result.data;
  }, []);

  const loadSuppliers = useCallback(async (term = "") => {
    try {
      setSuppliers(await requestSuppliers(term));
      setError("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load suppliers.");
    } finally {
      setIsLoading(false);
    }
  }, [requestSuppliers]);

  useEffect(() => {
    let active = true;
    requestSuppliers()
      .then((data) => { if (active) setSuppliers(data); })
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
      setForm(emptyForm);
      setEditingId(null);
      await loadSuppliers(search);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to save supplier.");
    } finally {
      setIsSaving(false);
    }
  }

  async function toggleActive(supplier: Supplier) {
    setError("");
    try {
      const response = await fetch(`/api/suppliers/${supplier.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !supplier.isActive }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Unable to update supplier.");
      await loadSuppliers(search);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to update supplier.");
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Supplier directory</h2>
            <p className="mt-1 text-sm text-slate-500">Maintain supplier contacts used by purchasing.</p>
          </div>
          <form
            className="flex gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              void loadSuppliers(search);
            }}
          >
            <input
              aria-label="Search suppliers"
              className="h-10 min-w-0 rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-emerald-600 sm:w-64"
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search suppliers"
              value={search}
            />
            <button className="rounded-lg border border-slate-200 px-3 text-sm font-medium hover:bg-slate-50" type="submit">
              Search
            </button>
          </form>
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(18rem,0.8fr)]">
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 px-5 py-4">
            <h2 className="text-sm font-semibold text-slate-900">Suppliers</h2>
          </div>
          {error && <p className="mx-5 mt-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700" role="alert">{error}</p>}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="bg-slate-50 text-xs font-medium uppercase tracking-wide text-slate-500">
                <tr><th className="px-5 py-3">Supplier</th><th className="px-5 py-3">Contact</th><th className="px-5 py-3">Orders</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Actions</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {isLoading ? (
                  <tr><td className="px-5 py-8 text-slate-500" colSpan={5}>Loading suppliers...</td></tr>
                ) : suppliers.length === 0 ? (
                  <tr><td className="px-5 py-10 text-center text-slate-500" colSpan={5}>No suppliers found. Add one to start using purchase orders.</td></tr>
                ) : suppliers.map((supplier) => (
                  <tr key={supplier.id}>
                    <td className="px-5 py-4"><p className="font-medium text-slate-900">{supplier.name}</p><p className="mt-1 text-xs text-slate-500">{supplier.email || "No email"}</p></td>
                    <td className="px-5 py-4 text-slate-600">{supplier.contactName || supplier.phone || "—"}</td>
                    <td className="px-5 py-4 text-slate-600">{supplier._count.purchaseOrders}</td>
                    <td className="px-5 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-medium ${supplier.isActive ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>{supplier.isActive ? "Active" : "Inactive"}</span></td>
                    <td className="px-5 py-4"><div className="flex gap-3"><button className="text-xs font-semibold text-emerald-700 hover:text-emerald-900" onClick={() => beginEdit(supplier)} type="button">Edit</button><button className="text-xs font-semibold text-slate-500 hover:text-slate-900" onClick={() => void toggleActive(supplier)} type="button">{supplier.isActive ? "Deactivate" : "Activate"}</button></div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-900">{editingId ? "Edit supplier" : "Add supplier"}</h2>
          <form className="mt-4 space-y-4" onSubmit={saveSupplier}>
            <label className="block text-xs font-medium text-slate-700">Supplier name<input className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm" maxLength={160} onChange={(event) => setForm({ ...form, name: event.target.value })} required value={form.name} /></label>
            <label className="block text-xs font-medium text-slate-700">Contact name<input className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm" maxLength={120} onChange={(event) => setForm({ ...form, contactName: event.target.value })} value={form.contactName} /></label>
            <label className="block text-xs font-medium text-slate-700">Email<input className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm" maxLength={320} onChange={(event) => setForm({ ...form, email: event.target.value })} type="email" value={form.email} /></label>
            <label className="block text-xs font-medium text-slate-700">Phone<input className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm" maxLength={32} onChange={(event) => setForm({ ...form, phone: event.target.value })} value={form.phone} /></label>
            <div className="flex gap-2 pt-1">
              <button className="h-10 flex-1 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60" disabled={isSaving} type="submit">{isSaving ? "Saving..." : editingId ? "Save changes" : "Create supplier"}</button>
              {editingId && <button className="h-10 rounded-lg border border-slate-200 px-3 text-sm font-medium" onClick={() => { setEditingId(null); setForm(emptyForm); }} type="button">Cancel</button>}
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
