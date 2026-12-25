import { NextRequest, NextResponse } from "next/server";

import { authorizeRequest } from "@/lib/auth/authorization";
import {
  getInventoryReport,
  iterateInventoryReportRows,
} from "@/modules/reports/service";
import { inventoryReportQuerySchema } from "@/modules/reports/schemas";
import { createCsvStream } from "@/modules/reports/csv";

export async function GET(request: NextRequest) {
  const access = await authorizeRequest("reports.read");
  if (access.response) return access.response;
  try {
    const params = request.nextUrl.searchParams;
    const validation = inventoryReportQuerySchema.safeParse({
      branchId: params.get("branchId") ?? undefined,
      warehouseId: params.get("warehouseId") ?? undefined,
      from: params.get("from") ?? undefined,
      to: params.get("to") ?? undefined,
      page: params.get("page"),
      limit: params.get("limit"),
      format: params.get("format") ?? "json",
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
      const headings = [
        "SKU",
        "Product",
        "Unit",
        "Quantity",
        "Reorder level",
        "Warehouse",
        "Branch",
        "Status",
      ];
      return new NextResponse(
        createCsvStream(
          headings,
          iterateInventoryReportRows(validation.data, scope),
          (item) => [
            item.sku,
            item.productName,
            item.unit,
            item.quantity,
            item.reorderLevel,
            item.warehouseName,
            item.branchName,
            item.status,
          ],
        ),
        {
          headers: {
            "Content-Type": "text/csv; charset=utf-8",
            "Content-Disposition": 'attachment; filename="inventory-report.csv"',
            "Cache-Control": "no-store",
          },
        },
      );
    }
    const report = await getInventoryReport(validation.data, scope);
    return NextResponse.json({ success: true, data: report });
  } catch (error) {
    console.error("GET /api/reports/inventory failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return NextResponse.json(
      { success: false, message: "Unable to generate inventory report." },
      { status: 500 },
    );
  }
}
