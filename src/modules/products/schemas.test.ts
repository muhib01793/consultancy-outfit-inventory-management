import { describe, expect, it } from "vitest";
import { productListQuerySchema } from "./schemas";

describe("product list query", () => {
  it("uses safe defaults and rejects malformed filters", () => {
    expect(productListQuerySchema.parse({
      page: null,
      limit: null,
    })).toMatchObject({ page: 1, limit: 20 });
    expect(productListQuerySchema.safeParse({ page: "0" }).success).toBe(false);
    expect(productListQuerySchema.safeParse({ categoryId: "not-a-uuid" }).success).toBe(false);
    expect(productListQuerySchema.safeParse({ isActive: "yes" }).success).toBe(false);
  });
});
