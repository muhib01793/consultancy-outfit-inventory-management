import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";

import { getAuthenticatedUser } from "@/lib/auth/authorization";
import {
  AdminConflictError,
  createRole,
  listRoles,
} from "@/modules/auth/admin-service";
import { createRoleSchema } from "@/modules/auth/admin-schemas";

async function isSuperAdmin() {
  const user = await getAuthenticatedUser();
  if (!user) return { response: NextResponse.json({ success: false, message: "Authentication required." }, { status: 401 }) };
  if (!user.roleCodes.includes("SUPER_ADMIN")) {
    return { response: NextResponse.json({ success: false, message: "Super administrator access is required." }, { status: 403 }) };
  }
  return { response: null };
}

export async function GET() {
  const access = await isSuperAdmin();
  if (access.response) return access.response;
  try {
    return NextResponse.json({ success: true, data: await listRoles() });
  } catch (error) {
    console.error("GET /api/roles failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return NextResponse.json({ success: false, message: "Unable to retrieve roles." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const access = await isSuperAdmin();
  if (access.response) return access.response;

  try {
    const body: unknown = await request.json();
    const input = createRoleSchema.parse(body);
    const role = await createRole(input);
    return NextResponse.json(
      { success: true, message: "Role created successfully.", data: role },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { success: false, message: "Validation failed.", errors: error.issues },
        { status: 400 },
      );
    }
    if (error instanceof AdminConflictError) {
      return NextResponse.json({ success: false, message: error.message }, { status: 409 });
    }
    if (error instanceof SyntaxError) {
      return NextResponse.json({ success: false, message: "Invalid JSON request body." }, { status: 400 });
    }
    console.error("POST /api/roles failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return NextResponse.json({ success: false, message: "Unable to create role." }, { status: 500 });
  }
}
