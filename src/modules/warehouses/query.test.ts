import { describe, expect, it } from "vitest";
import { buildWarehouseWhere } from "./query";

describe("buildWarehouseWhere", () => {
  it("keeps location scope and search predicates conjunctive", () => {
    expect(buildWarehouseWhere({
      branchId: "selected-branch",
      branchIds: ["assigned-branch"],
      warehouseIds: ["assigned-warehouse"],
      isActive: false,
      search: "north",
    })).toEqual({
      AND: [
        { branchId: "selected-branch" },
        {
          OR: [
            { branchId: { in: ["assigned-branch"] } },
            { id: { in: ["assigned-warehouse"] } },
          ],
        },
        { isActive: false },
        {
          OR: [
            { name: { contains: "north", mode: "insensitive" } },
            { branch: { name: { contains: "north", mode: "insensitive" } } },
            { branch: { code: { contains: "north", mode: "insensitive" } } },
          ],
        },
      ],
    });
  });

  it("retains a deny-all scope when the user has no assigned locations", () => {
    expect(buildWarehouseWhere({ branchIds: [], warehouseIds: [] })).toEqual({
      AND: [{
        OR: [
          { branchId: { in: [] } },
          { id: { in: [] } },
        ],
      }],
    });
  });
});
