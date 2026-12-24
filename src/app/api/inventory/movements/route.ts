import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";

import {
  authorizeRequest,
  canAccessWarehouse,
} from "@/lib/auth/authorization";
import {
  createStockMovement,
  InsufficientStockError,
  InventoryConflictError,
  InvalidInventoryReferenceError,
  listStockMovements,
} from "@/modules/inventory/service";
import {
  createStockMovementSchema,
  listMovementQuerySchema,
} from "@/modules/inventory/schemas";

export async function GET(request: NextRequest) {
  const access = await authorizeRequest("inventory.read");
  if (access.response) return access.response;

  try {
    const params = request.nextUrl.searchParams;
    const validation = listMovementQuerySchema.safeParse({
      page: params.get("page"),
      limit: params.get("limit"),
      productId: params.get("productId") ?? undefined,
      warehouseId: params.get("warehouseId") ?? undefined,
      branchId: params.get("branchId") ?? undefined,
      type: params.get("type") ?? undefined,
      from: params.get("from") ?? undefined,
      to: params.get("to") ?? undefined,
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
    return NextResponse.json({
      success: true,
      ...(await listStockMovements(validation.data, scope)),
    });
  } catch (error) {
    console.error("GET /api/inventory/movements failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return NextResponse.json(
      { success: false, message: "Unable to retrieve stock movements." },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  const access = await authorizeRequest("inventory.write");
  if (access.response) return access.response;

  try {
    const body: unknown = await request.json();
    const validation = createStockMovementSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { success: false, message: "Validation failed.", errors: validation.error.issues },
        { status: 400 },
      );
    }

    const idempotencyKey = request.headers.get("idempotency-key")?.trim();
    if (!idempotencyKey || idempotencyKey.length < 8 || idempotencyKey.length > 128) {
      return NextResponse.json(
        { success: false, message: "Idempotency-Key header must contain 8-128 characters." },
        { status: 400 },
      );
    }

    if (
      !access.user?.roleCodes.includes("SUPER_ADMIN") &&
      !(await canAccessWarehouse(access.user!, validation.data.warehouseId))
    ) {
      return NextResponse.json(
        { success: false, message: "Warehouse not found." },
        { status: 404 },
      );
    }

    const result = await createStockMovement(
      validation.data,
      access.user!.id,
      idempotencyKey,
    );
    const movement = {
      ...result.movement,
      quantityDelta: result.movement.quantityDelta.toString(),
    };
    return NextResponse.json(
      {
        success: true,
        message: result.replayed ? "Stock movement already recorded." : "Stock movement recorded.",
        replayed: result.replayed,
        data: movement,
      },
      { status: result.replayed ? 200 : 201 },
    );
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { success: false, message: "Validation failed.", errors: error.issues },
        { status: 400 },
      );
    }
    if (error instanceof InsufficientStockError || error instanceof InventoryConflictError) {
      return NextResponse.json(
        { success: false, message: error.message },
        { status: 409 },
      );
    }
    if (error instanceof InvalidInventoryReferenceError) {
      return NextResponse.json(
        { success: false, message: error.message },
        { status: 400 },
      );
    }
    if (error instanceof SyntaxError) {
      return NextResponse.json(
        { success: false, message: "Invalid JSON request body." },
        { status: 400 },
      );
    }
    console.error("POST /api/inventory/movements failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return NextResponse.json(
      { success: false, message: "Unable to record stock movement." },
      { status: 500 },
    );
  }
}
