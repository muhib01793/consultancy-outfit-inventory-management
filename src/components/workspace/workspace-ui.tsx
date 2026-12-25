"use client";

import { useEffect, useRef, type ReactNode } from "react";

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description: string;
  actions?: ReactNode;
}) {
  return (
    <section className="flex flex-col justify-between gap-4 rounded-2xl border border-[var(--app-line)] bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:px-6">
      <div className="min-w-0">
        <h2 className="text-lg font-semibold tracking-tight text-slate-900">
          {title}
        </h2>
        <p className="mt-1.5 max-w-3xl text-sm leading-6 text-slate-600">
          {description}
        </p>
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </section>
  );
}

export function InlineFeedback({
  kind,
  children,
}: {
  kind: "error" | "success";
  children: ReactNode;
}) {
  const styles =
    kind === "error"
      ? "border-rose-200 bg-rose-50 text-rose-800"
      : "border-emerald-200 bg-emerald-50 text-emerald-800";

  return (
    <p
      className={`rounded-xl border px-4 py-3 text-sm leading-5 ${styles}`}
      role={kind === "error" ? "alert" : "status"}
    >
      {children}
    </p>
  );
}

export function StatePanel({
  title,
  description,
  loading = false,
  action,
}: {
  title: string;
  description: string;
  loading?: boolean;
  action?: ReactNode;
}) {
  return (
    <div
      aria-busy={loading}
      className="flex min-h-40 flex-col items-center justify-center px-6 py-10 text-center"
      role={loading ? "status" : undefined}
    >
      {loading && (
        <span
          aria-hidden="true"
          className="mb-4 size-6 animate-spin rounded-full border-2 border-slate-200 border-t-[var(--app-brand)]"
        />
      )}
      <h3 className="text-sm font-semibold text-slate-800">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm leading-6 text-slate-500">
        {description}
      </p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function StatusBadge({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: "success" | "neutral" | "warning" | "danger" | "info";
}) {
  const styles = {
    success: "bg-emerald-50 text-emerald-800 ring-emerald-700/10",
    neutral: "bg-slate-100 text-slate-700 ring-slate-600/10",
    warning: "bg-amber-50 text-amber-800 ring-amber-700/10",
    danger: "bg-rose-50 text-rose-800 ring-rose-700/10",
    info: "bg-sky-50 text-sky-800 ring-sky-700/10",
  } satisfies Record<NonNullable<typeof tone>, string>;

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold capitalize ring-1 ring-inset ${styles[tone]}`}
    >
      {children}
    </span>
  );
}

export function PaginationControls({
  page,
  limit,
  total,
  totalPages,
  onPageChange,
  disabled = false,
}: {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  disabled?: boolean;
}) {
  if (total === 0) return null;

  const pageCount = Math.max(totalPages, 1);
  const firstItem = (page - 1) * limit + 1;
  const lastItem = Math.min(page * limit, total);
  const buttonClass =
    "inline-flex h-9 items-center justify-center rounded-lg border border-slate-200 px-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45";

  return (
    <nav
      aria-label="Pagination"
      className="flex flex-col gap-3 border-t border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <p aria-live="polite" className="text-xs text-slate-500">
        Showing <span className="font-semibold text-slate-700">{firstItem}–{lastItem}</span> of{" "}
        <span className="font-semibold text-slate-700">{total}</span>
      </p>
      <div className="flex items-center gap-2">
        <button
          className={buttonClass}
          disabled={disabled || page <= 1}
          onClick={() => onPageChange(page - 1)}
          type="button"
        >
          Previous
        </button>
        <span aria-current="page" className="min-w-20 text-center text-xs font-medium text-slate-600">
          Page {page} of {pageCount}
        </span>
        <button
          className={buttonClass}
          disabled={disabled || page >= pageCount}
          onClick={() => onPageChange(page + 1)}
          type="button"
        >
          Next
        </button>
      </div>
    </nav>
  );
}

export function ConfirmationDialog({
  title,
  description,
  confirmLabel,
  destructive = false,
  busy = false,
  onCancel,
  onConfirm,
}: {
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const cancelButtonRef = useRef<HTMLButtonElement>(null);
  const confirmButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    cancelButtonRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !busy) {
        onCancel();
      } else if (event.key === "Tab") {
        const first = cancelButtonRef.current;
        const last = confirmButtonRef.current;
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [busy, onCancel]);

  return (
    <div className="fixed inset-0 z-[70] grid place-items-center bg-slate-950/45 p-4 backdrop-blur-[2px]">
      <section
        aria-describedby="workspace-confirmation-description"
        aria-labelledby="workspace-confirmation-title"
        aria-modal="true"
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl shadow-slate-950/20"
        role="alertdialog"
      >
        <div className="mb-4 grid size-11 place-items-center rounded-xl bg-slate-100 text-lg font-semibold text-slate-600">
          !
        </div>
        <h2
          className="text-base font-semibold tracking-tight text-slate-900"
          id="workspace-confirmation-title"
        >
          {title}
        </h2>
        <p
          className="mt-2 text-sm leading-6 text-slate-600"
          id="workspace-confirmation-description"
        >
          {description}
        </p>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            className="h-10 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            disabled={busy}
            onClick={onCancel}
            ref={cancelButtonRef}
            type="button"
          >
            Keep it
          </button>
          <button
            className={`h-10 rounded-xl px-4 text-sm font-semibold text-white transition disabled:cursor-wait disabled:opacity-60 ${
              destructive
                ? "bg-rose-700 hover:bg-rose-800"
                : "bg-[var(--app-brand-strong)] hover:bg-emerald-900"
            }`}
            disabled={busy}
            onClick={onConfirm}
            ref={confirmButtonRef}
            type="button"
          >
            {busy ? "Working..." : confirmLabel}
          </button>
        </div>
      </section>
    </div>
  );
}
