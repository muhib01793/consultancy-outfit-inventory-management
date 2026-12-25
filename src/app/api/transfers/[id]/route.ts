import { NextResponse } from "next/server";

import {
  authorizeRequest,
  canAccessWarehouse,
} from "@/lib/auth/authorization";
import {
  getTransfer,
  TransferNotFoundError,
} from "@/modules/transfers/service";
import { transferIdSchema } from "@/modules/transfers/schemas";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const access = await authorizeRequest("transfers.read");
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
      const [sourceAllowed, destinationAllowed] = await Promise.all([
        canAccessWarehouse(access.user!, transfer.sourceWarehouse.id),
        canAccessWarehouse(access.user!, transfer.destinationWarehouse.id),
      ]);
      if (!sourceAllowed && !destinationAllowed) {
        return NextResponse.json(
          { success: false, message: "Transfer not found." },
          { status: 404 },
        );
      }
    }
    return NextResponse.json({ success: true, data: transfer });
  } catch (error) {
    if (error instanceof TransferNotFoundError) {
      return NextResponse.json(
        { success: false, message: error.message },
        { status: 404 },
      );
    }
    console.error("GET /api/transfers/[id] failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return NextResponse.json(
      { success: false, message: "Unable to retrieve transfer." },
      { status: 500 },
    );
  }
}
