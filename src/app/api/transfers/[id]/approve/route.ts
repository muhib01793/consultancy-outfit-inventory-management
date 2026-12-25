import { NextResponse } from "next/server";

import {
  authorizeRequest,
  canAccessWarehouse,
} from "@/lib/auth/authorization";
import {
  decideTransfer,
  getTransfer,
  TransferConflictError,
  TransferNotFoundError,
} from "@/modules/transfers/service";
import { transferIdSchema } from "@/modules/transfers/schemas";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(_request: Request, context: RouteContext) {
  const access = await authorizeRequest("transfers.approve");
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
    if (access.user?.roleCodes.includes("SUPER_ADMIN") !== true) {
      const sourceAllowed = await canAccessWarehouse(access.user!, transfer.sourceWarehouse.id);
      const destinationAllowed = await canAccessWarehouse(access.user!, transfer.destinationWarehouse.id);
      if (!sourceAllowed && !destinationAllowed) {
        return NextResponse.json({ success: false, message: "Transfer not found." }, { status: 404 });
      }
    }
    const data = await decideTransfer(id, access.user!.id, "approve");
    return NextResponse.json({ success: true, message: "Transfer approved.", data });
  } catch (error) {
    if (error instanceof TransferNotFoundError) {
      return NextResponse.json({ success: false, message: error.message }, { status: 404 });
    }
    if (error instanceof TransferConflictError) {
      return NextResponse.json({ success: false, message: error.message }, { status: 409 });
    }
    console.error("POST /api/transfers/[id]/approve failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return NextResponse.json({ success: false, message: "Unable to approve transfer." }, { status: 500 });
  }
}
