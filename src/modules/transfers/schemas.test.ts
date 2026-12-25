import { describe, expect, it } from "vitest";
import {
  createTransferSchema,
  receiveTransferSchema,
  transferIdSchema,
} from "./schemas";

const sourceWarehouseId = "11111111-1111-4111-8111-111111111111";
const destinationWarehouseId = "22222222-2222-4222-8222-222222222222";
const productId = "33333333-3333-4333-8333-333333333333";

describe("transfer schemas", () => {
  it("validates transfer endpoints and unique items", () => {
    const transfer = {
      sourceWarehouseId,
      destinationWarehouseId,
      reason: "Rebalance stock",
      items: [{ productId, quantity: "2" }],
    };
    expect(createTransferSchema.safeParse(transfer).success).toBe(true);
    expect(createTransferSchema.safeParse({
      ...transfer,
      items: [...transfer.items, ...transfer.items],
    }).success).toBe(false);
    expect(createTransferSchema.safeParse({ ...transfer, destinationWarehouseId: "bad-id" }).success).toBe(false);
  });

  it("rejects a zero-quantity receipt", () => {
    expect(receiveTransferSchema.safeParse({
      items: [{ productId, quantity: "0" }],
    }).success).toBe(false);
  });

  it("validates transfer path IDs", () => {
    expect(transferIdSchema.safeParse(sourceWarehouseId).success).toBe(true);
    expect(transferIdSchema.safeParse("not-a-uuid").success).toBe(false);
  });
});
