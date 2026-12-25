
import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";

import { branchListQuerySchema, createBranchSchema } from "@/modules/branches/schemas";
import {
  BranchConflictError,
  createBranch,
  getBranches,
} from "@/modules/branches/service";
import { authorizeRequest } from "@/lib/auth/authorization";

export async function GET(request: NextRequest) {
  const access = await authorizeRequest("branches.read");
  if (access.response) return access.response;

  try {
    const params = request.nextUrl.searchParams;

    const validation = branchListQuerySchema.safeParse({
      search: params.get("search") ?? undefined,
      page: params.get("page"),
      limit: params.get("limit"),
      isActive: params.get("isActive") ?? undefined,
    });
    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid query parameters.",
          errors: validation.error.issues,
        },
        { status: 400 },
      );
    }

    const result = await getBranches({
      ...validation.data,
      search: validation.data.search || undefined,
      ...(access.user?.roleCodes.includes("SUPER_ADMIN")
        ? {}
        : { branchIds: access.user?.branchIds ?? [] }),
    });

    return NextResponse.json({
      success: true,
      ...result,
    });
  } catch {
    return NextResponse.json(
      {
        success: false,
        message: "Failed to retrieve branches.",
      },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  const access = await authorizeRequest("branches.write");
  if (access.response) return access.response;

  try {
    const body: unknown = await request.json();
    const input = createBranchSchema.parse(body);

    const branch = await createBranch(input, access.user!.id);

    return NextResponse.json(
      {
        success: true,
        message: "Branch created successfully.",
        data: branch,
      },
      { status: 201 },
    );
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

    if (error instanceof BranchConflictError) {
      return NextResponse.json(
        {
          success: false,
          message: error.message,
        },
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
      {
        success: false,
        message: "Failed to create branch.",
      },
      { status: 500 },
    );
  }
}
