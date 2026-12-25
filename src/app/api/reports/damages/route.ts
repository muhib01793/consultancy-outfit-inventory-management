import { NextRequest, NextResponse } from "next/server";

import { authorizeRequest } from "@/lib/auth/authorization";
import {
  getDamageReport,
  iterateDamageReportRows,
} from "@/modules/reports/service";
import { createCsvStream } from "@/modules/reports/csv";
import { damageReportQuerySchema } from "@/modules/reports/schemas";

export async function GET(request: NextRequest) {
  const access = await authorizeRequest("reports.read");
  if (access.response) return access.response;

  try {
    const params = request.nextUrl.searchParams;
    const validation = damageReportQuerySchema.safeParse({
      branchId: params.get("branchId") ?? undefined,
      warehouseId: params.get("warehouseId") ?? undefined,
      productId: params.get("productId") ?? undefined,
      productSearch: params.get("productSearch") ?? undefined,
      warehouseSearch: params.get("warehouseSearch") ?? undefined,
      branchSearch: params.get("branchSearch") ?? undefined,
      from: params.get("from") ?? undefined,
      to: params.get("to") ?? undefined,
      page: params.get("page"),
      limit: params.get("limit"),
      format: params.get("format") ?? undefined,
    });
    if (!validation.success) {
      return NextResponse.json(
        { success: false, message: "Invalid report parameters.", errors: validation.error.issues },
        { status: 400 },
      );
    }

    const scope = access.user?.roleCodes.includes("SUPER_ADMIN")
      ? undefined
      : { branchIds: access.user?.branchIds ?? [], warehouseIds: access.user?.warehouseIds ?? [] };
    if (validation.data.format === "csv") {
      return new NextResponse(
        createCsvStream(
          [
            "Created at",
            "SKU",
            "Product",
            "Damaged quantity",
            "Unit",
            "Warehouse",
            "Branch",
            "Reason",
            "Reference",
            "Recorded by",
          ],
          iterateDamageReportRows(validation.data, scope),
          (movement) => [
            movement.createdAt.toISOString(),
            movement.sku,
            movement.productName,
            movement.damagedQuantity,
            movement.unit,
            movement.warehouseName,
            movement.branchName,
            movement.reason,
            movement.reference,
            movement.actor?.name,
          ],
        ),
        {
          headers: {
            "Content-Type": "text/csv; charset=utf-8",
            "Content-Disposition": 'attachment; filename="damage-report.csv"',
            "Cache-Control": "no-store",
          },
        },
      );
    }

    return NextResponse.json({
      success: true,
      data: await getDamageReport(validation.data, scope),
    });
  } catch (error) {
    console.error("GET /api/reports/damages failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return NextResponse.json(
      { success: false, message: "Unable to generate damage report." },
      { status: 500 },
    );
  }
}
