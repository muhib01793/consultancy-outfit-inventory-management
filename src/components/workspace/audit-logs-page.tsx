"use client";

import { useCallback, useEffect, useState } from "react";

type AuditEntry = {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  details: Record<string, unknown> | null;
  createdAt: string;
  actor: { id: string; name: string; email: string } | null;
};

export default function AuditLogsPage() {
  const [items, setItems] = useState<AuditEntry[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const requestAuditLogs = useCallback(async (): Promise<AuditEntry[]> => {
    const response = await fetch("/api/audit-logs?limit=100");
    const result = await response.json();
    if (!response.ok || !result.success) throw new Error(result.message || "Unable to load audit logs.");
    return result.data;
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setItems(await requestAuditLogs());
      setError("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load audit logs.");
    } finally {
      setLoading(false);
    }
  }, [requestAuditLogs]);

  useEffect(() => {
    let active = true;
    requestAuditLogs()
      .then((data) => { if (active) setItems(data); })
      .catch((caught: unknown) => {
        if (active) setError(caught instanceof Error ? caught.message : "Unable to load audit logs.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [requestAuditLogs]);

  return (
    <div className="space-y-6">
      <section className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center">
        <div><h2 className="text-base font-semibold text-slate-900">Audit trail</h2><p className="mt-1 text-sm text-slate-500">Append-only records of inventory, transfer, purchasing, and supplier changes.</p></div>
        <button className="h-10 rounded-lg border border-slate-200 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50" onClick={() => void load()} type="button">Refresh</button>
      </section>
      {error && <p className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700" role="alert">{error}</p>}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading ? <p className="p-6 text-sm text-slate-500">Loading audit history...</p> : items.length ? <div className="overflow-x-auto"><table className="w-full min-w-[780px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-5 py-3">Event</th><th className="px-5 py-3">Record</th><th className="px-5 py-3">Actor</th><th className="px-5 py-3">Details</th><th className="px-5 py-3">Time</th></tr></thead><tbody className="divide-y divide-slate-100">{items.map((item) => <tr key={item.id}><td className="px-5 py-4 font-medium text-slate-900">{item.action}</td><td className="px-5 py-4 text-slate-600">{item.entityType}<span className="mt-1 block max-w-48 truncate font-mono text-[11px] text-slate-400">{item.entityId}</span></td><td className="px-5 py-4 text-slate-600">{item.actor?.name ?? "Former user"}</td><td className="max-w-64 px-5 py-4 text-xs text-slate-500"><code className="block truncate">{JSON.stringify(item.details ?? {})}</code></td><td className="whitespace-nowrap px-5 py-4 text-xs text-slate-500">{new Date(item.createdAt).toLocaleString()}</td></tr>)}</tbody></table></div> : <p className="p-10 text-center text-sm text-slate-500">No audit events have been recorded yet.</p>}
      </section>
    </div>
  );
}
