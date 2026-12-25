
import { NextRequest, NextResponse } from "next/server";

import { updateCategorySchema } from "@/modules/categories/schemas";

import {
  CategoryConflictError,
  CategoryNotFoundError,
  getCategoryById,
  updateCategory,
} from "@/modules/categories/service";
import { authorizeRequest } from "@/lib/auth/authorization";

type RouteContext = {
  params: Promise<{ id: string }>;
};

function isValidId(id: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
}

// GET /api/categories/[id]
export async function GET(
  _request: NextRequest,
  context: RouteContext,
) {
  const access = await authorizeRequest("categories.read");
  if (access.response) return access.response;

  try {
    const { id } = await context.params;

    if (!isValidId(id)) {
      return NextResponse.json(
        { success: false, message: "Invalid category ID." },
        { status: 400 },
      );
    }

    const category = await getCategoryById(id);

    return NextResponse.json({
      success: true,
      data: category,
    });
  } catch (error) {
    if (error instanceof CategoryNotFoundError) {
      return NextResponse.json(
        { success: false, message: error.message },
        { status: 404 },
      );
    }

    console.error("GET /api/categories/[id] failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });

    return NextResponse.json(
      { success: false, message: "Unable to retrieve category." },
      { status: 500 },
    );
  }
}

// PATCH /api/categories/[id]
export async function PATCH(
  request: NextRequest,
  context: RouteContext,
) {
  const access = await authorizeRequest("categories.write");
  if (access.response) return access.response;

  try {
    const { id } = await context.params;

    if (!isValidId(id)) {
      return NextResponse.json(
        { success: false, message: "Invalid category ID." },
        { status: 400 },
      );
    }

    const body: unknown = await request.json();
    const validation = updateCategorySchema.safeParse(body);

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

    const category = await updateCategory(id, validation.data, access.user!.id);

    return NextResponse.json({
      success: true,
      message: "Category updated successfully.",
      data: category,
    });
  } catch (error) {
    if (error instanceof CategoryConflictError) {
      return NextResponse.json(
        { success: false, message: error.message },
        { status: 409 },
      );
    }

    if (error instanceof CategoryNotFoundError) {
      return NextResponse.json(
        { success: false, message: error.message },
        { status: 404 },
      );
    }

    if (error instanceof SyntaxError) {
      return NextResponse.json(
        { success: false, message: "Invalid request body." },
        { status: 400 },
      );
    }

    console.error("PATCH /api/categories/[id] failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });

    return NextResponse.json(
      { success: false, message: "Unable to update category." },
      { status: 500 },
    );
  }
}
