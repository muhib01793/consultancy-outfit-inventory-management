import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";

import {
  authorizeRequest,
  canAccessWarehouse,
} from "@/lib/auth/authorization";
import {
  getInventoryDetails,
  InvalidInventoryReferenceError,
  InventoryNotFoundError,
  updateInventoryReorderLevel,
} from "@/modules/inventory/service";
import {
  inventoryDetailParamsSchema,
  updateReorderLevelSchema,
} from "@/modules/inventory/schemas";

type RouteContext = {
  params: Promise<{ warehouseId: string; productId: string }>;
};

async function getAuthorizedParams(context: RouteContext, permission: string) {
  const access = await authorizeRequest(permission);
  if (access.response) return { response: access.response, params: null, user: null };

  const validation = inventoryDetailParamsSchema.safeParse(await context.params);
  if (!validation.success) {
    return {
      response: NextResponse.json(
        { success: false, message: "Invalid inventory identifier." },
        { status: 400 },
      ),
      params: null,
      user: access.user,
    };
  }
  if (
    !access.user?.roleCodes.includes("SUPER_ADMIN") &&
    !(await canAccessWarehouse(access.user!, validation.data.warehouseId))
  ) {
    return {
      response: NextResponse.json(
        { success: false, message: "Inventory record not found." },
        { status: 404 },
      ),
      params: null,
      user: access.user,
    };
  }
  return { response: null, params: validation.data, user: access.user };
}

export async function GET(
  _request: NextRequest,
  context: RouteContext,
) {
  const access = await getAuthorizedParams(context, "inventory.read");
  if (access.response) return access.response;

  try {
    const data = await getInventoryDetails(
      access.params!.warehouseId,
      access.params!.productId,
    );
    return NextResponse.json({ success: true, data });
  } catch (error) {
    if (error instanceof InventoryNotFoundError) {
      return NextResponse.json(
        { success: false, message: error.message },
        { status: 404 },
      );
    }
    console.error("GET /api/inventory/[warehouseId]/[productId] failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return NextResponse.json(
      { success: false, message: "Unable to retrieve inventory record." },
      { status: 500 },
    );
  }
}

export async function PATCH(
  request: NextRequest,
  context: RouteContext,
) {
  const access = await getAuthorizedParams(context, "inventory.write");
  if (access.response) return access.response;

  try {
    const body: unknown = await request.json();
    const validation = updateReorderLevelSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { success: false, message: "Validation failed.", errors: validation.error.issues },
        { status: 400 },
      );
    }
    const data = await updateInventoryReorderLevel(
      access.params!.warehouseId,
      access.params!.productId,
      validation.data.reorderLevel,
      access.user!.id,
    );
    return NextResponse.json({
      success: true,
      message: "Reorder level updated successfully.",
      data,
    });
  } catch (error) {
    if (error instanceof InvalidInventoryReferenceError) {
      return NextResponse.json(
        { success: false, message: error.message },
        { status: 400 },
      );
    }
    if (error instanceof ZodError) {
      return NextResponse.json(
        { success: false, message: "Validation failed.", errors: error.issues },
        { status: 400 },
      );
    }
    if (error instanceof SyntaxError) {
      return NextResponse.json(
        { success: false, message: "Invalid JSON request body." },
        { status: 400 },
      );
    }
    console.error("PATCH /api/inventory/[warehouseId]/[productId] failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return NextResponse.json(
      { success: false, message: "Unable to update reorder level." },
      { status: 500 },
    );
  }
}
