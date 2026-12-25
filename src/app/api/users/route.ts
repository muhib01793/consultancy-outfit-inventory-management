import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";

import { getAuthenticatedUser } from "@/lib/auth/authorization";
import {
  AdminConflictError,
  AdminReferenceError,
  createUser,
  listUsers,
} from "@/modules/auth/admin-service";
import { createUserSchema, userListQuerySchema } from "@/modules/auth/admin-schemas";

async function requireSuperAdmin() {
  const user = await getAuthenticatedUser();
  if (!user) {
    return {
      user: null,
      response: NextResponse.json(
        { success: false, message: "Authentication required." },
        { status: 401 },
      ),
    };
  }
  if (!user.roleCodes.includes("SUPER_ADMIN")) {
    return {
      user,
      response: NextResponse.json(
        { success: false, message: "Super administrator access is required." },
        { status: 403 },
      ),
    };
  }
  return { user, response: null };
}

export async function GET(request: NextRequest) {
  const access = await requireSuperAdmin();
  if (access.response) return access.response;

  try {
    const params = request.nextUrl.searchParams;
    const validation = userListQuerySchema.safeParse({
      search: params.get("search") ?? undefined,
      status: params.get("status") ?? undefined,
      page: params.get("page"),
      limit: params.get("limit"),
    });
    if (!validation.success) {
      return NextResponse.json(
        { success: false, message: "Invalid query parameters.", errors: validation.error.issues },
        { status: 400 },
      );
    }
    return NextResponse.json({ success: true, ...(await listUsers(validation.data)) });
  } catch (error) {
    console.error("GET /api/users failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return NextResponse.json(
      { success: false, message: "Unable to retrieve users." },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  const access = await requireSuperAdmin();
  if (access.response) return access.response;

  try {
    const body: unknown = await request.json();
    const input = createUserSchema.parse(body);
    const user = await createUser(input, access.user!.id);
    return NextResponse.json(
      { success: true, message: "User created successfully.", data: user },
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
    console.error("POST /api/users failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return NextResponse.json(
      { success: false, message: "Unable to create user." },
      { status: 500 },
    );
  }
}
