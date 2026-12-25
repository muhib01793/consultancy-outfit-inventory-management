import { NextResponse } from "next/server";

import {
  authorizeRequest,
  canAccessWarehouse,
} from "@/lib/auth/authorization";
import {
  dispatchTransfer,
  getTransfer,
  TransferConflictError,
  TransferNotFoundError,
} from "@/modules/transfers/service";
import { transferIdSchema } from "@/modules/transfers/schemas";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(_request: Request, context: RouteContext) {
  const access = await authorizeRequest("transfers.dispatch");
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
      !(await canAccessWarehouse(access.user!, transfer.sourceWarehouse.id))
    ) {
      return NextResponse.json({ success: false, message: "Transfer not found." }, { status: 404 });
    }
    const result = await dispatchTransfer(id, access.user!.id);
    return NextResponse.json({
      success: true,
      message: result.replayed ? "Transfer is already dispatched." : "Transfer dispatched.",
      replayed: result.replayed,
      data: result.transfer,
    });
  } catch (error) {
    if (error instanceof TransferNotFoundError) {
      return NextResponse.json({ success: false, message: error.message }, { status: 404 });
    }
    if (error instanceof TransferConflictError) {
      return NextResponse.json({ success: false, message: error.message }, { status: 409 });
    }
    console.error("POST /api/transfers/[id]/dispatch failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return NextResponse.json({ success: false, message: "Unable to dispatch transfer." }, { status: 500 });
  }
}
