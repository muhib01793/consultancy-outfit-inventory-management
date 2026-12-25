
import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";

import { updateWarehouseSchema } from "@/modules/warehouses/schemas";
import {
  getWarehouseById,
  updateWarehouse,
  InvalidWarehouseBranchError,
  WarehouseConflictError,
  WarehouseNotFoundError,
} from "@/modules/warehouses/service";
import {
  canAccessBranch,
  authorizeRequest,
  canAccessWarehouse,
} from "@/lib/auth/authorization";
import { uuidSchema } from "@/lib/validation/uuid";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(
  _request: NextRequest,
  context: RouteContext,
) {
  const access = await authorizeRequest("warehouses.read");
  if (access.response) return access.response;

  try {
    const { id } = await context.params;
    if (!uuidSchema.safeParse(id).success) {
      return NextResponse.json(
        { success: false, message: "Invalid warehouse ID." },
        { status: 400 },
      );
    }
    if (
      !access.user?.roleCodes.includes("SUPER_ADMIN") &&
      !(await canAccessWarehouse(access.user!, id))
    ) {
      return Response.json(
        { success: false, message: "Warehouse not found." },
        { status: 404 },
      );
    }
    const warehouse = await getWarehouseById(id);

    return NextResponse.json({
      success: true,
      data: warehouse,
    });
  } catch (error) {
    if (error instanceof WarehouseNotFoundError) {
      return NextResponse.json(
        { success: false, message: error.message },
        { status: 404 },
      );
    }

    return NextResponse.json(
      { success: false, message: "Failed to retrieve warehouse." },
      { status: 500 },
    );
  }
}

export async function PATCH(
  request: NextRequest,
  context: RouteContext,
) {
  const access = await authorizeRequest("warehouses.write");
  if (access.response) return access.response;

  try {
    const { id } = await context.params;
    if (!uuidSchema.safeParse(id).success) {
      return NextResponse.json(
        { success: false, message: "Invalid warehouse ID." },
        { status: 400 },
      );
    }
    if (
      !access.user?.roleCodes.includes("SUPER_ADMIN") &&
      !(await canAccessWarehouse(access.user!, id))
    ) {
      return Response.json(
        { success: false, message: "Warehouse not found." },
        { status: 404 },
      );
    }
    const body: unknown = await request.json();
    const input = updateWarehouseSchema.parse(body);
    if (
      input.branchId &&
      !access.user?.roleCodes.includes("SUPER_ADMIN") &&
      !(await canAccessBranch(access.user!, input.branchId))
    ) {
      return Response.json(
        { success: false, message: "Branch not found." },
        { status: 404 },
      );
    }

    const warehouse = await updateWarehouse(id, input, access.user!.id);

    return NextResponse.json({
      success: true,
      message: "Warehouse updated successfully.",
      data: warehouse,
    });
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

    if (error instanceof WarehouseNotFoundError) {
      return NextResponse.json(
        { success: false, message: error.message },
        { status: 404 },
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
      { success: false, message: "Failed to update warehouse." },
      { status: 500 },
    );
  }
}
