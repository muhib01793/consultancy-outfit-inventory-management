import { z } from "zod";
import { uuidSchema } from "../../lib/validation/uuid";

export const transferIdSchema = uuidSchema;

const quantity = z
  .string()
  .trim()
  .regex(/^(?:0|[1-9]\d{0,10})(?:\.\d{1,3})?$/)
  .refine((value) => Number(value) > 0, "Quantity must be greater than zero.");

export const transferListQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  status: z.enum([
    "REQUESTED",
    "APPROVED",
    "REJECTED",
    "IN_TRANSIT",
    "PARTIALLY_RECEIVED",
    "RECEIVED",
    "CANCELLED",
  ]).optional(),
  page: z.preprocess((value) => value === null ? 1 : Number(value), z.number().int().min(1).max(100000)),
  limit: z.preprocess((value) => value === null ? 20 : Number(value), z.number().int().min(1).max(100)),
});

export const createTransferSchema = z.object({
  sourceWarehouseId: z.string().uuid(),
  destinationWarehouseId: z.string().uuid(),
  reason: z.string().trim().min(3).max(500),
  items: z.array(z.object({
    productId: z.string().uuid(),
    quantity,
  })).min(1).max(100).refine(
    (items) => new Set(items.map((item) => item.productId)).size === items.length,
    "A product can only be listed once per transfer.",
  ),
});

export const rejectTransferSchema = z.object({
  reason: z.string().trim().min(3).max(500),
});

export const receiveTransferSchema = z.object({
  items: z.array(z.object({
    productId: z.string().uuid(),
    quantity,
  })).min(1).max(100).refine(
    (items) => new Set(items.map((item) => item.productId)).size === items.length,
    "A product can only be received once per request.",
  ),
});

export type CreateTransferInput = z.infer<typeof createTransferSchema>;
export type TransferListQuery = z.infer<typeof transferListQuerySchema>;
export type ReceiveTransferInput = z.infer<typeof receiveTransferSchema>;
