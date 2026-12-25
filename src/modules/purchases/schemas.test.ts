import { describe, expect, it } from "vitest";
import { createPurchaseOrderSchema, receivePurchaseOrderSchema } from "./schemas";

const supplierId = "11111111-1111-4111-8111-111111111111";
const warehouseId = "22222222-2222-4222-8222-222222222222";
const productId = "33333333-3333-4333-8333-333333333333";

describe("purchase order schemas", () => {
  it("accepts a valid order and rejects duplicate products", () => {
    const item = { productId, quantity: "3.125", unitCost: "12.50" };
    expect(createPurchaseOrderSchema.safeParse({
      supplierId,
      warehouseId,
      items: [item],
    }).success).toBe(true);
    expect(createPurchaseOrderSchema.safeParse({
      supplierId,
      warehouseId,
      items: [item, item],
    }).success).toBe(false);
  });

  it("rejects zero, excessive precision, and duplicate receipt items", () => {
    expect(receivePurchaseOrderSchema.safeParse({
      items: [{ productId, quantity: "0" }],
    }).success).toBe(false);
    expect(receivePurchaseOrderSchema.safeParse({
      items: [
        { productId, quantity: "1.0001" },
        { productId, quantity: "1" },
      ],
    }).success).toBe(false);
  });
});
