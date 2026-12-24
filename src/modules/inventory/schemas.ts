import { z } from "zod";
import { StockMovementType } from "@/generated/prisma/enums";

const uuid = z.string().uuid();
const positiveIntegerQuery = (fallback: number, maximum: number) =>
  z.preprocess(
    (value) => (value === null ? undefined : value),
    z.coerce
      .number()
      .int()
      .min(1)
      .max(maximum)
      .refine(Number.isSafeInteger, "Must be a safe integer.")
      .default(fallback),
  );

export const listInventoryQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  page: positiveIntegerQuery(1, 100000),
  limit: positiveIntegerQuery(20, 100),
  productId: uuid.optional(),
  warehouseId: uuid.optional(),
  branchId: uuid.optional(),
  categoryId: uuid.optional(),
  status: z.enum(["low", "out"]).optional(),
});

export const listMovementQuerySchema = z
  .object({
    page: positiveIntegerQuery(1, 100000),
    limit: positiveIntegerQuery(20, 100),
    productId: uuid.optional(),
    warehouseId: uuid.optional(),
    branchId: uuid.optional(),
    type: z.enum(StockMovementType).optional(),
    from: z.iso.datetime({ offset: true }).optional(),
    to: z.iso.datetime({ offset: true }).optional(),
  })
  .refine(
    (query) =>
      !query.from || !query.to || new Date(query.from) <= new Date(query.to),
    { message: "The from date must be before the to date.", path: ["from"] },
  );

export const createStockMovementSchema = z
  .object({
    productId: uuid,
    warehouseId: uuid,
    type: z.enum(["OPENING", "RECEIPT", "ISSUE", "ADJUSTMENT", "RETURN", "DAMAGE"]),
    quantity: z
      .string()
      .trim()
      .regex(/^(?:0|[1-9]\d{0,10})(?:\.\d{1,3})?$/, "Enter a positive quantity with at most 3 decimal places.")
      .refine((value) => Number(value) > 0, "Quantity must be greater than zero."),
    direction: z.enum(["increase", "decrease"]).optional(),
    reason: z.string().trim().min(3).max(500),
    reference: z.string().trim().max(128).optional(),
  })
  .refine(
    (value) => (value.type === "ADJUSTMENT") === (value.direction !== undefined),
    {
      message: "Direction is required only for an adjustment.",
      path: ["direction"],
    },
  );

export const inventoryDetailParamsSchema = z.object({
  warehouseId: uuid,
  productId: uuid,
});

export const updateReorderLevelSchema = z.object({
  reorderLevel: z
    .string()
    .trim()
    .regex(/^(?:0|[1-9]\d{0,10})(?:\.\d{1,3})?$/, "Enter a nonnegative quantity with at most 3 decimal places."),
});

export type ListInventoryQuery = z.infer<typeof listInventoryQuerySchema>;
export type ListMovementQuery = z.infer<typeof listMovementQuerySchema>;
export type CreateStockMovementInput = z.infer<typeof createStockMovementSchema>;
