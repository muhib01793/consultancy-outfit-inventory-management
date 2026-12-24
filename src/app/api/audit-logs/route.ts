import { NextRequest, NextResponse } from "next/server";

import { authorizeRequest } from "@/lib/auth/authorization";
import { listAuditLogs } from "@/modules/audit/service";
import { auditLogQuerySchema } from "@/modules/audit/schemas";

export async function GET(request: NextRequest) {
  const access = await authorizeRequest("audit.read");
  if (access.response) return access.response;
  if (!access.user?.roleCodes.includes("SUPER_ADMIN")) {
    return NextResponse.json(
      { success: false, message: "Audit logs are restricted to Super Admins." },
      { status: 403 },
    );
  }
  try {
    const params = request.nextUrl.searchParams;
    const validation = auditLogQuerySchema.safeParse({
      action: params.get("action") ?? undefined,
      entityType: params.get("entityType") ?? undefined,
      entityId: params.get("entityId") ?? undefined,
      from: params.get("from") ?? undefined,
      to: params.get("to") ?? undefined,
      page: params.get("page"),
      limit: params.get("limit"),
    });
    if (!validation.success) {
      return NextResponse.json(
        { success: false, message: "Invalid query parameters.", errors: validation.error.issues },
        { status: 400 },
      );
    }
    return NextResponse.json({ success: true, ...(await listAuditLogs(validation.data)) });
  } catch (error) {
    console.error("GET /api/audit-logs failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return NextResponse.json(
      { success: false, message: "Unable to retrieve audit logs." },
      { status: 500 },
    );
  }
}
