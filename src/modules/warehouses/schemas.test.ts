import { describe, expect, it } from "vitest";
import { warehouseListQuerySchema } from "./schemas";

describe("warehouse list query", () => {
  it("validates branch identifiers, pagination, and status filters", () => {
    expect(warehouseListQuerySchema.safeParse({
      page: "1",
      limit: "50",
      branchId: "11111111-1111-4111-8111-111111111111",
      isActive: "false",
    }).success).toBe(true);
    expect(warehouseListQuerySchema.safeParse({ branchId: "bad-id" }).success).toBe(false);
    expect(warehouseListQuerySchema.safeParse({ limit: "101" }).success).toBe(false);
  });
});
