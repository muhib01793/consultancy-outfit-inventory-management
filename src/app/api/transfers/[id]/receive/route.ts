import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";

import {
  authorizeRequest,
  canAccessWarehouse,
} from "@/lib/auth/authorization";
import {
  getTransfer,
  receiveTransfer,
  TransferConflictError,
  TransferNotFoundError,
  TransferReferenceError,
} from "@/modules/transfers/service";
import { receiveTransferSchema, transferIdSchema } from "@/modules/transfers/schemas";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: NextRequest, context: RouteContext) {
  const access = await authorizeRequest("transfers.receive");
  if (access.response) return access.response;
  try {
    const { id } = await context.params;
    if (!transferIdSchema.safeParse(id).success) {
      return NextResponse.json(
        { success: false, message: "Invalid transfer ID." },
        { status: 400 },
      );
    }
    const transfer = await getTransfer(id);
    if (
      access.user?.roleCodes.includes("SUPER_ADMIN") !== true &&
      !(await canAccessWarehouse(access.user!, transfer.destinationWarehouse.id))
    ) {
      return NextResponse.json({ success: false, message: "Transfer not found." }, { status: 404 });
    }
    const body: unknown = await request.json();
    const input = receiveTransferSchema.parse(body);
    const idempotencyKey = request.headers.get("idempotency-key")?.trim() ?? "";
    const result = await receiveTransfer(id, access.user!.id, idempotencyKey, input);
    return NextResponse.json({
      success: true,
      message: result.transfer.status === "RECEIVED" ? "Transfer fully received." : "Transfer receipt recorded.",
      replayed: result.replayed,
      data: result.transfer,
    });
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ success: false, message: "Validation failed.", errors: error.issues }, { status: 400 });
    }
    if (error instanceof SyntaxError) {
      return NextResponse.json({ success: false, message: "Invalid JSON request body." }, { status: 400 });
    }
    if (error instanceof TransferNotFoundError) {
      return NextResponse.json({ success: false, message: error.message }, { status: 404 });
    }
    if (error instanceof TransferReferenceError) {
      return NextResponse.json({ success: false, message: error.message }, { status: 400 });
    }
    if (error instanceof TransferConflictError) {
      return NextResponse.json({ success: false, message: error.message }, { status: 409 });
    }
    console.error("POST /api/transfers/[id]/receive failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return NextResponse.json({ success: false, message: "Unable to receive transfer." }, { status: 500 });
  }
}
