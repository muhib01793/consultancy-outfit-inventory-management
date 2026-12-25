
import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";

import { createWarehouseSchema, warehouseListQuerySchema } from "@/modules/warehouses/schemas";
import {
  createWarehouse,
  getWarehouses,
  InvalidWarehouseBranchError,
  WarehouseConflictError,
} from "@/modules/warehouses/service";
import {
  authorizeRequest,
  canAccessBranch,
} from "@/lib/auth/authorization";

export async function GET(request: NextRequest) {
  const access = await authorizeRequest("warehouses.read");
  if (access.response) return access.response;

  try {
    const params = request.nextUrl.searchParams;

    const validation = warehouseListQuerySchema.safeParse({
      search: params.get("search") ?? undefined,
      page: params.get("page"),
      limit: params.get("limit"),
      branchId: params.get("branchId") ?? undefined,
      isActive: params.get("isActive") ?? undefined,
    });
    if (!validation.success) {
      return NextResponse.json(
        { success: false, message: "Invalid query parameters.", errors: validation.error.issues },
        { status: 400 },
      );
    }

    const result = await getWarehouses({
      ...validation.data,
      search: validation.data.search || undefined,
      ...(access.user?.roleCodes.includes("SUPER_ADMIN")
        ? {}
        : {
            branchIds: access.user?.branchIds ?? [],
            warehouseIds: access.user?.warehouseIds ?? [],
          }),
    });

    return NextResponse.json({
      success: true,
      ...result,
    });
  } catch {
    return NextResponse.json(
      { success: false, message: "Failed to retrieve warehouses." },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  const access = await authorizeRequest("warehouses.write");
  if (access.response) return access.response;

  try {
    const body: unknown = await request.json();
    const input = createWarehouseSchema.parse(body);
    if (
      !access.user?.roleCodes.includes("SUPER_ADMIN") &&
      !(await canAccessBranch(access.user!, input.branchId))
    ) {
      return NextResponse.json(
        { success: false, message: "Branch not found." },
        { status: 404 },
      );
    }

    const warehouse = await createWarehouse(input, access.user!.id);

    return NextResponse.json(
      {
        success: true,
        message: "Warehouse created successfully.",
        data: warehouse,
      },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        {
          success: false,
          message: "Validation failed.",
          errors: error.issues,
        },
        { status: 400 },
      );
    }

    if (error instanceof InvalidWarehouseBranchError) {
      return NextResponse.json(
        { success: false, message: error.message },
        { status: 400 },
      );
    }

    if (error instanceof WarehouseConflictError) {
      return NextResponse.json(
        { success: false, message: error.message },
        { status: 409 },
      );
    }

    if (error instanceof SyntaxError) {
      return NextResponse.json(
        { success: false, message: "Invalid JSON request body." },
        { status: 400 },
      );
    }

    return NextResponse.json(
      { success: false, message: "Failed to create warehouse." },
      { status: 500 },
    );
  }
}
