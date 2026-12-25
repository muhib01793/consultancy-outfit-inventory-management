import { describe, expect, it } from "vitest";
import {
  damageReportQuerySchema,
  purchaseReportQuerySchema,
} from "./schemas";

const uuid = "11111111-1111-4111-8111-111111111111";

describe("purchase report query", () => {
  it("accepts supported filters with pagination defaults", () => {
    expect(purchaseReportQuerySchema.parse({
      branchId: uuid,
      supplierId: uuid,
      supplierSearch: "acme",
      status: "RECEIVED",
      page: null,
      limit: null,
    })).toMatchObject({ page: 1, limit: 50, status: "RECEIVED" });
  });

  it("rejects malformed IDs, status, date range, and limits", () => {
    expect(purchaseReportQuerySchema.safeParse({ supplierId: "bad-id" }).success).toBe(false);
    expect(purchaseReportQuerySchema.safeParse({ status: "UNKNOWN" }).success).toBe(false);
    expect(purchaseReportQuerySchema.safeParse({
      from: "2026-03-02T00:00:00Z",
      to: "2026-03-01T00:00:00Z",
    }).success).toBe(false);
    expect(purchaseReportQuerySchema.safeParse({ limit: "101" }).success).toBe(false);
    expect(purchaseReportQuerySchema.safeParse({ supplierSearch: "x".repeat(101) }).success).toBe(false);
  });
});

describe("damage report query", () => {
  it("validates product and location filters", () => {
    expect(damageReportQuerySchema.safeParse({
      productId: uuid,
      productSearch: "shirt",
      warehouseId: uuid,
      format: "csv",
      page: "2",
      limit: "100",
    }).success).toBe(true);
    expect(damageReportQuerySchema.safeParse({ productId: "bad-id" }).success).toBe(false);
    expect(damageReportQuerySchema.safeParse({ format: "xml" }).success).toBe(false);
  });
});
