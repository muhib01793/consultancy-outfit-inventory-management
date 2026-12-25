import { NextRequest, NextResponse } from "next/server";

import { authorizeRequest } from "@/lib/auth/authorization";
import {
  getPurchaseReport,
  iteratePurchaseReportRows,
} from "@/modules/reports/service";
import { createCsvStream } from "@/modules/reports/csv";
import { purchaseReportQuerySchema } from "@/modules/reports/schemas";

export async function GET(request: NextRequest) {
  const access = await authorizeRequest("reports.read");
  if (access.response) return access.response;

  try {
    const params = request.nextUrl.searchParams;
    const validation = purchaseReportQuerySchema.safeParse({
      branchId: params.get("branchId") ?? undefined,
      warehouseId: params.get("warehouseId") ?? undefined,
      supplierId: params.get("supplierId") ?? undefined,
      supplierSearch: params.get("supplierSearch") ?? undefined,
      warehouseSearch: params.get("warehouseSearch") ?? undefined,
      branchSearch: params.get("branchSearch") ?? undefined,
      status: params.get("status") ?? undefined,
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
            "Reference",
            "Status",
            "Created at",
            "Supplier",
            "Warehouse",
            "Branch",
            "Ordered quantity",
            "Received quantity",
            "Ordered value",
            "Received value",
          ],
          iteratePurchaseReportRows(validation.data, scope),
          (order) => [
            order.reference,
            order.status,
            order.createdAt.toISOString(),
            order.supplier.name,
            order.warehouse.name,
            order.warehouse.branch.name,
            order.orderedQuantity,
            order.receivedQuantity,
            order.orderedValue,
            order.receivedValue,
          ],
        ),
        {
          headers: {
            "Content-Type": "text/csv; charset=utf-8",
            "Content-Disposition": 'attachment; filename="purchase-report.csv"',
            "Cache-Control": "no-store",
          },
        },
      );
    }

    return NextResponse.json({
      success: true,
      data: await getPurchaseReport(validation.data, scope),
    });
  } catch (error) {
    console.error("GET /api/reports/purchases failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return NextResponse.json(
      { success: false, message: "Unable to generate purchase report." },
      { status: 500 },
    );
  }
}
