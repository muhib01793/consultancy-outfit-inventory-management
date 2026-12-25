"use client";

import Link from "next/link";
import { signOut } from "next-auth/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import DashboardIcon, {
  type DashboardIconName,
} from "@/components/dashboard/dashboard-icons";

type NavigationItem = {
  label: string;
  icon: DashboardIconName;
  href?: string;
  permission?: string;
  superAdminOnly?: boolean;
};

const navigationGroups: { label: string; items: NavigationItem[] }[] = [
  {
    label: "Overview",
    items: [{ label: "Dashboard", icon: "dashboard", href: "/" }],
  },
  {
    label: "Inventory",
    items: [
      { label: "Products", icon: "products", href: "/products", permission: "products.read" },
      { label: "Categories", icon: "categories", href: "/categories", permission: "categories.read" },
      { label: "Inventory", icon: "inventory", href: "/inventory", permission: "inventory.read" },
      { label: "Returns", icon: "activity", href: "/returns", permission: "inventory.read" },
      { label: "Damages", icon: "activity", href: "/damages", permission: "inventory.read" },
    ],
  },
  {
    label: "Operations",
    items: [
      { label: "Stock transfers", icon: "transfers", href: "/transfers", permission: "transfers.read" },
      { label: "Suppliers", icon: "suppliers", href: "/suppliers", permission: "suppliers.read" },
      { label: "Purchases", icon: "purchases", href: "/purchases", permission: "purchases.read" },
    ],
  },
  {
    label: "Locations",
    items: [
      { label: "Warehouses", icon: "warehouses", href: "/warehouses", permission: "warehouses.read" },
      { label: "Branches", icon: "branches", href: "/branches", permission: "branches.read" },
    ],
  },
  {
    label: "Insights",
    items: [
      { label: "Reports & analytics", icon: "reports", href: "/reports", permission: "reports.read" },
    ],
  },
  {
    label: "Administration",
    items: [
      { label: "Audit logs", icon: "activity", href: "/audit-logs", superAdminOnly: true },
      { label: "Users & roles", icon: "users", href: "/users", superAdminOnly: true },
      { label: "Settings", icon: "settings", href: "/settings" },
    ],
  },
];

function isNavigationItemVisible(
  item: NavigationItem,
  isSuperAdmin: boolean,
  permissionCodes: string[],
) {
  if (item.superAdminOnly) return isSuperAdmin;
  return !item.permission || isSuperAdmin || permissionCodes.includes(item.permission);
}

