
import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";

import { createProductSchema, productListQuerySchema } from "@/modules/products/schemas";
import {
  createProduct,
  getProducts,
  ProductConflictError,
  InvalidProductCategoryError,
} from "@/modules/products/service";
import { authorizeRequest } from "@/lib/auth/authorization";

// GET /api/products
export async function GET(request: NextRequest) {
  const access = await authorizeRequest("products.read");
  if (access.response) return access.response;

  try {
    const searchParams = request.nextUrl.searchParams;

    const validation = productListQuerySchema.safeParse({
      search: searchParams.get("search") ?? undefined,
      page: searchParams.get("page"),
      limit: searchParams.get("limit"),
      categoryId: searchParams.get("categoryId") ?? undefined,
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
    const result = await getProducts({
      ...validation.data,
      search: validation.data.search || undefined,
    });

    return NextResponse.json({
      success: true,
      ...result,
    });
  } catch (error) {
    console.error("GET /api/products failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });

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

    console.error("POST /api/products failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });

    return NextResponse.json(
      {
        success: false,
        message: "Unable to create product.",
      },
      { status: 500 },
    );
  }
}
