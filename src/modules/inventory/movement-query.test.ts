import { describe, expect, it } from "vitest";
import { buildMovementWarehouseWhere } from "./movement-query";

describe("buildMovementWarehouseWhere", () => {
  it("applies access scope even when no location filter is requested", () => {
    expect(buildMovementWarehouseWhere({}, {
      branchIds: ["assigned-branch"],
      warehouseIds: ["assigned-warehouse"],
    })).toEqual({
      AND: [{
        OR: [
          { branchId: { in: ["assigned-branch"] } },
          { id: { in: ["assigned-warehouse"] } },
        ],
      }],
    });
  });

  it("combines a requested location with the access scope", () => {
    expect(buildMovementWarehouseWhere(
      { warehouseId: "requested-warehouse" },
      { branchIds: ["assigned-branch"], warehouseIds: [] },
    )).toEqual({
      AND: [
        { id: "requested-warehouse" },
        { OR: [{ branchId: { in: ["assigned-branch"] } }, { id: { in: [] } }] },
      ],
    });
  });

  it("omits a location predicate for an unrestricted request", () => {
    expect(buildMovementWarehouseWhere({})).toBeUndefined();
  });
});
