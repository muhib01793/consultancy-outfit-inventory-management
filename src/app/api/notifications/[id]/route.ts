import { NextResponse } from "next/server";
import { z } from "zod";

import { authorizeRequest } from "@/lib/auth/authorization";
import {
  markNotificationRead,
  NotificationNotFoundError,
} from "@/modules/notifications/service";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(_request: Request, context: RouteContext) {
  const access = await authorizeRequest("notifications.read");
  if (access.response) return access.response;
  try {
    const { id } = await context.params;
    if (!z.uuid().safeParse(id).success) {
      return NextResponse.json(
        { success: false, message: "Invalid notification ID." },
        { status: 400 },
      );
    }
    await markNotificationRead(access.user!.id, id);
    return NextResponse.json({
      success: true,
      message: "Notification marked as read.",
    });
  } catch (error) {
    if (error instanceof NotificationNotFoundError) {
      return NextResponse.json(
        { success: false, message: error.message },
        { status: 404 },
      );
    }
    console.error("PATCH /api/notifications/[id] failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return NextResponse.json(
      { success: false, message: "Unable to update notification." },
      { status: 500 },
    );
  }
}
