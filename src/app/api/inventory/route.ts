import { NextRequest, NextResponse } from "next/server";

import { authorizeRequest } from "@/lib/auth/authorization";
import { listInventory } from "@/modules/inventory/service";
import { listInventoryQuerySchema } from "@/modules/inventory/schemas";

export async function GET(request: NextRequest) {
  const access = await authorizeRequest("inventory.read");
  if (access.response) return access.response;

  try {
    const params = request.nextUrl.searchParams;
    const validation = listInventoryQuerySchema.safeParse({
      search: params.get("search") ?? undefined,
      page: params.get("page"),
      limit: params.get("limit"),
      productId: params.get("productId") ?? undefined,
      warehouseId: params.get("warehouseId") ?? undefined,
      branchId: params.get("branchId") ?? undefined,
      categoryId: params.get("categoryId") ?? undefined,
      status: params.get("status") ?? undefined,
    });
    if (!validation.success) {
      return NextResponse.json(
        { success: false, message: "Invalid query parameters.", errors: validation.error.issues },
        { status: 400 },
      );
    }

    const scope = access.user?.roleCodes.includes("SUPER_ADMIN")
      ? undefined
      : {
          branchIds: access.user?.branchIds ?? [],
          warehouseIds: access.user?.warehouseIds ?? [],
        };
    const result = await listInventory(validation.data, scope);
    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    console.error("GET /api/inventory failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return NextResponse.json(
      { success: false, message: "Unable to retrieve inventory." },
      { status: 500 },
    );
  }
}
