"use client";

import Link from "next/link";
import { signOut } from "next-auth/react";
import { useState, type ReactNode } from "react";
import DashboardIcon, {
  type DashboardIconName,
} from "@/components/dashboard/dashboard-icons";

const navigation: {
  label: string;
  icon: DashboardIconName;
  href?: string;
  permission?: string;
  superAdminOnly?: boolean;
}[] = [
  { label: "Dashboard", icon: "dashboard", href: "/" },
  { label: "Audit logs", icon: "activity", href: "/audit-logs", superAdminOnly: true },
  { label: "Products", icon: "products", href: "/products", permission: "products.read" },
  { label: "Categories", icon: "categories", href: "/categories", permission: "categories.read" },
  { label: "Inventory", icon: "inventory", href: "/inventory", permission: "inventory.read" },
  { label: "Returns", icon: "activity", href: "/returns", permission: "inventory.read" },
  { label: "Damages", icon: "activity", href: "/damages", permission: "inventory.read" },
  { label: "Warehouses", icon: "warehouses", href: "/warehouses", permission: "warehouses.read" },
  { label: "Branches", icon: "branches", href: "/branches", permission: "branches.read" },
  { label: "Stock Transfers", icon: "transfers", href: "/transfers", permission: "transfers.read" },
  { label: "Suppliers", icon: "suppliers", href: "/suppliers", permission: "suppliers.read" },
  { label: "Purchases", icon: "purchases", href: "/purchases", permission: "purchases.read" },
  { label: "Reports & Analytics", icon: "reports", href: "/reports", permission: "reports.read" },
  { label: "Users & Roles", icon: "users", href: "/users", superAdminOnly: true },
  { label: "Settings", icon: "settings" },
];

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
    <div className="flex h-full flex-col bg-[#101b2d] text-slate-200">
      <div className="flex h-[76px] items-center justify-between border-b border-white/10 px-5">
        <Link
          className="flex items-center gap-3"
          href="/"
          onClick={onNavigate}
        >
          <span className="grid size-10 place-items-center rounded-xl bg-emerald-500 text-sm font-bold tracking-tight text-white shadow-lg shadow-emerald-950/30">
            CO
          </span>
          <span className="leading-tight">
            <span className="block text-sm font-semibold text-white">
              Consultancy
            </span>
            <span className="mt-1 block text-xs text-slate-400">Outfit</span>
          </span>
        </Link>
        <button
          aria-label="Close navigation"
          className="rounded-lg p-2 text-slate-400 hover:bg-white/10 hover:text-white md:hidden"
          onClick={onClose}
          type="button"
        >
          <DashboardIcon name="close" />
        </button>
      </div>

      <nav aria-label="Main navigation" className="flex-1 overflow-y-auto px-3 py-5">
        <p className="px-3 pb-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
          Workspace
        </p>
        <ul className="space-y-1">
          {navigation
            .filter((item) =>
              item.superAdminOnly
                ? isSuperAdmin
                : !item.permission || isSuperAdmin || permissionCodes.includes(item.permission),
            )
            .map((item) => {
              return (
                <li key={item.label}>
                  {item.href ? (
                    <Link
                      aria-current={activeHref === item.href ? "page" : undefined}
                      className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${
                        activeHref === item.href
                          ? "bg-emerald-500/15 text-emerald-300 ring-1 ring-inset ring-emerald-400/15"
                          : "text-slate-300 hover:bg-white/5 hover:text-white"
                      }`}
                      href={item.href}
                      onClick={onNavigate}
                    >
                      <DashboardIcon className="size-[18px]" name={item.icon} />
                      <span>{item.label}</span>
                    </Link>
                  ) : (
                    <div
                      aria-disabled="true"
                      className="flex cursor-not-allowed items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-slate-400/75"
                      title={`${item.label} is not available yet`}
                    >
                      <DashboardIcon className="size-[18px]" name={item.icon} />
                      <span>{item.label}</span>
                    </div>
                  )}
                </li>
              );
            })}
        </ul>
      </nav>

      <div className="border-t border-white/10 p-4">
        <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-200">
            <span className="size-2 rounded-full bg-emerald-400" />
            Connected workspace
          </div>
          <p className="mt-2 text-[11px] leading-5 text-slate-400">
            Use the enabled workspace tools to manage current inventory operations.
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

  const closeMobileMenu = () => setIsMobileMenuOpen(false);

  return (
    <div className="min-h-screen bg-[#f5f7fb] text-slate-900">
      {isMobileMenuOpen && (
        <button
          aria-label="Close navigation overlay"
          className="fixed inset-0 z-40 bg-slate-950/55 md:hidden"
          onClick={closeMobileMenu}
          type="button"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 w-[264px] transform transition-transform duration-200 ${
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

      <div className="min-h-screen md:pl-[264px]">
        <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur">
          <div className="flex min-h-[76px] flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3 sm:px-6 lg:px-8">
            <button
              aria-controls="dashboard-sidebar"
              aria-label="Open navigation"
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 md:hidden"
              onClick={() => setIsMobileMenuOpen(true)}
              type="button"
            >
              <DashboardIcon name="menu" />
            </button>

            <div className="min-w-0">
              <p className="text-xs text-slate-500">
                Workspace <span className="px-1 text-slate-300">/</span>{" "}
                {title}
              </p>
              <h1 className="mt-1 text-lg font-semibold tracking-tight text-slate-900">
                {title}
              </h1>
            </div>

            {activeHref === "/" && <form
              action="/"
              className="order-3 flex w-full items-center sm:order-none sm:ml-auto sm:max-w-[340px] sm:flex-1 lg:max-w-[400px]"
              role="search"
            >
              <label className="relative block w-full">
                <span className="sr-only">Search recent stock movements</span>
                <DashboardIcon
                  className="pointer-events-none absolute left-3 top-1/2 size-[18px] -translate-y-1/2 text-slate-400"
                  name="search"
                />
                <input
                  className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50/70 pl-10 pr-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
                  name="q"
                  placeholder="Search recent movements..."
                  type="search"
                />
              </label>
            </form>}

            <div className="ml-auto flex items-center gap-2 sm:ml-0">
              {(isSuperAdmin || permissionCodes.includes("notifications.read")) && <Link
                aria-label="View notifications"
                className="rounded-lg p-2.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                href="/notifications"
              >
                <DashboardIcon name="bell" />
              </Link>}

              <div className="relative">
                <button
                  aria-expanded={isProfileOpen}
                  aria-label="Workspace profile"
                  className="flex items-center gap-2 rounded-lg py-1.5 pl-1.5 pr-2 text-left hover:bg-slate-100"
                  onClick={() => {
                    setIsProfileOpen((open) => !open);
                  }}
                  type="button"
                >
                  <span className="grid size-9 place-items-center rounded-full bg-[#e5f4f1] text-xs font-semibold text-emerald-800">
                    CO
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
                    className="absolute right-0 top-12 z-50 w-64 rounded-xl border border-slate-200 bg-white p-4 shadow-xl shadow-slate-900/10"
                    role="status"
                  >
                    <p className="text-sm font-semibold text-slate-900">
                      {userName}
                    </p>
                    <p className="mt-2 text-xs leading-5 text-slate-500">
                      {userEmail}
                    </p>
                    <button
                      className="mt-3 w-full rounded-lg bg-slate-900 px-3 py-2 text-left text-xs font-semibold text-white hover:bg-slate-700"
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

        <main className="mx-auto max-w-[1600px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
