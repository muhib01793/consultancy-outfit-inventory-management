import { Suspense } from "react";
import { redirect } from "next/navigation";

import DashboardShell from "@/components/dashboard/dashboard-shell";
import CatalogPage from "@/components/workspace/catalog-page";
import { getAuthenticatedUser } from "@/lib/auth/authorization";

type CatalogModule = "products" | "categories" | "branches" | "warehouses";

const titles: Record<CatalogModule, string> = {
  products: "Products",
  categories: "Categories",
  branches: "Branches",
  warehouses: "Warehouses",
};

export default function CatalogRoute({ module }: { module: CatalogModule }) {
  return (
    <Suspense fallback={<main className="p-8 text-sm text-slate-500">Loading {titles[module].toLowerCase()}...</main>}>
      <ProtectedCatalogRoute module={module} />
    </Suspense>
  );
}

async function ProtectedCatalogRoute({ module }: { module: CatalogModule }) {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login");
  const isSuperAdmin = user.roleCodes.includes("SUPER_ADMIN");
  const permissionCodes = user.permissionCodes;
  const readPermission = `${module}.read`;
  if (!isSuperAdmin && !permissionCodes.includes(readPermission)) redirect("/");
  const optionsPermission = module === "products" ? "categories.read" : "branches.read";

  return (
    <DashboardShell
      activeHref={`/${module}`}
      isSuperAdmin={isSuperAdmin}
      permissionCodes={permissionCodes}
      title={titles[module]}
      userEmail={user.email}
      userName={user.name}
    >
      <CatalogPage
        canReadOptions={isSuperAdmin || permissionCodes.includes(optionsPermission)}
        canWrite={isSuperAdmin || permissionCodes.includes(`${module}.write`)}
        module={module}
        title={titles[module]}
      />
    </DashboardShell>
  );
}
