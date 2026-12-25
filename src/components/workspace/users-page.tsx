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
type UserPagination = { page: number; limit: number; total: number; totalPages: number };
type UserForm = {
  name: string;
  email: string;
  password: string;
  roleIds: string[];
  branchIds: string[];
  warehouseIds: string[];
};

const blankUser: UserForm = {
  name: "",
  email: "",
  password: "",
  roleIds: [],
  branchIds: [],
  warehouseIds: [],
};
const fieldClass = "mt-1.5 block h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm shadow-sm outline-none transition focus:border-[var(--app-brand)] focus:ring-4 focus:ring-emerald-500/10 disabled:bg-slate-50";
const multiSelectClass = "mt-1.5 block min-h-28 w-full rounded-xl border border-slate-200 bg-white px-2 py-2 text-sm shadow-sm outline-none focus:border-[var(--app-brand)] focus:ring-4 focus:ring-emerald-500/10 disabled:bg-slate-50";
const labelClass = "block text-[13px] font-medium text-slate-600";

export default function UsersPage() {
  const [users, setUsers] = useState<UserItem[]>([]);
  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [branches, setBranches] = useState<Option[]>([]);
  const [warehouses, setWarehouses] = useState<Option[]>([]);
  const [userForm, setUserForm] = useState<UserForm>(blankUser);
  const [roleForm, setRoleForm] = useState({ code: "", name: "", description: "", permissionCodes: "" });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingRoleId, setEditingRoleId] = useState<string | null>(null);
  const [pendingUser, setPendingUser] = useState<UserItem | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [appliedStatusFilter, setAppliedStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [userPagination, setUserPagination] = useState<UserPagination | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [togglingId, setTogglingId] = useState("");

  const request = useCallback(async (
    requestedPage = 1,
    searchTerm = "",
    accountStatus = "all",
  ) => {
    const userParams = new URLSearchParams({
      page: String(requestedPage),
      limit: "20",
    });
    if (searchTerm.trim()) userParams.set("search", searchTerm.trim());
    if (accountStatus !== "all") userParams.set("status", accountStatus);
    const responses = await Promise.all([
      fetch(`/api/users?${userParams.toString()}`),
      fetch("/api/roles"),
      fetch("/api/branches?limit=100"),
      fetch("/api/warehouses?limit=100"),
    ]);
    const results = await Promise.all(responses.map((response) => response.json()));
    const failed = responses.findIndex((response, index) => !response.ok || !results[index].success);
    if (failed >= 0) throw new Error(results[failed].message || "Unable to load user administration.");
    return {
      users: results[0].data as UserItem[],
      pagination: results[0].pagination as UserPagination,
      roles: results[1].data as RoleItem[],
      branches: results[2].data as Option[],
      warehouses: results[3].data as Option[],
    };
  }, []);

  const refresh = useCallback(async (
    requestedPage = 1,
    searchTerm = "",
    accountStatus = "all",
  ) => {
    const data = await request(requestedPage, searchTerm, accountStatus);
    setUsers(data.users);
    setUserPagination(data.pagination);
    setPage(data.pagination.page);
    setRoles(data.roles);
    setBranches(data.branches);
    setWarehouses(data.warehouses);
    setError("");
  }, [request]);

  useEffect(() => {
    let active = true;
    request(1, "", "all")
      .then((data) => {
        if (active) {
          setUsers(data.users);
          setUserPagination(data.pagination);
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

  async function reloadUsers(requestedPage: number, searchTerm: string, accountStatus: string) {
    setLoading(true);
    setError("");
    try {
      await refresh(requestedPage, searchTerm, accountStatus);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load user administration.");
    } finally {
      setLoading(false);
    }
  }

  function applyUserFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAppliedSearch(search);
    setAppliedStatusFilter(statusFilter);
    void reloadUsers(1, search, statusFilter);
  }

  function resetUserFilters() {
    setSearch("");
    setStatusFilter("all");
    setAppliedSearch("");
    setAppliedStatusFilter("all");
    void reloadUsers(1, "", "all");
  }

  function editUser(user: UserItem) {
    setError("");
    setMessage("");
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

  function cancelEdit() {
    setEditingId(null);
    setUserForm(blankUser);
  }

  function editRole(role: RoleItem) {
    setError("");
    setMessage("");
    setEditingRoleId(role.id);
    setRoleForm({
      code: role.code,
      name: role.name,
      description: role.description ?? "",
      permissionCodes: role.permissions.map(({ permission }) => permission.code).join("\n"),
    });
  }

  function cancelRoleEdit() {
    setEditingRoleId(null);
    setRoleForm({ code: "", name: "", description: "", permissionCodes: "" });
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
      cancelEdit();
      await refresh(1, appliedSearch, appliedStatusFilter);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to save user.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive() {
    if (!pendingUser) return;
    const user = pendingUser;
    setTogglingId(user.id);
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
      setPendingUser(null);
      await refresh(1, appliedSearch, appliedStatusFilter);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to update user.");
    } finally {
      setTogglingId("");
    }
  }

  async function saveRole(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(editingRoleId ? `/api/roles/${editingRoleId}` : "/api/roles", {
        method: editingRoleId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: roleForm.code,
          name: roleForm.name,
          description: roleForm.description || null,
          permissionCodes: roleForm.permissionCodes.split(/[\n,]+/).map((code) => code.trim()).filter(Boolean),
        }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Unable to save role.");
      setMessage(result.message);
      cancelRoleEdit();
      await refresh(1, appliedSearch, appliedStatusFilter);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to save role.");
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
      <PageHeader
        actions={
          <button
            className="h-10 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            disabled={loading || saving || togglingId !== ""}
            onClick={() => {
              void reloadUsers(1, appliedSearch, appliedStatusFilter);
            }}
            type="button"
          >
            Refresh data
          </button>
        }
        description="Manage account access, role permissions, and branch or warehouse assignments. Administration is restricted to Super Admins."
        title="Users & roles"
      />

      {error && <InlineFeedback kind="error">{error}</InlineFeedback>}
      {message && <InlineFeedback kind="success">{message}</InlineFeedback>}
      {loading && users.length === 0 && roles.length === 0 ? (
        <StatePanel description="Loading accounts, roles, and location assignments." loading title="Loading access administration" />
      ) : error && users.length === 0 && roles.length === 0 ? (
        <StatePanel
          action={
            <button
              className="h-9 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
              onClick={() => {
                  void reloadUsers(1, appliedSearch, appliedStatusFilter);
              }}
              type="button"
            >
              Try again
            </button>
          }
          description="Check the administration services and try again."
          title="Access data could not be loaded"
        />
      ) : (
        <>
          <section aria-label="Account overview" className="grid gap-4 sm:grid-cols-3">
            {[
              { label: "Matching accounts", value: userPagination?.total ?? 0, detail: "Using current filters" },
              { label: "Defined roles", value: roles.length, detail: "Available for assignment" },
              { label: "Assignable locations", value: branches.length + warehouses.length, detail: "Branches and warehouses" },
            ].map((stat) => (
              <article className="rounded-2xl border border-[var(--app-line)] bg-white p-5 shadow-sm" key={stat.label}>
                <p className="text-[13px] font-medium text-slate-500">{stat.label}</p>
                <p className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">{stat.value}</p>
                <p className="mt-1 text-xs text-slate-400">{stat.detail}</p>
              </article>
            ))}
          </section>

          <div className="grid items-start gap-5 xl:grid-cols-2">
            <section className="rounded-2xl border border-[var(--app-line)] bg-white p-5 shadow-sm sm:p-6">
              <div className="mb-5">
                <h2 className="text-base font-semibold text-slate-900">{editingId ? "Edit user account" : "Create user account"}</h2>
                <p className="mt-1 text-sm text-slate-500">Set roles and location assignments for this account.</p>
              </div>
              <form className="grid gap-4 sm:grid-cols-2" onSubmit={saveUser}>
                <label className={labelClass}>
                  Full name
                  <input autoComplete="name" className={fieldClass} disabled={loading || saving} maxLength={120} minLength={2} onChange={(event) => setUserForm((current) => ({ ...current, name: event.target.value }))} required value={userForm.name} />
                </label>
                <label className={labelClass}>
                  Email address
                  <input autoComplete="email" className={fieldClass} disabled={loading || saving} onChange={(event) => setUserForm((current) => ({ ...current, email: event.target.value }))} required type="email" value={userForm.email} />
                </label>
                <label className={`${labelClass} sm:col-span-2`}>
                  Password {editingId && <span className="font-normal text-slate-400">(leave blank to keep current)</span>}
                  <input autoComplete="new-password" className={fieldClass} disabled={loading || saving} minLength={12} onChange={(event) => setUserForm((current) => ({ ...current, password: event.target.value }))} required={!editingId} type="password" value={userForm.password} />
                  <span className="mt-1 block text-xs font-normal text-slate-400">Use at least 12 characters.</span>
                </label>
                <label className={labelClass}>
                  Roles <span className="font-normal text-slate-400">(required)</span>
                  <select className={multiSelectClass} disabled={loading || saving} multiple onChange={(event) => updateSelection("roleIds", event.currentTarget)} required value={userForm.roleIds}>
                    {roles.map((role) => <option key={role.id} value={role.id}>{role.name} · {role.code}</option>)}
                  </select>
                  <span className="mt-1 block text-xs font-normal text-slate-400">Use Ctrl or Command to select multiple.</span>
                </label>
                <label className={labelClass}>
                  Branch access
                  <select className={multiSelectClass} disabled={loading || saving} multiple onChange={(event) => updateSelection("branchIds", event.currentTarget)} value={userForm.branchIds}>
                    {branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.code ? `${branch.code} — ` : ""}{branch.name}</option>)}
                  </select>
                  <span className="mt-1 block text-xs font-normal text-slate-400">No selection means no branch assignment.</span>
                </label>
                <label className={`${labelClass} sm:col-span-2`}>
                  Warehouse access
                  <select className={multiSelectClass} disabled={loading || saving} multiple onChange={(event) => updateSelection("warehouseIds", event.currentTarget)} value={userForm.warehouseIds}>
                    {warehouses.map((warehouse) => <option key={warehouse.id} value={warehouse.id}>{warehouse.name}</option>)}
                  </select>
                </label>
                <div className="flex flex-wrap gap-2 pt-1 sm:col-span-2">
                  <button className="h-10 flex-1 rounded-xl bg-[var(--app-brand-strong)] px-4 text-sm font-semibold text-white transition hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-60" disabled={saving || loading} type="submit">
                    {saving ? "Saving…" : editingId ? "Save changes" : "Create account"}
                  </button>
                  {editingId && (
                    <button className="h-10 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50" onClick={cancelEdit} type="button">
                      Cancel
                    </button>
                  )}
                </div>
              </form>
            </section>

            <section className="rounded-2xl border border-[var(--app-line)] bg-white p-5 shadow-sm sm:p-6">
              <div className="mb-5">
                <h2 className="text-base font-semibold text-slate-900">{editingRoleId ? "Edit role" : "Create a role"}</h2>
                <p className="mt-1 text-sm text-slate-500">Define a reusable role and its permission codes.</p>
              </div>
              <form className="space-y-4" onSubmit={saveRole}>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className={labelClass}>
                    Role code
                    <input className={`${fieldClass} font-mono uppercase`} disabled={loading || saving} maxLength={64} onChange={(event) => setRoleForm((current) => ({ ...current, code: event.target.value.toUpperCase() }))} placeholder="INVENTORY_MANAGER" required value={roleForm.code} />
                  </label>
                  <label className={labelClass}>
                    Role name
                    <input className={fieldClass} disabled={loading || saving} maxLength={120} onChange={(event) => setRoleForm((current) => ({ ...current, name: event.target.value }))} required value={roleForm.name} />
                  </label>
                </div>
                <label className={labelClass}>
                  Description
                  <input className={fieldClass} disabled={loading || saving} maxLength={500} onChange={(event) => setRoleForm((current) => ({ ...current, description: event.target.value }))} value={roleForm.description} />
                </label>
                <label className={labelClass}>
                  Permission codes <span className="font-normal text-slate-400">(comma or line separated)</span>
                  <textarea className="mt-1.5 block min-h-36 w-full rounded-xl border border-slate-200 p-3 font-mono text-sm shadow-sm outline-none transition placeholder:font-sans placeholder:text-slate-400 focus:border-[var(--app-brand)] focus:ring-4 focus:ring-emerald-500/10 disabled:bg-slate-50" disabled={loading || saving} onChange={(event) => setRoleForm((current) => ({ ...current, permissionCodes: event.target.value }))} placeholder={"inventory.read\ninventory.write"} value={roleForm.permissionCodes} />
                  <span className="mt-1 block text-xs font-normal leading-5 text-slate-400">Codes not already defined are registered when this role is created.</span>
                </label>
                <div className="flex gap-2">
                  <button className="h-10 flex-1 rounded-xl border border-emerald-200 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-60" disabled={saving || loading} type="submit">
                    {saving ? "Saving…" : editingRoleId ? "Save role changes" : "Create role"}
                  </button>
                  {editingRoleId && <button className="h-10 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50" onClick={cancelRoleEdit} type="button">Cancel</button>}
                </div>
              </form>
            </section>
          </div>

          <section className="overflow-hidden rounded-2xl border border-[var(--app-line)] bg-white shadow-sm">
            <div className="flex flex-col gap-4 border-b border-slate-100 px-5 py-5 sm:flex-row sm:items-end sm:justify-between sm:px-6">
              <div>
                <h2 className="text-base font-semibold text-slate-900">User accounts</h2>
                <p className="mt-1 text-sm text-slate-500">{userPagination?.total ?? 0} matching accounts</p>
              </div>
              <form className="grid gap-2 sm:grid-cols-[minmax(14rem,1fr)_10rem_auto_auto]" onSubmit={applyUserFilters}>
                <label>
                  <span className="sr-only">Search accounts</span>
                  <input className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm shadow-sm outline-none focus:border-[var(--app-brand)] focus:ring-4 focus:ring-emerald-500/10" disabled={loading} onChange={(event) => setSearch(event.target.value)} placeholder="Search name, email, role, location" type="search" value={search} />
                </label>
                <label>
                  <span className="sr-only">Filter by account status</span>
                  <select className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm shadow-sm outline-none focus:border-[var(--app-brand)] focus:ring-4 focus:ring-emerald-500/10" disabled={loading} onChange={(event) => setStatusFilter(event.target.value)} value={statusFilter}>
                    <option value="all">All statuses</option>
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </label>
                <button className="h-10 rounded-xl bg-[var(--app-brand-strong)] px-3 text-xs font-semibold text-white transition hover:bg-emerald-900 disabled:opacity-60" disabled={loading} type="submit">Apply</button>
                {(search || statusFilter !== "all") && <button className="h-10 rounded-xl px-3 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 disabled:opacity-60" disabled={loading} onClick={resetUserFilters} type="button">Reset</button>}
              </form>
            </div>
            {loading && users.length === 0 ? (
              <StatePanel description="Loading account records." loading title="Loading users" />
            ) : users.length ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[820px] text-left text-sm">
                  <thead className="bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-5 py-3.5 sm:px-6">Account</th>
                      <th className="px-5 py-3.5">Roles</th>
                      <th className="px-5 py-3.5">Location access</th>
                      <th className="px-5 py-3.5">Status</th>
                      <th className="px-5 py-3.5">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {users.map((user) => {
                      const locations = [
                        ...user.branchAssignments.map(({ branch }) => branch.name),
                        ...user.warehouseAssignments.map(({ warehouse }) => warehouse.name),
                      ];
                      return (
                        <tr className="transition-colors hover:bg-slate-50/70" key={user.id}>
                          <td className="px-5 py-4 sm:px-6">
                            <p className="font-semibold text-slate-900">{user.name}</p>
                            <p className="mt-1 text-xs text-slate-500">{user.email}</p>
                          </td>
                          <td className="max-w-56 px-5 py-4">
                            <div className="flex flex-wrap gap-1.5">
                              {user.roles.length
                                ? user.roles.map(({ role }) => <StatusBadge key={role.id} tone="info">{role.name}</StatusBadge>)
                                : <span className="text-xs text-slate-400">No roles</span>}
                            </div>
                          </td>
                          <td className="max-w-64 px-5 py-4 text-xs leading-5 text-slate-600">
                            {locations.length ? locations.join(", ") : <span className="text-slate-400">No location restrictions assigned</span>}
                          </td>
                          <td className="px-5 py-4">
                            <StatusBadge tone={user.isActive ? "success" : "neutral"}>{user.isActive ? "Active" : "Inactive"}</StatusBadge>
                          </td>
                          <td className="px-5 py-4">
                            <div className="flex flex-wrap gap-x-3 gap-y-2">
                              <button className="text-xs font-semibold text-[var(--app-brand-strong)] hover:text-emerald-900" onClick={() => editUser(user)} type="button">Edit</button>
                              <button className="text-xs font-semibold text-slate-600 hover:text-slate-900" disabled={togglingId !== ""} onClick={() => { setError(""); setPendingUser(user); }} type="button">
                                {user.isActive ? "Deactivate" : "Activate"}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <StatePanel
                description={appliedSearch || appliedStatusFilter !== "all" ? "Change your search or status filter to see more accounts." : "Create an account to begin managing workspace access."}
                title={userPagination?.total ? "No accounts on this page" : "No matching accounts"}
              />
            )}
            {userPagination && (
              <PaginationControls
                disabled={loading || saving}
                limit={userPagination.limit}
                onPageChange={(nextPage) => void reloadUsers(nextPage, appliedSearch, appliedStatusFilter)}
                page={page}
                total={userPagination.total}
                totalPages={userPagination.totalPages}
              />
            )}
          </section>

          <section className="overflow-hidden rounded-2xl border border-[var(--app-line)] bg-white shadow-sm">
            <div className="border-b border-slate-100 px-5 py-4 sm:px-6">
              <h2 className="text-base font-semibold text-slate-900">Defined roles</h2>
              <p className="mt-1 text-sm text-slate-500">{roles.length} roles available for account assignment</p>
            </div>
            {roles.length ? (
              <div className="grid gap-px bg-slate-100 md:grid-cols-2">
                {roles.map((role) => (
                  <article className="min-w-0 bg-white p-5 sm:p-6" key={role.id}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-semibold text-slate-900">{role.name}</h3>
                          {role.isSystem && <StatusBadge>System</StatusBadge>}
                        </div>
                        <p className="mt-1 break-all font-mono text-xs text-slate-500">{role.code}</p>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-2">
                        <span className="text-xs text-slate-500">{role._count.users} user{role._count.users === 1 ? "" : "s"}</span>
                        {!role.isSystem && <button className="text-xs font-semibold text-[var(--app-brand-strong)] hover:text-emerald-900" onClick={() => editRole(role)} type="button">Edit role</button>}
                      </div>
                    </div>
                    <p className="mt-3 text-sm leading-5 text-slate-500">{role.description || "No description provided."}</p>
                    <details className="mt-4 border-t border-slate-100 pt-3">
                      <summary className="cursor-pointer text-xs font-semibold text-slate-600">
                        {role.permissions.length} permission{role.permissions.length === 1 ? "" : "s"}
                      </summary>
                      {role.permissions.length ? (
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {role.permissions.map(({ permission }) => (
                            <span className="rounded-lg bg-slate-100 px-2 py-1 font-mono text-[10px] text-slate-600" key={permission.code} title={permission.name}>
                              {permission.code}
                            </span>
                          ))}
                        </div>
                      ) : <p className="mt-3 text-xs text-slate-400">No permissions assigned.</p>}
                    </details>
                  </article>
                ))}
              </div>
            ) : <StatePanel description="Create a role to define reusable workspace permissions." title="No roles found" />}
          </section>
        </>
      )}

      {pendingUser && (
        <ConfirmationDialog
          busy={togglingId === pendingUser.id}
          confirmLabel={pendingUser.isActive ? "Deactivate account" : "Activate account"}
          description={pendingUser.isActive
            ? `Deactivate ${pendingUser.name}'s account? They will no longer be able to sign in.`
            : `Activate ${pendingUser.name}'s account so they can sign in again.`}
          destructive={pendingUser.isActive}
          onCancel={() => setPendingUser(null)}
          onConfirm={() => void toggleActive()}
          title={pendingUser.isActive ? "Deactivate user account?" : "Activate user account?"}
        />
      )}
    </div>
  );
}
