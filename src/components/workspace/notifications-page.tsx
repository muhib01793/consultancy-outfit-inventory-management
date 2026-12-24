"use client";

import { useCallback, useEffect, useState } from "react";

type NotificationItem = {
  id: string;
  title: string;
  message: string;
  entityType: string | null;
  entityId: string | null;
  readAt: string | null;
  createdAt: string;
};

export default function NotificationsPage() {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const requestNotifications = useCallback(async () => {
    const response = await fetch("/api/notifications?limit=100");
    const result = await response.json();
    if (!response.ok || !result.success) throw new Error(result.message || "Unable to load notifications.");
    return result;
  }, []);

  const load = useCallback(async () => {
    try {
      const result = await requestNotifications();
      setItems(result.data);
      setUnreadCount(result.unreadCount);
      setError("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load notifications.");
    } finally {
      setLoading(false);
    }
  }, [requestNotifications]);

  useEffect(() => {
    let active = true;
    requestNotifications()
      .then((result) => {
        if (active) {
          setItems(result.data);
          setUnreadCount(result.unreadCount);
        }
      })
      .catch((caught: unknown) => {
        if (active) setError(caught instanceof Error ? caught.message : "Unable to load notifications.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [requestNotifications]);

  async function markRead(id?: string) {
    setError("");
    try {
      const response = await fetch(id ? `/api/notifications/${id}` : "/api/notifications", {
        method: id ? "PATCH" : "POST",
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Unable to update notifications.");
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to update notifications.");
    }
  }

  return (
    <div className="space-y-6">
      <section className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center">
        <div><h2 className="text-base font-semibold text-slate-900">Notifications</h2><p className="mt-1 text-sm text-slate-500">{unreadCount} unread notification{unreadCount === 1 ? "" : "s"}</p></div>
        <button className="h-10 rounded-lg border border-slate-200 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50" disabled={unreadCount === 0} onClick={() => void markRead()} type="button">Mark all as read</button>
      </section>
      {error && <p className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700" role="alert">{error}</p>}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading ? <p className="p-6 text-sm text-slate-500">Loading notifications...</p> : items.length ? <ul className="divide-y divide-slate-100">{items.map((item) => <li className={`flex flex-col gap-3 px-5 py-5 sm:flex-row sm:items-start sm:justify-between ${item.readAt ? "" : "bg-emerald-50/40"}`} key={item.id}><div className="flex gap-3"><span className={`mt-1.5 size-2 shrink-0 rounded-full ${item.readAt ? "bg-slate-300" : "bg-emerald-500"}`} /><div><h3 className="text-sm font-semibold text-slate-900">{item.title}</h3><p className="mt-1 text-sm leading-6 text-slate-600">{item.message}</p><p className="mt-2 text-xs text-slate-400">{new Date(item.createdAt).toLocaleString()}</p></div></div>{!item.readAt && <button className="self-start text-xs font-semibold text-emerald-700 hover:text-emerald-900 sm:ml-6" onClick={() => void markRead(item.id)} type="button">Mark as read</button>}</li>)}</ul> : <p className="p-10 text-center text-sm text-slate-500">You are all caught up. New transfer and purchase updates will appear here.</p>}
      </section>
    </div>
  );
}
