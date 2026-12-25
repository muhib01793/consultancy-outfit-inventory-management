import { PageHeader, StatusBadge } from "@/components/workspace/workspace-ui";

type SettingsPageProps = {
  account: { name: string; email: string };
  roles: Array<{ code: string; name: string; description: string | null }>;
  branches: Array<{ id: string; code: string; name: string }>;
  warehouses: Array<{ id: string; name: string; branch: { name: string } }>;
  permissions: string[];
  isSuperAdmin: boolean;
};

export default function SettingsPage({
  account,
  roles,
  branches,
  warehouses,
  permissions,
  isSuperAdmin,
}: SettingsPageProps) {
  const sortedPermissions = [...permissions].sort((left, right) => left.localeCompare(right));

  return (
    <div className="space-y-6">
      <PageHeader
        description="Review the account identity, roles, permissions, and locations currently assigned to you."
        title="Account & access"
      />

      <div className="rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3.5 text-sm leading-6 text-sky-900">
        Profile editing and personal preference controls are not configured in this workspace. The information below reflects your current account access.
      </div>

      <section className="grid gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(18rem,0.85fr)]">
        <article className="rounded-2xl border border-[var(--app-line)] bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">Signed-in account</p>
              <h2 className="mt-2 text-lg font-semibold tracking-tight text-slate-900">{account.name}</h2>
              <p className="mt-1 text-sm text-slate-500">{account.email}</p>
            </div>
            <StatusBadge tone="success">Active</StatusBadge>
          </div>
          <div className="mt-6 grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2">
            <div>
              <p className="text-xs font-medium text-slate-500">Account status</p>
              <p className="mt-1.5 text-sm font-semibold text-slate-800">Enabled</p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">Access level</p>
              <p className="mt-1.5 text-sm font-semibold text-slate-800">{isSuperAdmin ? "Super administrator" : "Role-based access"}</p>
            </div>
          </div>
        </article>

        <article className="rounded-2xl border border-[var(--app-line)] bg-white p-5 shadow-sm sm:p-6">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">Assigned access</p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-slate-50 p-4">
              <p className="text-xs font-medium text-slate-500">Roles</p>
              <p className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900">{roles.length}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-4">
              <p className="text-xs font-medium text-slate-500">Permissions</p>
              <p className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900">{permissions.length}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-4">
              <p className="text-xs font-medium text-slate-500">Branches</p>
              <p className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900">{isSuperAdmin ? "All" : branches.length}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-4">
              <p className="text-xs font-medium text-slate-500">Warehouses</p>
              <p className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900">{isSuperAdmin ? "All" : warehouses.length}</p>
            </div>
          </div>
        </article>
      </section>

      <div className="grid gap-5 xl:grid-cols-2">
        <section className="overflow-hidden rounded-2xl border border-[var(--app-line)] bg-white shadow-sm">
          <div className="border-b border-slate-100 px-5 py-4 sm:px-6">
            <h2 className="text-sm font-semibold text-slate-900">Your roles</h2>
            <p className="mt-1 text-xs text-slate-500">Role assignments currently attached to this account</p>
          </div>
          {roles.length ? (
            <ul className="divide-y divide-slate-100">
              {roles.map((role) => (
                <li className="px-5 py-4 sm:px-6" key={role.code}>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold text-slate-800">{role.name}</h3>
                    <span className="font-mono text-[11px] text-slate-400">{role.code}</span>
                  </div>
                  <p className="mt-1.5 text-sm leading-5 text-slate-500">{role.description || "No role description provided."}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-5 py-8 text-sm text-slate-500 sm:px-6">No roles are assigned to this account.</p>
          )}
        </section>

        <section className="overflow-hidden rounded-2xl border border-[var(--app-line)] bg-white shadow-sm">
          <div className="border-b border-slate-100 px-5 py-4 sm:px-6">
            <h2 className="text-sm font-semibold text-slate-900">Permissions</h2>
            <p className="mt-1 text-xs text-slate-500">Capabilities provided by your assigned roles</p>
          </div>
          {sortedPermissions.length ? (
            <div className="flex flex-wrap gap-2 p-5 sm:p-6">
              {sortedPermissions.map((permission) => (
                <span className="rounded-lg bg-slate-100 px-2.5 py-1.5 font-mono text-[11px] text-slate-700" key={permission}>
                  {permission}
                </span>
              ))}
            </div>
          ) : (
            <p className="px-5 py-8 text-sm text-slate-500 sm:px-6">No explicit permissions are attached to the assigned roles.</p>
          )}
        </section>
      </div>

      <section className="overflow-hidden rounded-2xl border border-[var(--app-line)] bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-4 sm:px-6">
          <h2 className="text-sm font-semibold text-slate-900">Location access</h2>
          <p className="mt-1 text-xs text-slate-500">Direct branch and warehouse assignments</p>
        </div>
        {isSuperAdmin ? (
          <p className="px-5 py-6 text-sm text-slate-600 sm:px-6">Super administrator access includes all branches and warehouses.</p>
        ) : (
          <div className="grid gap-px bg-slate-100 md:grid-cols-2">
            <div className="bg-white p-5 sm:p-6">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Branches</h3>
              {branches.length ? (
                <ul className="mt-3 space-y-2">
                  {branches.map((branch) => (
                    <li className="flex items-center gap-2 text-sm text-slate-700" key={branch.id}>
                      <span aria-hidden="true" className="size-1.5 rounded-full bg-emerald-500" />
                      <span>{branch.name}</span>
                      {branch.code && <span className="font-mono text-xs text-slate-400">{branch.code}</span>}
                    </li>
                  ))}
                </ul>
              ) : <p className="mt-3 text-sm text-slate-400">No direct branch assignments.</p>}
            </div>
            <div className="bg-white p-5 sm:p-6">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Warehouses</h3>
              {warehouses.length ? (
                <ul className="mt-3 space-y-2">
                  {warehouses.map((warehouse) => (
                    <li className="flex items-start gap-2 text-sm text-slate-700" key={warehouse.id}>
                      <span aria-hidden="true" className="mt-1.5 size-1.5 shrink-0 rounded-full bg-sky-500" />
                      <span>{warehouse.name}<span className="mt-0.5 block text-xs text-slate-400">{warehouse.branch.name}</span></span>
                    </li>
                  ))}
                </ul>
              ) : <p className="mt-3 text-sm text-slate-400">No direct warehouse assignments.</p>}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
