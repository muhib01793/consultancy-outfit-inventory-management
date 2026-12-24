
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

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(
  _request: NextRequest,
  context: RouteContext,
) {
  try {
    const { id } = await context.params;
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
  try {
    const { id } = await context.params;
    const body: unknown = await request.json();
    const input = updateWarehouseSchema.parse(body);

    const warehouse = await updateWarehouse(id, input);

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
