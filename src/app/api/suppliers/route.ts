import { NextRequest, NextResponse } from "next/server";

import { authorizeRequest } from "@/lib/auth/authorization";
import {
  createSupplier,
  listSuppliers,
} from "@/modules/suppliers/service";
import {
  supplierInputSchema,
  supplierListQuerySchema,
} from "@/modules/suppliers/schemas";

export async function GET(request: NextRequest) {
  const access = await authorizeRequest("suppliers.read");
  if (access.response) return access.response;
  try {
    const params = request.nextUrl.searchParams;
    const validation = supplierListQuerySchema.safeParse({
      search: params.get("search") ?? undefined,
      isActive: params.get("isActive") ?? undefined,
      page: params.get("page"),
      limit: params.get("limit"),
    });
    if (!validation.success) {
      return NextResponse.json(
        { success: false, message: "Invalid query parameters.", errors: validation.error.issues },
        { status: 400 },
      );
    }
    return NextResponse.json({ success: true, ...(await listSuppliers(validation.data)) });
  } catch (error) {
    console.error("GET /api/suppliers failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return NextResponse.json(
      { success: false, message: "Unable to retrieve suppliers." },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  const access = await authorizeRequest("suppliers.write");
  if (access.response) return access.response;
  try {
    const body: unknown = await request.json();
    const validation = supplierInputSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { success: false, message: "Validation failed.", errors: validation.error.issues },
        { status: 400 },
      );
    }
    const supplier = await createSupplier(validation.data, access.user!.id);
    return NextResponse.json(
      { success: true, message: "Supplier created.", data: supplier },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof SyntaxError) {
      return NextResponse.json(
        { success: false, message: "Invalid JSON request body." },
        { status: 400 },
      );
    }
    console.error("POST /api/suppliers failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return NextResponse.json(
      { success: false, message: "Unable to create supplier." },
      { status: 500 },
    );
  }
}
