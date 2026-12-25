import { describe, expect, it } from "vitest";
import { branchListQuerySchema } from "./schemas";

describe("branch list query", () => {
  it("validates pagination and status filters", () => {
    expect(branchListQuerySchema.parse({ page: null, limit: null })).toMatchObject({
      page: 1,
      limit: 20,
    });
    expect(branchListQuerySchema.safeParse({ page: "1.5" }).success).toBe(false);
    expect(branchListQuerySchema.safeParse({ isActive: "yes" }).success).toBe(false);
  });
});
