import { describe, expect, it } from "vitest";
import {
  supplierInputSchema,
  supplierListQuerySchema,
  supplierUpdateSchema,
} from "./schemas";

describe("supplier schemas", () => {
  it("validates supplier creation and optional email", () => {
    const parsed = supplierInputSchema.parse({
      name: "  Apex Textiles  ",
      email: "orders@apextextiles.example",
      phone: " +1-555-0100 ",
    });
    expect(parsed.name).toBe("Apex Textiles");
    expect(parsed.email).toBe("orders@apextextiles.example");
    expect(parsed.phone).toBe("+1-555-0100");
    expect(() =>
      supplierInputSchema.parse({ name: "Apex", email: "not-an-email" }),
    ).toThrow();
  });

  it("requires at least one field when updating a supplier", () => {
    expect(() => supplierUpdateSchema.parse({})).toThrow();
    expect(supplierUpdateSchema.parse({ isActive: true })).toEqual({
      isActive: true,
    });
  });

  it("validates supplier list query parameters", () => {
    expect(
      supplierListQuerySchema.parse({
        search: "  apex ",
        isActive: "false",
        page: null,
        limit: null,
      }),
    ).toEqual({
      search: "apex",
      isActive: "false",
      page: 1,
      limit: 20,
    });
  });
});
