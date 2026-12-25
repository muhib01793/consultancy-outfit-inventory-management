import { NextRequest, NextResponse } from "next/server";
import { z, ZodError } from "zod";

import { getAuthenticatedUser } from "@/lib/auth/authorization";
import {
  AdminConflictError,
  AdminNotFoundError,
  updateRole,
} from "@/modules/auth/admin-service";
import { updateRoleSchema } from "@/modules/auth/admin-schemas";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, context: RouteContext) {
  const actor = await getAuthenticatedUser();
  if (!actor) {
    return NextResponse.json(
      { success: false, message: "Authentication required." },
      { status: 401 },
    );
  }
  if (!actor.roleCodes.includes("SUPER_ADMIN")) {
    return NextResponse.json(
      { success: false, message: "Super administrator access is required." },
      { status: 403 },
    );
  }

  try {
    const { id } = await context.params;
    if (!z.uuid().safeParse(id).success) {
      return NextResponse.json(
        { success: false, message: "Invalid role ID." },
        { status: 400 },
      );
    }
    const body: unknown = await request.json();
    const input = updateRoleSchema.parse(body);
    const role = await updateRole(id, input, actor.id);
    return NextResponse.json({
      success: true,
      message: "Role updated successfully.",
      data: role,
    });
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { success: false, message: "Validation failed.", errors: error.issues },
        { status: 400 },
      );
    }
    if (error instanceof AdminNotFoundError) {
      return NextResponse.json(
        { success: false, message: error.message },
        { status: 404 },
      );
    }
    if (error instanceof AdminConflictError) {
      return NextResponse.json(
        { success: false, message: error.message },
        { status: 409 },
      );
    }
    if (error instanceof SyntaxError) {
      return NextResponse.json(
        { success: false, message: "Invalid JSON request body." },
        { status: 400 },
      );
    }
    console.error("PATCH /api/roles/[id] failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return NextResponse.json(
      { success: false, message: "Unable to update role." },
      { status: 500 },
    );
  }
}
