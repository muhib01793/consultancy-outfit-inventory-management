import { z } from "zod";

const page = (fallback: number, maximum: number) =>
  z.preprocess(
    (value) => value === null ? fallback : Number(value),
    z.number().int().min(1).max(maximum),
  );

export const inventoryReportQuerySchema = z
  .object({
    branchId: z.string().uuid().optional(),
    warehouseId: z.string().uuid().optional(),
    from: z.iso.datetime({ offset: true }).optional(),
    to: z.iso.datetime({ offset: true }).optional(),
    page: page(1, 100000),
    limit: page(50, 500),
    format: z.enum(["json", "csv"]).default("json"),
  })
  .refine(
    (query) => !query.from || !query.to || new Date(query.from) <= new Date(query.to),
    { message: "The from date must be before the to date.", path: ["from"] },
  );

export const purchaseReportQuerySchema = z
  .object({
    branchId: z.string().uuid().optional(),
    warehouseId: z.string().uuid().optional(),
    supplierId: z.string().uuid().optional(),
    supplierSearch: z.string().trim().max(100).optional(),
    warehouseSearch: z.string().trim().max(100).optional(),
    branchSearch: z.string().trim().max(100).optional(),
    status: z.enum(["DRAFT", "ORDERED", "PARTIALLY_RECEIVED", "RECEIVED", "CANCELLED"]).optional(),
    from: z.iso.datetime({ offset: true }).optional(),
    to: z.iso.datetime({ offset: true }).optional(),
    page: page(1, 100000),
    limit: page(50, 100),
    format: z.enum(["json", "csv"]).default("json"),
  })
  .refine(
    (query) => !query.from || !query.to || new Date(query.from) <= new Date(query.to),
    { message: "The from date must be before the to date.", path: ["from"] },
  );

export const damageReportQuerySchema = z
  .object({
    branchId: z.string().uuid().optional(),
    warehouseId: z.string().uuid().optional(),
    productId: z.string().uuid().optional(),
    productSearch: z.string().trim().max(100).optional(),
    warehouseSearch: z.string().trim().max(100).optional(),
    branchSearch: z.string().trim().max(100).optional(),
    from: z.iso.datetime({ offset: true }).optional(),
    to: z.iso.datetime({ offset: true }).optional(),
    page: page(1, 100000),
    limit: page(50, 100),
    format: z.enum(["json", "csv"]).default("json"),
  })
  .refine(
    (query) => !query.from || !query.to || new Date(query.from) <= new Date(query.to),
    { message: "The from date must be before the to date.", path: ["from"] },
  );

export type InventoryReportQuery = z.infer<typeof inventoryReportQuerySchema>;
export type PurchaseReportQuery = z.infer<typeof purchaseReportQuerySchema>;
export type DamageReportQuery = z.infer<typeof damageReportQuerySchema>;