function Sidebar({
  onNavigate,
  onClose,
  activeHref,
  isSuperAdmin,
  permissionCodes,
}: {
  onNavigate: () => void;
  onClose: () => void;
  activeHref: string;
  isSuperAdmin: boolean;
  permissionCodes: string[];
}) {
  return (
    <div className="flex h-full flex-col bg-[var(--app-sidebar)] text-slate-200">
      <div className="flex h-[76px] shrink-0 items-center justify-between border-b border-white/[0.08] px-5">
        <Link
          className="group flex items-center gap-3 rounded-lg"
          href="/"
          onClick={onNavigate}
        >
          <span className="grid size-10 place-items-center rounded-xl bg-[var(--app-brand)] text-sm font-bold tracking-tight text-white shadow-lg shadow-black/20">
            CO
          </span>
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-sm font-semibold tracking-wide text-white">
              Consultancy
            </span>
            <span className="mt-1 block text-[10px] font-medium uppercase tracking-[0.16em] text-slate-400">
              Outfit · Inventory
            </span>
          </span>
        </Link>
        <button
          aria-label="Close navigation"
          className="rounded-lg p-2 text-slate-400 transition hover:bg-white/10 hover:text-white md:hidden"
          onClick={onClose}
          type="button"
        >
          <DashboardIcon name="close" />
        </button>
      </div>

      <nav aria-label="Main navigation" className="flex-1 overflow-y-auto px-3 py-5">
        <div className="space-y-6">
          {navigationGroups.map((group) => {
            const visibleItems = group.items.filter((item) =>
              isNavigationItemVisible(item, isSuperAdmin, permissionCodes),
            );
            if (visibleItems.length === 0) return null;

            return (
              <section aria-label={group.label} key={group.label}>
                <h2 className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
                  {group.label}
                </h2>
                <ul className="space-y-1">
                  {visibleItems.map((item) => (
                    <li key={item.label}>
                      {item.href ? (
                        <Link
                          aria-current={activeHref === item.href ? "page" : undefined}
                          className={`group flex min-h-10 items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors ${
                            activeHref === item.href
                              ? "bg-white/[0.11] text-white shadow-sm ring-1 ring-inset ring-white/[0.08]"
                              : "text-slate-300 hover:bg-white/[0.06] hover:text-white"
                          }`}
                          href={item.href}
                          onClick={onNavigate}
                        >
                          <DashboardIcon
                            className={`size-[18px] shrink-0 ${
                              activeHref === item.href
                                ? "text-emerald-300"
                                : "text-slate-400 transition-colors group-hover:text-slate-200"
                            }`}
                            name={item.icon}
                          />
                          <span>{item.label}</span>
                          {activeHref === item.href && (
                            <span className="ml-auto size-1.5 rounded-full bg-emerald-300" />
                          )}
                        </Link>
                      ) : (
                        <div
                          aria-disabled="true"
                          className="flex min-h-10 cursor-not-allowed items-center gap-3 rounded-lg px-3 py-2 text-[13px] text-slate-500"
                          title={`${item.label} is not available yet`}
                        >
                          <DashboardIcon className="size-[18px] shrink-0" name={item.icon} />
                          <span>{item.label}</span>
                          <span className="ml-auto text-[9px] font-medium uppercase tracking-wide text-slate-500">
                            Soon
                          </span>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      </nav>

      <div className="shrink-0 border-t border-white/[0.08] p-4">
        <div className="rounded-xl border border-white/[0.08] bg-white/[0.04] p-3.5">
          <div className="flex items-center gap-2.5 text-xs font-medium text-slate-200">
            <span className="relative flex size-2">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-40" />
              <span className="relative inline-flex size-2 rounded-full bg-emerald-400" />
            </span>
            Workspace connected
          </div>
          <p className="mt-2 text-[11px] leading-4 text-slate-400">
            Your authorized inventory tools are ready.
          </p>
        </div>
      </div>
    </div>
  );
}

export default function DashboardShell({
  children,
  title = "Dashboard",
  activeHref = "/",
  userName = "Workspace user",
  userEmail = "",
  isSuperAdmin = false,
  permissionCodes = [],
}: {
  children: ReactNode;
  title?: string;
  activeHref?: string;
  userName?: string;
  userEmail?: string;
  isSuperAdmin?: boolean;
  permissionCodes?: string[];
}) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  const closeMobileMenu = () => setIsMobileMenuOpen(false);

  useEffect(() => {
    if (!isMobileMenuOpen && !isProfileOpen) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsMobileMenuOpen(false);
        setIsProfileOpen(false);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isMobileMenuOpen, isProfileOpen]);

  useEffect(() => {
    if (!isProfileOpen) return;

    function handlePointerDown(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !profileRef.current?.contains(event.target)
      ) {
        setIsProfileOpen(false);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [isProfileOpen]);

  const initials = userName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join("")
    .toUpperCase() || "CO";

  return (
    <div className="min-h-screen bg-[var(--app-canvas)] text-[var(--app-ink)]">
      {isMobileMenuOpen && (
        <button
          aria-label="Close navigation overlay"
          className="fixed inset-0 z-40 bg-slate-950/55 backdrop-blur-[2px] md:hidden"
          onClick={closeMobileMenu}
          type="button"
        />
      )}

      <aside
        aria-label="Primary sidebar"
        className={`fixed inset-y-0 left-0 z-50 w-[272px] transform transition-transform duration-200 ${
          isMobileMenuOpen
            ? "visible translate-x-0"
            : "invisible -translate-x-full md:visible md:translate-x-0"
        }`}
        id="dashboard-sidebar"
      >
        <Sidebar
          activeHref={activeHref}
          isSuperAdmin={isSuperAdmin}
          onClose={closeMobileMenu}
          onNavigate={closeMobileMenu}
          permissionCodes={permissionCodes}
        />
      </aside>

      <div className="min-h-screen md:pl-[272px]">
        <header className="sticky top-0 z-30 border-b border-[var(--app-line)]/80 bg-white/95 backdrop-blur-xl">
          <div className="flex min-h-[72px] flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3 sm:px-6 lg:px-8">
            <button
              aria-controls="dashboard-sidebar"
              aria-label="Open navigation"
              aria-expanded={isMobileMenuOpen}
              className="rounded-xl border border-[var(--app-line)] p-2 text-slate-600 transition hover:bg-slate-50 md:hidden"
              onClick={() => setIsMobileMenuOpen(true)}
              type="button"
            >
              <DashboardIcon name="menu" />
            </button>

            <div className="min-w-0">
              <p className="text-[11px] font-medium text-slate-500">
                Workspace <span className="px-1.5 text-slate-300">/</span>
                {title}
              </p>
              <h1 className="mt-0.5 text-lg font-semibold tracking-tight text-slate-900">
                {title}
              </h1>
            </div>

            {activeHref === "/" && (
              <form
                action="/"
                className="order-3 flex w-full items-center sm:order-none sm:ml-auto sm:max-w-[360px] sm:flex-1 lg:max-w-[420px]"
                role="search"
              >
                <label className="relative block w-full">
                  <span className="sr-only">Search recent stock movements</span>
                  <DashboardIcon
                    className="pointer-events-none absolute left-3 top-1/2 size-[18px] -translate-y-1/2 text-slate-400"
                    name="search"
                  />
                  <input
                    className="h-10 w-full rounded-xl border border-[var(--app-line)] bg-slate-50/80 pl-10 pr-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
                    name="q"
                    placeholder="Search recent movements..."
                    type="search"
                  />
                </label>
              </form>
            )}

            <div className="ml-auto flex items-center gap-2 sm:ml-0">
              {(isSuperAdmin || permissionCodes.includes("notifications.read")) && (
                <Link
                  aria-label="View notifications"
                  className="grid size-10 place-items-center rounded-xl border border-transparent text-slate-500 transition hover:border-[var(--app-line)] hover:bg-slate-50 hover:text-slate-900"
                  href="/notifications"
                >
                  <DashboardIcon name="bell" />
                </Link>
              )}

              <div className="relative" ref={profileRef}>
                <button
                  aria-controls="workspace-profile-menu"
                  aria-expanded={isProfileOpen}
                  aria-haspopup="dialog"
                  aria-label="Workspace profile"
                  className="flex items-center gap-2 rounded-xl py-1.5 pl-1.5 pr-2 text-left transition hover:bg-slate-50"
                  onClick={() => {
                    setIsProfileOpen((open) => !open);
                  }}
                  type="button"
                >
                  <span className="grid size-9 place-items-center rounded-full bg-[var(--app-brand-soft)] text-xs font-bold text-[var(--app-brand-strong)] ring-1 ring-inset ring-emerald-900/5">
                    {initials}
                  </span>
                  <span className="hidden sm:block">
                    <span className="block text-xs font-semibold text-slate-800">
                      {userName}
                    </span>
                    <span className="mt-0.5 block text-[11px] text-slate-500">
                      {userEmail || "Signed in"}
                    </span>
                  </span>
                  <DashboardIcon
                    className="hidden size-4 text-slate-400 sm:block"
                    name="chevron"
                  />
                </button>
                {isProfileOpen && (
                  <div
                    className="absolute right-0 top-12 z-50 w-72 rounded-2xl border border-[var(--app-line)] bg-white p-4 shadow-xl shadow-slate-900/10"
                    id="workspace-profile-menu"
                    role="dialog"
                    aria-label="Workspace profile"
                  >
                    <div className="flex items-center gap-3 border-b border-slate-100 pb-3">
                      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[var(--app-brand-soft)] text-xs font-bold text-[var(--app-brand-strong)]">
                        {initials}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {userName}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-slate-500">
                          {userEmail || "Signed in"}
                        </p>
                      </div>
                    </div>
                    <button
                      className="mt-3 w-full rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-slate-700 transition hover:bg-rose-50 hover:text-rose-700"
                      onClick={() => signOut({ callbackUrl: "/login" })}
                      type="button"
                    >
                      Sign out
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-[1680px] px-4 py-6 sm:px-7 sm:py-8 lg:px-10">
          {children}
        </main>
      </div>
    </div>
  );
}
