"use client";

import { useCallback, useEffect, useState } from "react";
import {
  InlineFeedback,
  PageHeader,
  PaginationControls,
  StatePanel,
  StatusBadge,
} from "@/components/workspace/workspace-ui";

type NotificationItem = {
  id: string;
  title: string;
  message: string;
  entityType: string | null;
  entityId: string | null;
  readAt: string | null;
  createdAt: string;
};
type NotificationResponse = {
  data: NotificationItem[];
  unreadCount: number;
  pagination: { page: number; limit: number; total: number; totalPages: number };
};
type ReadFilter = "false" | "true";

function displayLabel(value: string) {
  return value.replaceAll("_", " ").replaceAll(".", " ");
}

export default function NotificationsPage() {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [pagination, setPagination] = useState<NotificationResponse["pagination"] | null>(null);
  const [page, setPage] = useState(1);
  const [readFilter, setReadFilter] = useState<ReadFilter>("false");
  const [appliedReadFilter, setAppliedReadFilter] = useState<ReadFilter>("false");
  const [updating, setUpdating] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const requestNotifications = useCallback(async (
    filter: ReadFilter,
    requestedPage = 1,
  ): Promise<NotificationResponse> => {
    const params = new URLSearchParams({
      limit: "20",
      page: String(requestedPage),
      unreadOnly: filter,
    });
    const response = await fetch(`/api/notifications?${params.toString()}`);
    const result = await response.json();
    if (!response.ok || !result.success) {
      throw new Error(result.message || "Unable to load notifications.");
    }
    return result;
  }, []);

  const load = useCallback(async (filter: ReadFilter, requestedPage = 1) => {
    setLoading(true);
    try {
      const result = await requestNotifications(filter, requestedPage);
      setItems(result.data);
      setUnreadCount(result.unreadCount);
      setPagination(result.pagination);
      setPage(result.pagination.page);
      setError("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load notifications.");
    } finally {
      setLoading(false);
    }
  }, [requestNotifications]);

  useEffect(() => {
    let active = true;
    requestNotifications("false")
      .then((result) => {
        if (active) {
          setItems(result.data);
          setUnreadCount(result.unreadCount);
          setPagination(result.pagination);
          setPage(result.pagination.page);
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
    setUpdating(id ?? "all");
    try {
      const response = await fetch(id ? `/api/notifications/${id}` : "/api/notifications", {
        method: id ? "PATCH" : "POST",
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to update notifications.");
      }
      const nextPage = appliedReadFilter === "true"
        ? id && items.length === 1 && page > 1 ? page - 1 : 1
        : page;
      await load(appliedReadFilter, nextPage);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to update notifications.");
    } finally {
      setUpdating("");
    }
  }

  function applyReadFilter(value: ReadFilter) {
    setReadFilter(value);
    setAppliedReadFilter(value);
    void load(value, 1);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        actions={
          <>
            <label className="sr-only" htmlFor="notification-read-filter">Notification status</label>
            <select
              className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 shadow-sm outline-none focus:border-[var(--app-brand)] focus:ring-4 focus:ring-emerald-500/10"
              disabled={loading}
              id="notification-read-filter"
              onChange={(event) => applyReadFilter(event.target.value === "true" ? "true" : "false")}
              value={readFilter}
            >
              <option value="false">All notifications</option>
              <option value="true">Unread only</option>
            </select>
            <button
              className="h-10 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              disabled={loading || unreadCount === 0 || updating !== ""}
              onClick={() => void markRead()}
              type="button"
            >
              Mark all read
            </button>
          </>
        }
        description={`${unreadCount} unread notification${unreadCount === 1 ? "" : "s"} in your account.`}
        title="Notifications"
      />

      {error && <InlineFeedback kind="error">{error}</InlineFeedback>}
      <section className="overflow-hidden rounded-2xl border border-[var(--app-line)] bg-white shadow-sm">
        {loading ? (
          <StatePanel description="Loading your notification activity." loading title="Loading notifications" />
        ) : error && !pagination ? (
          <StatePanel
            action={<button className="h-9 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50" onClick={() => void load(appliedReadFilter, page)} type="button">Try again</button>}
            description="Check the notification service and try again."
            title="Notifications could not be loaded"
          />
        ) : items.length ? (
          <ul className="divide-y divide-slate-100">
            {items.map((item) => (
              <li className={`flex flex-col gap-4 px-5 py-5 transition-colors sm:px-6 sm:py-6 ${item.readAt ? "bg-white" : "bg-emerald-50/35"}`} key={item.id}>
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                  <div className="flex min-w-0 gap-3.5">
                    <span
                      aria-label={item.readAt ? "Read" : "Unread"}
                      className={`mt-1.5 size-2.5 shrink-0 rounded-full ring-4 ${item.readAt ? "bg-slate-300 ring-slate-100" : "bg-emerald-500 ring-emerald-100"}`}
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-slate-900">{item.title}</h3>
                        <StatusBadge tone={item.readAt ? "neutral" : "info"}>{item.readAt ? "Read" : "Unread"}</StatusBadge>
                      </div>
                      <p className="mt-1.5 max-w-3xl whitespace-pre-wrap text-sm leading-6 text-slate-600">{item.message}</p>
                      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
                        <time dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleString()}</time>
                        {item.entityType && (
                          <span className="inline-flex items-center gap-1.5">
                            <span aria-hidden="true">·</span>
                            <span>{displayLabel(item.entityType)}</span>
                            {item.entityId && <code className="max-w-40 truncate font-mono">{item.entityId}</code>}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  {!item.readAt && (
                    <button
                      className="self-start rounded-lg px-3 py-2 text-xs font-semibold text-[var(--app-brand-strong)] transition hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-50 sm:ml-6"
                      disabled={updating !== ""}
                      onClick={() => void markRead(item.id)}
                      type="button"
                    >
                      {updating === item.id ? "Marking read…" : "Mark as read"}
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <StatePanel
            description={appliedReadFilter === "true"
              ? "You have no unread notifications. New purchase and transfer updates will appear here."
              : "New purchase and transfer updates will appear here."}
            title={appliedReadFilter === "true" ? "You are all caught up" : "No notifications yet"}
          />
        )}
        {pagination && !loading && (
          <PaginationControls
            disabled={loading || updating !== ""}
            limit={pagination.limit}
            onPageChange={(nextPage) => void load(appliedReadFilter, nextPage)}
            page={pagination.page}
            total={pagination.total}
            totalPages={pagination.totalPages}
          />
        )}
      </section>
    </div>
  );
}
