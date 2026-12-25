
import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";

import { createProductSchema } from "@/modules/products/schemas";
import {
  createProduct,
  getProducts,
  ProductConflictError,
  InvalidProductCategoryError,
} from "@/modules/products/service";
import { authorizeRequest } from "@/lib/auth/authorization";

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

// GET /api/products
export async function GET(request: NextRequest) {
  const access = await authorizeRequest("products.read");
  if (access.response) return access.response;

  try {
    const searchParams = request.nextUrl.searchParams;

    const search = searchParams.get("search")?.trim() || undefined;

    const page = getPositiveInteger(
      searchParams.get("page"),
      1,
      100000,
    );

    const limit = getPositiveInteger(
      searchParams.get("limit"),
      20,
      100,
    );

    const categoryId = searchParams.get("categoryId") || undefined;

    const activeParam = searchParams.get("isActive");

    if (
      activeParam !== null &&
      activeParam !== "true" &&
      activeParam !== "false"
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "isActive must be true or false.",
        },
        { status: 400 },
      );
    }

    const isActive =
      activeParam === null ? undefined : activeParam === "true";

    const result = await getProducts({
      search,
      page,
      limit,
      categoryId,
      isActive,
    });

    return NextResponse.json({
      success: true,
      ...result,
    });
  } catch (error) {
    console.error("GET /api/products failed:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to retrieve products.",
      },
      { status: 500 },
    );
  }
}

// POST /api/products
export async function POST(request: NextRequest) {
  const access = await authorizeRequest("products.write");
  if (access.response) return access.response;

  try {
    const body: unknown = await request.json();

    const validation = createProductSchema.safeParse(body);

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

    const product = await createProduct(validation.data, access.user!.id);

    return NextResponse.json(
      {
        success: true,
        message: "Product created successfully.",
        data: product,
      },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof ProductConflictError) {
      return NextResponse.json(
        {
          success: false,
          message: error.message,
        },
        { status: 409 },
      );
    }

    if (error instanceof InvalidProductCategoryError) {
      return NextResponse.json(
        {
          success: false,
          message: error.message,
        },
        { status: 400 },
      );
    }

    if (error instanceof SyntaxError || error instanceof ZodError) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid request body.",
        },
        { status: 400 },
      );
    }

    console.error("POST /api/products failed:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to create product.",
      },
      { status: 500 },
    );
  }
}
