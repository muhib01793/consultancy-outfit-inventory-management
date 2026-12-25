import { describe, expect, it } from "vitest";
import {
  createCategorySchema,
  listCategoriesQuerySchema,
  updateCategorySchema,
} from "./schemas";

describe("category schemas", () => {
  it("validates category creation and trims fields", () => {
    const parsed = createCategorySchema.parse({
      name: "  Outerwear  ",
      description: "  Coats and jackets  ",
    });
    expect(parsed.name).toBe("Outerwear");
    expect(parsed.description).toBe("Coats and jackets");
    expect(() => createCategorySchema.parse({ name: "A" })).toThrow();
  });

  it("requires at least one field when updating a category", () => {
    expect(() => updateCategorySchema.parse({})).toThrow();
    expect(updateCategorySchema.parse({ isActive: false })).toEqual({
      isActive: false,
    });
  });

  it("parses category list query parameters safely", () => {
    expect(
      listCategoriesQuerySchema.parse({
        search: "  suits ",
        isActive: "true",
        page: null,
        limit: "25",
      }),
    ).toEqual({
      search: "suits",
      isActive: true,
      page: 1,
      limit: 25,
    });
    expect(() =>
      listCategoriesQuerySchema.parse({ page: "0", limit: "20" }),
    ).toThrow();
  });
});
