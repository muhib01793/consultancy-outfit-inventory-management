import { describe, expect, it } from "vitest";
import { createRoleSchema, updateRoleSchema, updateUserSchema } from "./admin-schemas";

describe("administration schemas", () => {
  it("rejects a user update that removes all roles", () => {
    const result = updateUserSchema.safeParse({ roleIds: [] });
    expect(result.success).toBe(false);
  });

  it("rejects duplicate permission codes on a new role", () => {
    const result = createRoleSchema.safeParse({
      code: "STOCK_VIEWER",
      name: "Stock Viewer",
      permissionCodes: ["inventory.read", "inventory.read"],
    });
    expect(result.success).toBe(false);
  });

  it("accepts role edits but rejects empty updates and duplicate permissions", () => {
    expect(updateRoleSchema.safeParse({ name: "Stock Observer" }).success).toBe(true);
    expect(updateRoleSchema.safeParse({}).success).toBe(false);
    expect(updateRoleSchema.safeParse({
      permissionCodes: ["inventory.read", "inventory.read"],
    }).success).toBe(false);
  });
});
