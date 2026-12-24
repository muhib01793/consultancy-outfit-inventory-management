import { z } from "zod";

const uuid = z.string().uuid();
const quantity = z
  .string()
  .trim()
  .regex(/^(?:0|[1-9]\d{0,10})(?:\.\d{1,3})?$/)
  .refine((value) => Number(value) > 0, "Quantity must be greater than zero.");
const unitCost = z
  .string()
  .trim()
  .regex(/^(?:0|[1-9]\d{0,11})(?:\.\d{1,2})?$/);
const orderItems = z
  .array(z.object({ productId: uuid, quantity, unitCost }))
  .min(1)
  .max(100)
  .refine(
    (items) => new Set(items.map((item) => item.productId)).size === items.length,
    "A product can only be listed once per purchase order.",
  );

const page = (fallback: number, maximum: number) =>
  z.preprocess(
    (value) => value === null ? fallback : Number(value),
    z.number().int().min(1).max(maximum),
  );

export const purchaseOrderListQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  status: z.enum(["DRAFT", "ORDERED", "PARTIALLY_RECEIVED", "RECEIVED", "CANCELLED"]).optional(),
  supplierId: uuid.optional(),
  warehouseId: uuid.optional(),
  page: page(1, 100000),
  limit: page(20, 100),
});

export const createPurchaseOrderSchema = z.object({
  supplierId: uuid,
  warehouseId: uuid,
  notes: z.string().trim().max(500).nullable().optional(),
  expectedAt: z.iso.datetime({ offset: true }).nullable().optional(),
  items: orderItems,
});

export const receivePurchaseOrderSchema = z.object({
  items: z
    .array(z.object({ productId: uuid, quantity }))
    .min(1)
    .max(100)
    .refine(
      (items) => new Set(items.map((item) => item.productId)).size === items.length,
      "A product can only be received once per request.",
    ),
});

export type PurchaseOrderListQuery = z.infer<typeof purchaseOrderListQuerySchema>;
export type CreatePurchaseOrderInput = z.infer<typeof createPurchaseOrderSchema>;
export type ReceivePurchaseOrderInput = z.infer<typeof receivePurchaseOrderSchema>;
