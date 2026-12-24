import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { authorizeRequest } from "@/lib/auth/authorization";
import {
  getSupplier,
  SupplierNotFoundError,
  updateSupplier,
} from "@/modules/suppliers/service";
import { supplierUpdateSchema } from "@/modules/suppliers/schemas";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, context: RouteContext) {
  const access = await authorizeRequest("suppliers.read");
  if (access.response) return access.response;
  try {
    const { id } = await context.params;
    if (!z.uuid().safeParse(id).success) {
      return NextResponse.json(
        { success: false, message: "Invalid supplier ID." },
        { status: 400 },
      );
    }
    return NextResponse.json({ success: true, data: await getSupplier(id) });
  } catch (error) {
    if (error instanceof SupplierNotFoundError) {
      return NextResponse.json({ success: false, message: error.message }, { status: 404 });
    }
    console.error("GET /api/suppliers/[id] failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return NextResponse.json(
      { success: false, message: "Unable to retrieve supplier." },
      { status: 500 },
    );
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const access = await authorizeRequest("suppliers.write");
  if (access.response) return access.response;
  try {
    const { id } = await context.params;
    if (!z.uuid().safeParse(id).success) {
      return NextResponse.json(
        { success: false, message: "Invalid supplier ID." },
        { status: 400 },
      );
    }
    const body: unknown = await request.json();
    const validation = supplierUpdateSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { success: false, message: "Validation failed.", errors: validation.error.issues },
        { status: 400 },
      );
    }
    return NextResponse.json({
      success: true,
      message: "Supplier updated.",
      data: await updateSupplier(id, validation.data, access.user!.id),
    });
  } catch (error) {
    if (error instanceof SupplierNotFoundError) {
      return NextResponse.json({ success: false, message: error.message }, { status: 404 });
    }
    if (error instanceof SyntaxError) {
      return NextResponse.json(
        { success: false, message: "Invalid JSON request body." },
        { status: 400 },
      );
    }
    console.error("PATCH /api/suppliers/[id] failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return NextResponse.json(
      { success: false, message: "Unable to update supplier." },
      { status: 500 },
    );
  }
}
