import { NextRequest, NextResponse } from "next/server";

import { authorizeRequest } from "@/lib/auth/authorization";
import { listNotifications, markAllNotificationsRead } from "@/modules/notifications/service";
import { notificationListQuerySchema } from "@/modules/notifications/schemas";

export async function GET(request: NextRequest) {
  const access = await authorizeRequest("notifications.read");
  if (access.response) return access.response;
  try {
    const params = request.nextUrl.searchParams;
    const validation = notificationListQuerySchema.safeParse({
      unreadOnly: params.get("unreadOnly") ?? undefined,
      page: params.get("page"),
      limit: params.get("limit"),
    });
    if (!validation.success) {
      return NextResponse.json(
        { success: false, message: "Invalid query parameters.", errors: validation.error.issues },
        { status: 400 },
      );
    }
    return NextResponse.json({
      success: true,
      ...(await listNotifications(access.user!.id, validation.data)),
    });
  } catch (error) {
    console.error("GET /api/notifications failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return NextResponse.json(
      { success: false, message: "Unable to retrieve notifications." },
      { status: 500 },
    );
  }
}

export async function POST() {
  const access = await authorizeRequest("notifications.read");
  if (access.response) return access.response;
  try {
    const result = await markAllNotificationsRead(access.user!.id);
    return NextResponse.json({
      success: true,
      message: "All notifications marked as read.",
      data: result,
    });
  } catch (error) {
    console.error("POST /api/notifications failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return NextResponse.json(
      { success: false, message: "Unable to update notifications." },
      { status: 500 },
    );
  }
}
