import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";

import {
  authorizeRequest,
  canAccessWarehouse,
} from "@/lib/auth/authorization";
import {
  createTransfer,
  listTransfers,
  TransferReferenceError,
} from "@/modules/transfers/service";
import {
  createTransferSchema,
  transferListQuerySchema,
} from "@/modules/transfers/schemas";

export async function GET(request: NextRequest) {
  const access = await authorizeRequest("transfers.read");
  if (access.response) return access.response;

  try {
    const params = request.nextUrl.searchParams;
    const validation = transferListQuerySchema.safeParse({
      search: params.get("search") ?? undefined,
      status: params.get("status") ?? undefined,
      page: params.get("page"),
      limit: params.get("limit"),
    });
    if (!validation.success) {
      return NextResponse.json(
        { success: false, message: "Invalid query parameters.", errors: validation.error.issues },
        { status: 400 },
      );
    }
    const scope = access.user?.roleCodes.includes("SUPER_ADMIN")
      ? undefined
      : {
          warehouseIds: access.user?.warehouseIds ?? [],
          branchIds: access.user?.branchIds ?? [],
        };
    return NextResponse.json({
      success: true,
      ...(await listTransfers(validation.data, scope)),
    });
  } catch (error) {
    console.error("GET /api/transfers failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return NextResponse.json(
      { success: false, message: "Unable to retrieve transfers." },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  const access = await authorizeRequest("transfers.write");
  if (access.response) return access.response;

  try {
    const body: unknown = await request.json();
    const validation = createTransferSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { success: false, message: "Validation failed.", errors: validation.error.issues },
        { status: 400 },
      );
    }
    if (access.user?.roleCodes.includes("SUPER_ADMIN") !== true) {
      const sourceAllowed = await canAccessWarehouse(
        access.user!,
        validation.data.sourceWarehouseId,
      );
      const destinationAllowed = await canAccessWarehouse(
        access.user!,
        validation.data.destinationWarehouseId,
      );
      if (!sourceAllowed || !destinationAllowed) {
        return NextResponse.json(
          { success: false, message: "A selected warehouse is unavailable." },
          { status: 404 },
        );
      }
    }
    const transfer = await createTransfer(validation.data, access.user!.id);
    return NextResponse.json(
      { success: true, message: "Transfer request created.", data: transfer },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { success: false, message: "Validation failed.", errors: error.issues },
        { status: 400 },
      );
    }
    if (error instanceof TransferReferenceError) {
      return NextResponse.json(
        { success: false, message: error.message },
        { status: 400 },
      );
    }
    if (error instanceof SyntaxError) {
      return NextResponse.json(
        { success: false, message: "Invalid JSON request body." },
        { status: 400 },
      );
    }
    console.error("POST /api/transfers failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return NextResponse.json(
      { success: false, message: "Unable to create transfer request." },
      { status: 500 },
    );
  }
}
