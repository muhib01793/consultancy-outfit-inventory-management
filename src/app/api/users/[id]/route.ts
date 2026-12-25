import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";

import { getAuthenticatedUser } from "@/lib/auth/authorization";
import {
  AdminConflictError,
  AdminReferenceError,
  updateUser,
} from "@/modules/auth/admin-service";
import { updateUserSchema } from "@/modules/auth/admin-schemas";
import { uuidSchema } from "@/lib/validation/uuid";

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
    if (!uuidSchema.safeParse(id).success) {
      return NextResponse.json(
        { success: false, message: "Invalid user ID." },
        { status: 400 },
      );
    }
    const body: unknown = await request.json();
    const input = updateUserSchema.parse(body);
    if (id === actor.id && input.isActive === false) {
      return NextResponse.json(
        { success: false, message: "You cannot deactivate your own account." },
        { status: 409 },
      );
    }

    const user = await updateUser(id, input, actor.id);
    if (!user) {
      return NextResponse.json(
        { success: false, message: "User not found." },
        { status: 404 },
      );
    }
    return NextResponse.json({
      success: true,
      message: "User updated successfully.",
      data: user,
    });
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { success: false, message: "Validation failed.", errors: error.issues },
        { status: 400 },
      );
    }
    if (error instanceof AdminConflictError) {
      return NextResponse.json(
        { success: false, message: error.message },
        { status: 409 },
      );
    }
    if (error instanceof AdminReferenceError) {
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
    console.error("PATCH /api/users/[id] failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return NextResponse.json(
      { success: false, message: "Unable to update user." },
      { status: 500 },
    );
  }
}
