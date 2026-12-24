import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { authorizeRequest, canAccessWarehouse } from "@/lib/auth/authorization";
import {
  getPurchaseOrder,
  PurchaseOrderConflictError,
  PurchaseOrderNotFoundError,
  updatePurchaseOrderStatus,
} from "@/modules/purchases/service";

type RouteContext = { params: Promise<{ id: string }> };
const idSchema = z.uuid();

async function getVisibleOrder(id: string, user: NonNullable<Awaited<ReturnType<typeof authorizeRequest>>["user"]>) {
  const order = await getPurchaseOrder(id);
  if (
    !user.roleCodes.includes("SUPER_ADMIN") &&
    !(await canAccessWarehouse(user, order.warehouse.id))
  ) {
    throw new PurchaseOrderNotFoundError();
  }
  return order;
}

export async function GET(_request: NextRequest, context: RouteContext) {
  const access = await authorizeRequest("purchases.read");
  if (access.response) return access.response;
  try {
    const { id } = await context.params;
    if (!idSchema.safeParse(id).success) {
      return NextResponse.json({ success: false, message: "Invalid purchase order ID." }, { status: 400 });
    }
    return NextResponse.json({
      success: true,
      data: await getVisibleOrder(id, access.user!),
    });
  } catch (error) {
    if (error instanceof PurchaseOrderNotFoundError) {
      return NextResponse.json({ success: false, message: "Purchase order not found." }, { status: 404 });
    }
    console.error("GET /api/purchases/[id] failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return NextResponse.json(
      { success: false, message: "Unable to retrieve purchase order." },
      { status: 500 },
    );
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const access = await authorizeRequest("purchases.write");
  if (access.response) return access.response;
  try {
    const { id } = await context.params;
    if (!idSchema.safeParse(id).success) {
      return NextResponse.json({ success: false, message: "Invalid purchase order ID." }, { status: 400 });
    }
    await getVisibleOrder(id, access.user!);
    const body: unknown = await request.json();
    const validation = z.object({ status: z.enum(["ORDERED", "CANCELLED"]) }).safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { success: false, message: "Validation failed.", errors: validation.error.issues },
        { status: 400 },
      );
    }
    const order = await updatePurchaseOrderStatus(
      id,
      validation.data.status,
      access.user!.id,
    );
    return NextResponse.json({ success: true, message: "Purchase order status updated.", data: order });
  } catch (error) {
    if (error instanceof PurchaseOrderNotFoundError) {
      return NextResponse.json({ success: false, message: "Purchase order not found." }, { status: 404 });
    }
    if (error instanceof PurchaseOrderConflictError) {
      return NextResponse.json({ success: false, message: error.message }, { status: 409 });
    }
    if (error instanceof SyntaxError) {
      return NextResponse.json({ success: false, message: "Invalid JSON request body." }, { status: 400 });
    }
    console.error("PATCH /api/purchases/[id] failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return NextResponse.json(
      { success: false, message: "Unable to update purchase order." },
      { status: 500 },
    );
  }
}
