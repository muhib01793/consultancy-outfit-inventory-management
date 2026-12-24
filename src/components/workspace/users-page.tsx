"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

type UserItem = {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  roles: Array<{ role: { id: string; name: string; code: string } }>;
  branchAssignments: Array<{ branchId: string; branch: { name: string } }>;
  warehouseAssignments: Array<{ warehouseId: string; warehouse: { name: string } }>;
};
type RoleItem = {
  id: string;
  code: string;
  name: string;
  description: string | null;
  isSystem: boolean;
  _count: { users: number };
  permissions: Array<{ permission: { code: string; name: string } }>;
};
type Option = { id: string; name: string; code?: string };

const blankUser = { name: "", email: "", password: "", roleIds: [] as string[], branchIds: [] as string[], warehouseIds: [] as string[] };

export default function UsersPage() {
  const [users, setUsers] = useState<UserItem[]>([]);
  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [branches, setBranches] = useState<Option[]>([]);
  const [warehouses, setWarehouses] = useState<Option[]>([]);
  const [userForm, setUserForm] = useState(blankUser);
  const [roleForm, setRoleForm] = useState({ code: "", name: "", description: "", permissionCodes: "" });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const request = useCallback(async () => {
    const responses = await Promise.all([
      fetch("/api/users"), fetch("/api/roles"), fetch("/api/branches?limit=100"),
      fetch("/api/warehouses?limit=100"),
    ]);
    const results = await Promise.all(responses.map((response) => response.json()));
    const failed = responses.findIndex((response, index) => !response.ok || !results[index].success);
    if (failed >= 0) throw new Error(results[failed].message || "Unable to load user administration.");
    return {
      users: results[0].data as UserItem[],
      roles: results[1].data as RoleItem[],
      branches: results[2].data as Option[],
      warehouses: results[3].data as Option[],
    };
  }, []);

  const refresh = useCallback(async () => {
    const data = await request();
    setUsers(data.users);
    setRoles(data.roles);
    setBranches(data.branches);
    setWarehouses(data.warehouses);
    setError("");
  }, [request]);

  useEffect(() => {
    let active = true;
    request()
      .then((data) => {
        if (active) {
          setUsers(data.users);
          setRoles(data.roles);
          setBranches(data.branches);
          setWarehouses(data.warehouses);
        }
      })
      .catch((caught: unknown) => {
        if (active) setError(caught instanceof Error ? caught.message : "Unable to load user administration.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [request]);

  function editUser(user: UserItem) {
    setEditingId(user.id);
    setUserForm({
      name: user.name,
      email: user.email,
      password: "",
      roleIds: user.roles.map(({ role }) => role.id),
      branchIds: user.branchAssignments.map(({ branchId }) => branchId),
      warehouseIds: user.warehouseAssignments.map(({ warehouseId }) => warehouseId),
    });
  }

  async function saveUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const { password, ...userData } = userForm;
      const response = await fetch(editingId ? `/api/users/${editingId}` : "/api/users", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...userData, ...(password && { password }) }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Unable to save user.");
      setMessage(result.message);
      setEditingId(null);
      setUserForm(blankUser);
      await refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to save user.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(user: UserItem) {
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/users/${user.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !user.isActive }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Unable to update user.");
      setMessage(result.message);
      await refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to update user.");
    }
  }

  async function createRole(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/roles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: roleForm.code,
          name: roleForm.name,
          description: roleForm.description || null,
          permissionCodes: roleForm.permissionCodes.split(/[\n,]+/).map((code) => code.trim()).filter(Boolean),
        }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Unable to create role.");
      setMessage(result.message);
      setRoleForm({ code: "", name: "", description: "", permissionCodes: "" });
      await refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to create role.");
    } finally {
      setSaving(false);
    }
  }

  function updateSelection(key: "roleIds" | "branchIds" | "warehouseIds", selected: HTMLSelectElement) {
    const values = Array.from(selected.selectedOptions, (option) => option.value);
    setUserForm((current) => ({ ...current, [key]: values }));
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><h2 className="text-base font-semibold text-slate-900">Users and roles</h2><p className="mt-1 text-sm text-slate-500">Manage accounts, permissions, and branch or warehouse assignments. Role and account administration is restricted to Super Admins.</p></section>
      {error && <p className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700" role="alert">{error}</p>}
      {message && <p className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800" role="status">{message}</p>}
      <div className="grid gap-6 xl:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-900">{editingId ? "Edit user" : "Create user"}</h2>
          <form className="mt-4 grid gap-3 sm:grid-cols-2" onSubmit={saveUser}>
            <label className="text-xs font-medium text-slate-700">Name<input className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm" maxLength={120} minLength={2} onChange={(event) => setUserForm({ ...userForm, name: event.target.value })} required value={userForm.name} /></label>
            <label className="text-xs font-medium text-slate-700">Email<input className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm" onChange={(event) => setUserForm({ ...userForm, email: event.target.value })} required type="email" value={userForm.email} /></label>
            <label className="text-xs font-medium text-slate-700 sm:col-span-2">Password {editingId && <span className="font-normal text-slate-400">(leave blank to keep current)</span>}<input autoComplete="new-password" className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm" minLength={12} onChange={(event) => setUserForm({ ...userForm, password: event.target.value })} required={!editingId} type="password" value={userForm.password} /></label>
            <label className="text-xs font-medium text-slate-700">Roles<select className="mt-1.5 min-h-24 w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-sm" multiple onChange={(event) => updateSelection("roleIds", event.currentTarget)} required value={userForm.roleIds}>{roles.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}</select></label>
            <label className="text-xs font-medium text-slate-700">Branches<select className="mt-1.5 min-h-24 w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-sm" multiple onChange={(event) => updateSelection("branchIds", event.currentTarget)} value={userForm.branchIds}>{branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.code ? `${branch.code} — ` : ""}{branch.name}</option>)}</select></label>
            <label className="text-xs font-medium text-slate-700 sm:col-span-2">Warehouses<select className="mt-1.5 min-h-24 w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-sm" multiple onChange={(event) => updateSelection("warehouseIds", event.currentTarget)} value={userForm.warehouseIds}>{warehouses.map((warehouse) => <option key={warehouse.id} value={warehouse.id}>{warehouse.name}</option>)}</select></label>
            <div className="flex gap-2 sm:col-span-2"><button className="h-10 flex-1 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60" disabled={saving} type="submit">{saving ? "Saving..." : editingId ? "Save user" : "Create user"}</button>{editingId && <button className="h-10 rounded-lg border border-slate-200 px-3 text-sm" onClick={() => { setEditingId(null); setUserForm(blankUser); }} type="button">Cancel</button>}</div>
          </form>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-900">Create role</h2>
          <form className="mt-4 space-y-3" onSubmit={createRole}>
            <div className="grid gap-3 sm:grid-cols-2"><label className="text-xs font-medium text-slate-700">Role code<input className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm uppercase" maxLength={64} onChange={(event) => setRoleForm({ ...roleForm, code: event.target.value.toUpperCase() })} placeholder="INVENTORY_MANAGER" required value={roleForm.code} /></label><label className="text-xs font-medium text-slate-700">Role name<input className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm" maxLength={120} onChange={(event) => setRoleForm({ ...roleForm, name: event.target.value })} required value={roleForm.name} /></label></div>
            <label className="block text-xs font-medium text-slate-700">Description<input className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm" maxLength={500} onChange={(event) => setRoleForm({ ...roleForm, description: event.target.value })} value={roleForm.description} /></label>
            <label className="block text-xs font-medium text-slate-700">Permission codes <span className="font-normal text-slate-400">(comma or line separated)</span><textarea className="mt-1.5 min-h-28 w-full rounded-lg border border-slate-200 p-3 text-sm" onChange={(event) => setRoleForm({ ...roleForm, permissionCodes: event.target.value })} placeholder={"inventory.read\ninventory.write"} value={roleForm.permissionCodes} /></label>
            <button className="h-10 w-full rounded-lg border border-emerald-200 text-sm font-semibold text-emerald-800 hover:bg-emerald-50 disabled:opacity-60" disabled={saving} type="submit">Create role</button>
          </form>
        </section>
      </div>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-4"><h2 className="text-sm font-semibold text-slate-900">User accounts</h2></div>
        {loading ? <p className="p-6 text-sm text-slate-500">Loading users...</p> : users.length ? <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-5 py-3">User</th><th className="px-5 py-3">Roles</th><th className="px-5 py-3">Location access</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Actions</th></tr></thead><tbody className="divide-y divide-slate-100">{users.map((user) => <tr key={user.id}><td className="px-5 py-4"><p className="font-medium text-slate-900">{user.name}</p><p className="mt-1 text-xs text-slate-500">{user.email}</p></td><td className="px-5 py-4 text-slate-600">{user.roles.map(({ role }) => role.name).join(", ")}</td><td className="max-w-56 px-5 py-4 text-xs text-slate-500">{[...user.branchAssignments.map(({ branch }) => branch.name), ...user.warehouseAssignments.map(({ warehouse }) => warehouse.name)].join(", ") || "No location restrictions assigned"}</td><td className="px-5 py-4">{user.isActive ? "Active" : "Inactive"}</td><td className="px-5 py-4"><div className="flex gap-3"><button className="text-xs font-semibold text-emerald-700" onClick={() => editUser(user)} type="button">Edit</button><button className="text-xs font-semibold text-slate-500" onClick={() => void toggleActive(user)} type="button">{user.isActive ? "Deactivate" : "Activate"}</button></div></td></tr>)}</tbody></table></div> : <p className="p-8 text-sm text-slate-500">No user accounts found.</p>}
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-4"><h2 className="text-sm font-semibold text-slate-900">Defined roles</h2></div>
        <div className="grid gap-px bg-slate-100 md:grid-cols-2">{roles.map((role) => <article className="bg-white p-5" key={role.id}><div className="flex items-start justify-between gap-3"><div><h3 className="text-sm font-semibold text-slate-900">{role.name}</h3><p className="mt-1 font-mono text-xs text-slate-500">{role.code}</p></div><span className="text-xs text-slate-500">{role._count.users} users</span></div><p className="mt-3 text-xs leading-5 text-slate-500">{role.description || "No description"}</p><div className="mt-3 flex flex-wrap gap-1.5">{role.permissions.map(({ permission }) => <span className="rounded bg-slate-100 px-2 py-1 font-mono text-[10px] text-slate-600" key={permission.code}>{permission.code}</span>)}</div></article>)}</div>
      </section>
    </div>
  );
}
