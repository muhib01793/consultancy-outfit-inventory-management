
import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";

import { createCategorySchema } from "@/modules/categories/schemas";
import {
  CategoryConflictError,
  createCategory,
  getCategories,
} from "@/modules/categories/service";

function getPositiveInteger(
  value: string | null,
  fallback: number,
  maximum: number,
): number {
  if (!value) return fallback;

  const parsed = Number(value);

  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    return fallback;
  }

  return Math.min(parsed, maximum);
}

// GET /api/categories
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;

    const search = searchParams.get("search")?.trim() || undefined;
    const page = getPositiveInteger(searchParams.get("page"), 1, 100000);
    const limit = getPositiveInteger(searchParams.get("limit"), 20, 100);

    const activeParam = searchParams.get("isActive");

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

    const isActive =
      activeParam === null ? undefined : activeParam === "true";

    const result = await getCategories({
      search,
      page,
      limit,
      isActive,
    });

    return NextResponse.json({
      success: true,
      ...result,
    });
  } catch (error) {
    console.error("GET /api/categories failed:", error);

    return NextResponse.json(
      { success: false, message: "Unable to retrieve categories." },
      { status: 500 },
    );
  }
}

// POST /api/categories
export async function POST(request: NextRequest) {
  try {
    const body: unknown = await request.json();
    const validation = createCategorySchema.safeParse(body);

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

    const category = await createCategory(validation.data);

    return NextResponse.json(
      {
        success: true,
        message: "Category created successfully.",
        data: category,
      },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof CategoryConflictError) {
      return NextResponse.json(
        { success: false, message: error.message },
        { status: 409 },
      );
    }

    if (error instanceof SyntaxError || error instanceof ZodError) {
      return NextResponse.json(
        { success: false, message: "Invalid request body." },
        { status: 400 },
      );
    }

    console.error("POST /api/categories failed:", error);

    return NextResponse.json(
      { success: false, message: "Unable to create category." },
      { status: 500 },
    );
  }
}
