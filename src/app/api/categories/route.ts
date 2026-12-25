
import { NextRequest, NextResponse } from "next/server";

import {
  createCategorySchema,
  listCategoriesQuerySchema,
} from "@/modules/categories/schemas";
import {
  CategoryConflictError,
  createCategory,
  getCategories,
} from "@/modules/categories/service";
import { authorizeRequest } from "@/lib/auth/authorization";

// GET /api/categories
export async function GET(request: NextRequest) {
  const access = await authorizeRequest("categories.read");
  if (access.response) return access.response;

  try {
    const searchParams = request.nextUrl.searchParams;
    const validation = listCategoriesQuerySchema.safeParse({
      search: searchParams.get("search") ?? undefined,
      page: searchParams.get("page"),
      limit: searchParams.get("limit"),
      isActive: searchParams.get("isActive") ?? undefined,
    });

    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid query parameters.",
          errors: validation.error.issues,
        },
        { status: 400 },
      );
    }

    const result = await getCategories({
      ...validation.data,
      search: validation.data.search || undefined,
    });

    return NextResponse.json({
      success: true,
      ...result,
    });
  } catch (error) {
    console.error("GET /api/categories failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });

    return NextResponse.json(
      { success: false, message: "Unable to retrieve categories." },
      { status: 500 },
    );
  }
}

// POST /api/categories
export async function POST(request: NextRequest) {
  const access = await authorizeRequest("categories.write");
  if (access.response) return access.response;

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

    const category = await createCategory(validation.data, access.user!.id);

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

    if (error instanceof SyntaxError) {
      return NextResponse.json(
        { success: false, message: "Invalid request body." },
        { status: 400 },
      );
    }

    console.error("POST /api/categories failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });

    return NextResponse.json(
      { success: false, message: "Unable to create category." },
      { status: 500 },
    );
  }
}
