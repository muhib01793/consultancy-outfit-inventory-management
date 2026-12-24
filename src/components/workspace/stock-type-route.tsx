import { Suspense } from "react";
import { redirect } from "next/navigation";

import DashboardShell from "@/components/dashboard/dashboard-shell";
import StockTypePage from "@/components/workspace/stock-type-page";
import { getAuthenticatedUser } from "@/lib/auth/authorization";

type StockType = "RETURN" | "DAMAGE";

export default function StockTypeRoute({
  type,
  title,
}: {
  type: StockType;
  title: string;
}) {
  return (
    <Suspense fallback={<main className="p-8 text-sm text-slate-500">Loading {title.toLowerCase()}...</main>}>
      <ProtectedStockTypePage type={type} title={title} />
    </Suspense>
  );
}

async function ProtectedStockTypePage({ type, title }: { type: StockType; title: string }) {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login");
  const isSuperAdmin = user.roleCodes.includes("SUPER_ADMIN");
  if (!isSuperAdmin && !user.permissionCodes.includes("inventory.read")) redirect("/");
  const canWrite =
    isSuperAdmin ||
    (user.permissionCodes.includes("inventory.write") &&
      user.permissionCodes.includes("products.read") &&
      user.permissionCodes.includes("warehouses.read"));
  const activeHref = type === "RETURN" ? "/returns" : "/damages";
  return (
    <DashboardShell
      activeHref={activeHref}
      isSuperAdmin={isSuperAdmin}
      permissionCodes={user.permissionCodes}
      title={title}
      userEmail={user.email}
      userName={user.name}
    >
      <StockTypePage canWrite={canWrite} title={title} type={type} />
    </DashboardShell>
  );
}
