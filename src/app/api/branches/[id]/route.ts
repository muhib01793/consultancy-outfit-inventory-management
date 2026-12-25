
import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";

import { updateBranchSchema } from "@/modules/branches/schemas";
import {
  BranchConflictError,
  BranchNotFoundError,
  getBranchById,
  updateBranch,
} from "@/modules/branches/service";
import {
  authorizeRequest,
  canAccessBranch,
} from "@/lib/auth/authorization";
import { uuidSchema } from "@/lib/validation/uuid";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(
  _request: NextRequest,
  context: RouteContext,
) {
  const access = await authorizeRequest("branches.read");
  if (access.response) return access.response;

  try {
    const { id } = await context.params;
    if (!uuidSchema.safeParse(id).success) {
      return NextResponse.json(
        { success: false, message: "Invalid branch ID." },
        { status: 400 },
      );
    }
    if (
      !access.user?.roleCodes.includes("SUPER_ADMIN") &&
      !(await canAccessBranch(access.user!, id))
    ) {
      return Response.json(
        { success: false, message: "Branch not found." },
        { status: 404 },
      );
    }
    const branch = await getBranchById(id);

    return NextResponse.json({
      success: true,
      data: branch,
    });
  } catch (error) {
    if (error instanceof BranchNotFoundError) {
      return NextResponse.json(
        { success: false, message: error.message },
        { status: 404 },
      );
    }

    return NextResponse.json(
      { success: false, message: "Failed to retrieve branch." },
      { status: 500 },
    );
  }
}

export async function PATCH(
  request: NextRequest,
  context: RouteContext,
) {
  const access = await authorizeRequest("branches.write");
  if (access.response) return access.response;

  try {
    const { id } = await context.params;
    if (!uuidSchema.safeParse(id).success) {
      return NextResponse.json(
        { success: false, message: "Invalid branch ID." },
        { status: 400 },
      );
    }
    if (
      !access.user?.roleCodes.includes("SUPER_ADMIN") &&
      !(await canAccessBranch(access.user!, id))
    ) {
      return Response.json(
        { success: false, message: "Branch not found." },
        { status: 404 },
      );
    }
    const body: unknown = await request.json();
    const input = updateBranchSchema.parse(body);

    const branch = await updateBranch(id, input, access.user!.id);

    return NextResponse.json({
      success: true,
      message: "Branch updated successfully.",
      data: branch,
    });
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        {
          success: false,
          message: "Validation failed.",
          errors: error.issues,
        },
        { status: 400 },
      );
    }

    if (error instanceof BranchNotFoundError) {
      return NextResponse.json(
        { success: false, message: error.message },
        { status: 404 },
      );
    }

    if (error instanceof BranchConflictError) {
      return NextResponse.json(
        { success: false, message: error.message },
        { status: 409 },
      );
    }

    if (error instanceof SyntaxError) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid JSON request body.",
        },
        { status: 400 },
      );
    }

    return NextResponse.json(
      { success: false, message: "Failed to update branch." },
      { status: 500 },
    );
  }
}
