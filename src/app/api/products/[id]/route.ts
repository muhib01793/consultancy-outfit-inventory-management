
import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";

import { updateProductSchema } from "@/modules/products/schemas";

import {
  ProductConflictError,
  ProductNotFoundError,
  InvalidProductCategoryError,
  getProductById,
  updateProduct,
} from "@/modules/products/service";
import { authorizeRequest } from "@/lib/auth/authorization";
import { uuidSchema } from "@/lib/validation/uuid";

type RouteContext = {
  params: Promise<{ id: string }>;
};

// GET /api/products/[id]
export async function GET(
  _request: NextRequest,
  context: RouteContext,
) {
  const access = await authorizeRequest("products.read");
  if (access.response) return access.response;

  try {
    const { id } = await context.params;
    if (!uuidSchema.safeParse(id).success) {
      return NextResponse.json(
        { success: false, message: "Invalid product ID." },
        { status: 400 },
      );
    }

    const product = await getProductById(id);

    return NextResponse.json({
      success: true,
      data: product,
    });
  } catch (error) {
    if (error instanceof ProductNotFoundError) {
      return NextResponse.json(
        { success: false, message: error.message },
        { status: 404 },
      );
    }

    console.error("GET /api/products/[id] failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });

    return NextResponse.json(
      { success: false, message: "Unable to retrieve product." },
      { status: 500 },
    );
  }
}

// PATCH /api/products/[id]
export async function PATCH(
  request: NextRequest,
  context: RouteContext,
) {
  const access = await authorizeRequest("products.write");
  if (access.response) return access.response;

  try {
    const { id } = await context.params;
    if (!uuidSchema.safeParse(id).success) {
      return NextResponse.json(
        { success: false, message: "Invalid product ID." },
        { status: 400 },
      );
    }

    const body: unknown = await request.json();

    const validation = updateProductSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          message: "Validation failed.",
          errors: validation.error.issues,
        },
        { status: 400 },
      );
    }

    const product = await updateProduct(id, validation.data, access.user!.id);

    return NextResponse.json({
      success: true,
      message: "Product updated successfully.",
      data: product,
    });
  } catch (error) {
    if (error instanceof ProductNotFoundError) {
      return NextResponse.json(
        { success: false, message: error.message },
        { status: 404 },
      );
    }

    if (error instanceof ProductConflictError) {
      return NextResponse.json(
        { success: false, message: error.message },
        { status: 409 },
      );
    }

    if (error instanceof InvalidProductCategoryError) {
      return NextResponse.json(
        { success: false, message: error.message },
        { status: 400 },
      );
    }

    if (error instanceof SyntaxError || error instanceof ZodError) {
      return NextResponse.json(
        { success: false, message: "Invalid request body." },
        { status: 400 },
      );
    }

    console.error("PATCH /api/products/[id] failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });

    return NextResponse.json(
      { success: false, message: "Unable to update product." },
      { status: 500 },
    );
  }
}
