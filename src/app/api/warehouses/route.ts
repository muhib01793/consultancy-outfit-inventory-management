
import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";

import { createWarehouseSchema } from "@/modules/warehouses/schemas";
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

    const search = params.get("search")?.trim() || undefined;
    const page = Number(params.get("page") ?? 1);
    const limit = Number(params.get("limit") ?? 20);
    const branchId = params.get("branchId") || undefined;
    const activeParam = params.get("isActive");

    if (
      !Number.isInteger(page) ||
      page < 1 ||
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > 100
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid pagination parameters." },
        { status: 400 },
      );
    }

    if (
      activeParam !== null &&
      activeParam !== "true" &&
      activeParam !== "false"
    ) {
      return NextResponse.json(
        { success: false, message: "isActive must be true or false." },
        { status: 400 },
      );
    }

    const result = await getWarehouses({
      search,
      page,
      limit,
      branchId,
      ...(access.user?.roleCodes.includes("SUPER_ADMIN")
        ? {}
        : {
            branchIds: access.user?.branchIds ?? [],
            warehouseIds: access.user?.warehouseIds ?? [],
          }),
      ...(activeParam !== null && {
        isActive: activeParam === "true",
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
