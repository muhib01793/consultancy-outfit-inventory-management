import { NextRequest, NextResponse } from "next/server";
import { ZodError, z } from "zod";

import { authorizeRequest, canAccessWarehouse } from "@/lib/auth/authorization";
import {
  getPurchaseOrder,
  PurchaseOrderConflictError,
  PurchaseOrderNotFoundError,
  PurchaseOrderReferenceError,
  receivePurchaseOrder,
} from "@/modules/purchases/service";
import { receivePurchaseOrderSchema } from "@/modules/purchases/schemas";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: NextRequest, context: RouteContext) {
  const access = await authorizeRequest("purchases.receive");
  if (access.response) return access.response;
  try {
    const { id } = await context.params;
    if (!z.uuid().safeParse(id).success) {
      return NextResponse.json({ success: false, message: "Invalid purchase order ID." }, { status: 400 });
    }
    const order = await getPurchaseOrder(id);
    if (
      access.user?.roleCodes.includes("SUPER_ADMIN") !== true &&
      !(await canAccessWarehouse(access.user!, order.warehouse.id))
    ) {
      return NextResponse.json({ success: false, message: "Purchase order not found." }, { status: 404 });
    }
    const body: unknown = await request.json();
    const input = receivePurchaseOrderSchema.parse(body);
    const idempotencyKey = request.headers.get("idempotency-key")?.trim() ?? "";
    const result = await receivePurchaseOrder(id, access.user!.id, idempotencyKey, input);
    return NextResponse.json({
      success: true,
      message: result.order.status === "RECEIVED" ? "Purchase order fully received." : "Receipt recorded.",
      replayed: result.replayed,
      data: result.order,
    });
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { success: false, message: "Validation failed.", errors: error.issues },
        { status: 400 },
      );
    }
    if (error instanceof SyntaxError) {
      return NextResponse.json({ success: false, message: "Invalid JSON request body." }, { status: 400 });
    }
    if (error instanceof PurchaseOrderNotFoundError) {
      return NextResponse.json({ success: false, message: "Purchase order not found." }, { status: 404 });
    }
    if (error instanceof PurchaseOrderReferenceError) {
      return NextResponse.json({ success: false, message: error.message }, { status: 400 });
    }
    if (error instanceof PurchaseOrderConflictError) {
      return NextResponse.json({ success: false, message: error.message }, { status: 409 });
    }
    console.error("POST /api/purchases/[id]/receive failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return NextResponse.json(
      { success: false, message: "Unable to receive purchase order." },
      { status: 500 },
    );
  }
}
