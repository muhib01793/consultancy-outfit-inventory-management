import { NextRequest, NextResponse } from "next/server";

import { authorizeRequest, canAccessWarehouse } from "@/lib/auth/authorization";
import {
  createPurchaseOrder,
  listPurchaseOrders,
  PurchaseOrderReferenceError,
} from "@/modules/purchases/service";
import {
  createPurchaseOrderSchema,
  purchaseOrderListQuerySchema,
} from "@/modules/purchases/schemas";

export async function GET(request: NextRequest) {
  const access = await authorizeRequest("purchases.read");
  if (access.response) return access.response;
  try {
    const params = request.nextUrl.searchParams;
    const validation = purchaseOrderListQuerySchema.safeParse({
      search: params.get("search") ?? undefined,
      status: params.get("status") ?? undefined,
      supplierId: params.get("supplierId") ?? undefined,
      warehouseId: params.get("warehouseId") ?? undefined,
      page: params.get("page"),
      limit: params.get("limit"),
    });
    if (!validation.success) {
      return NextResponse.json(
        { success: false, message: "Invalid query parameters.", errors: validation.error.issues },
        { status: 400 },
      );
    }
    const scope = access.user?.roleCodes.includes("SUPER_ADMIN")
      ? undefined
      : { warehouseIds: access.user?.warehouseIds ?? [], branchIds: access.user?.branchIds ?? [] };
    return NextResponse.json({
      success: true,
      ...(await listPurchaseOrders(validation.data, scope)),
    });
  } catch (error) {
    console.error("GET /api/purchases failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return NextResponse.json(
      { success: false, message: "Unable to retrieve purchase orders." },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  const access = await authorizeRequest("purchases.write");
  if (access.response) return access.response;
  try {
    const body: unknown = await request.json();
    const validation = createPurchaseOrderSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { success: false, message: "Validation failed.", errors: validation.error.issues },
        { status: 400 },
      );
    }
    if (
      access.user?.roleCodes.includes("SUPER_ADMIN") !== true &&
      !(await canAccessWarehouse(access.user!, validation.data.warehouseId))
    ) {
      return NextResponse.json(
        { success: false, message: "Warehouse not found." },
        { status: 404 },
      );
    }
    const order = await createPurchaseOrder(validation.data, access.user!.id);
    return NextResponse.json(
      { success: true, message: "Purchase order created as draft.", data: order },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof SyntaxError) {
      return NextResponse.json(
        { success: false, message: "Invalid JSON request body." },
        { status: 400 },
      );
    }
    if (error instanceof PurchaseOrderReferenceError) {
      return NextResponse.json({ success: false, message: error.message }, { status: 400 });
    }
    console.error("POST /api/purchases failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return NextResponse.json(
      { success: false, message: "Unable to create purchase order." },
      { status: 500 },
    );
  }
}
