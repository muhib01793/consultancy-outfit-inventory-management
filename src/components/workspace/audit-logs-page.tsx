"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  InlineFeedback,
  PageHeader,
  PaginationControls,
  StatePanel,
} from "@/components/workspace/workspace-ui";

type AuditEntry = {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  details: Record<string, unknown> | null;
  createdAt: string;
  actor: { id: string; name: string; email: string } | null;
};
type AuditFilters = {
  action: string;
  entityType: string;
  entityId: string;
  from: string;
  to: string;
};
type AuditResponse = {
  data: AuditEntry[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
};

function localDateTime(value: string) {
  return value ? new Date(value).toISOString() : "";
}

function displayLabel(value: string) {
  return value.replaceAll("_", " ").replaceAll(".", " ");
}

export default function AuditLogsPage() {
  const [items, setItems] = useState<AuditEntry[]>([]);
  const [pagination, setPagination] = useState<AuditResponse["pagination"] | null>(null);
  const [filters, setFilters] = useState<AuditFilters>({
    action: "",
    entityType: "",
    entityId: "",
    from: "",
    to: "",
  });
  const [appliedFilters, setAppliedFilters] = useState<AuditFilters>({
    action: "",
    entityType: "",
    entityId: "",
    from: "",
    to: "",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const requestAuditLogs = useCallback(async (
    query: AuditFilters,
    page = 1,
  ): Promise<AuditResponse> => {
    const params = new URLSearchParams({ page: String(page), limit: "25" });
    if (query.action.trim()) params.set("action", query.action.trim());
    if (query.entityType.trim()) params.set("entityType", query.entityType.trim());
    if (query.entityId.trim()) params.set("entityId", query.entityId.trim());
    if (query.from) params.set("from", localDateTime(query.from));
    if (query.to) params.set("to", localDateTime(query.to));
    const response = await fetch(`/api/audit-logs?${params.toString()}`);
    const result = await response.json();
    if (!response.ok || !result.success) {
      throw new Error(result.message || "Unable to load audit logs.");
    }
    return result;
  }, []);

  const load = useCallback(async (query: AuditFilters, page = 1) => {
    setLoading(true);
    try {
      const result = await requestAuditLogs(query, page);
      setItems(result.data);
      setPagination(result.pagination);
      setError("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load audit logs.");
    } finally {
      setLoading(false);
    }
  }, [requestAuditLogs]);

  useEffect(() => {
    let active = true;
    requestAuditLogs({ action: "", entityType: "", entityId: "", from: "", to: "" })
      .then((result) => {
        if (active) {
          setItems(result.data);
          setPagination(result.pagination);
        }
      })
      .catch((caught: unknown) => {
        if (active) setError(caught instanceof Error ? caught.message : "Unable to load audit logs.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [requestAuditLogs]);

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (filters.from && filters.to && new Date(filters.from) > new Date(filters.to)) {
      setError("The start date must be before the end date.");
      return;
    }
    setAppliedFilters(filters);
    void load(filters, 1);
  }

  function resetFilters() {
    const emptyFilters = { action: "", entityType: "", entityId: "", from: "", to: "" };
    setFilters(emptyFilters);
    setAppliedFilters(emptyFilters);
    void load(emptyFilters, 1);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        actions={
          <button
            className="h-10 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            disabled={loading}
            onClick={() => void load(appliedFilters, pagination?.page ?? 1)}
            type="button"
          >
            Refresh
          </button>
        }
        description="Review the append-only record of inventory, transfer, purchasing, supplier, and account changes."
        title="Audit trail"
      />

      <form
        className="grid gap-4 rounded-2xl border border-[var(--app-line)] bg-white p-5 shadow-sm sm:grid-cols-2 sm:p-6 xl:grid-cols-5"
        onSubmit={applyFilters}
      >
        <label className="text-[13px] font-medium text-slate-600">
          Action contains
          <input className="mt-1.5 block h-11 w-full rounded-xl border border-slate-200 px-3 text-sm shadow-sm outline-none focus:border-[var(--app-brand)] focus:ring-4 focus:ring-emerald-500/10" onChange={(event) => setFilters({ ...filters, action: event.target.value })} placeholder="Search events" value={filters.action} />
        </label>
        <label className="text-[13px] font-medium text-slate-600">
          Entity type
          <input className="mt-1.5 block h-11 w-full rounded-xl border border-slate-200 px-3 text-sm shadow-sm outline-none focus:border-[var(--app-brand)] focus:ring-4 focus:ring-emerald-500/10" onChange={(event) => setFilters({ ...filters, entityType: event.target.value })} placeholder="e.g. inventory" value={filters.entityType} />
        </label>
        <label className="text-[13px] font-medium text-slate-600">
          Record ID
          <input className="mt-1.5 block h-11 w-full rounded-xl border border-slate-200 px-3 text-sm shadow-sm outline-none focus:border-[var(--app-brand)] focus:ring-4 focus:ring-emerald-500/10" onChange={(event) => setFilters({ ...filters, entityId: event.target.value })} placeholder="Exact record ID" value={filters.entityId} />
        </label>
        <label className="text-[13px] font-medium text-slate-600">
          From
          <input className="mt-1.5 block h-11 w-full rounded-xl border border-slate-200 px-3 text-sm shadow-sm outline-none focus:border-[var(--app-brand)] focus:ring-4 focus:ring-emerald-500/10" onChange={(event) => setFilters({ ...filters, from: event.target.value })} type="datetime-local" value={filters.from} />
        </label>
        <label className="text-[13px] font-medium text-slate-600">
          To
          <input className="mt-1.5 block h-11 w-full rounded-xl border border-slate-200 px-3 text-sm shadow-sm outline-none focus:border-[var(--app-brand)] focus:ring-4 focus:ring-emerald-500/10" onChange={(event) => setFilters({ ...filters, to: event.target.value })} type="datetime-local" value={filters.to} />
        </label>
        <div className="flex items-end gap-2 sm:col-span-2 xl:col-span-5">
          <button className="h-10 rounded-xl bg-[var(--app-brand-strong)] px-4 text-sm font-semibold text-white transition hover:bg-emerald-900 disabled:opacity-60" disabled={loading} type="submit">
            Apply filters
          </button>
          {(filters.action || filters.entityType || filters.entityId || filters.from || filters.to) && (
            <button className="h-10 rounded-xl px-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-100" disabled={loading} onClick={resetFilters} type="button">
              Reset
            </button>
          )}
          {pagination && <span className="ml-auto self-center text-xs text-slate-500">{pagination.total} events</span>}
        </div>
      </form>

      {error && <InlineFeedback kind="error">{error}</InlineFeedback>}
      <section className="overflow-hidden rounded-2xl border border-[var(--app-line)] bg-white shadow-sm">
        {loading ? (
          <StatePanel description="Loading matching audit events." loading title="Loading audit history" />
        ) : error && !pagination ? (
          <StatePanel
            action={<button className="h-9 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50" onClick={() => void load(appliedFilters, 1)} type="button">Try again</button>}
            description="Check the audit service and try again."
            title="Audit history could not be loaded"
          />
        ) : items.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] text-left text-sm">
              <thead className="bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3.5 sm:px-6">Event</th>
                  <th className="px-5 py-3.5">Record</th>
                  <th className="px-5 py-3.5">Actor</th>
                  <th className="px-5 py-3.5">Details</th>
                  <th className="px-5 py-3.5">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => (
                  <tr className="align-top transition-colors hover:bg-slate-50/70" key={item.id}>
                    <td className="px-5 py-4 sm:px-6">
                      <span className="font-semibold text-slate-900">{displayLabel(item.action)}</span>
                    </td>
                    <td className="px-5 py-4">
                      <p className="font-medium capitalize text-slate-700">{displayLabel(item.entityType)}</p>
                      <p className="mt-1 max-w-48 break-all font-mono text-[11px] text-slate-400">{item.entityId}</p>
                    </td>
                    <td className="px-5 py-4">
                      <p className="font-medium text-slate-700">{item.actor?.name ?? "Former user"}</p>
                      {item.actor?.email && <p className="mt-1 text-xs text-slate-400">{item.actor.email}</p>}
                    </td>
                    <td className="max-w-72 px-5 py-4 text-xs text-slate-500">
                      {item.details && Object.keys(item.details).length > 0 ? (
                        <details className="group">
                          <summary className="cursor-pointer font-semibold text-[var(--app-brand-strong)] marker:text-slate-400">
                            View event details
                          </summary>
                          <pre className="mt-2 max-h-48 max-w-72 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-slate-50 p-3 font-mono text-[11px] leading-5 text-slate-600">
                            {JSON.stringify(item.details, null, 2)}
                          </pre>
                        </details>
                      ) : <span className="text-slate-400">No additional details</span>}
                    </td>
                    <td className="whitespace-nowrap px-5 py-4 text-xs text-slate-500">
                      <time dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleString()}</time>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <StatePanel
            description={pagination?.total ? "Try adjusting the filters or choose a different page." : "No audit events match the selected filters."}
            title={pagination?.total ? "No events on this page" : "No audit events found"}
          />
        )}
        {pagination && !loading && (
          <PaginationControls
            disabled={loading}
            limit={pagination.limit}
            onPageChange={(page) => void load(appliedFilters, page)}
            page={pagination.page}
            total={pagination.total}
            totalPages={pagination.totalPages}
          />
        )}
      </section>
    </div>
  );
}
