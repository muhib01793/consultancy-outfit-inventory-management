
import { z } from "zod";

const positiveIntegerQuery = (fallback: number, maximum: number) =>
  z.preprocess(
    (value) => value === null ? undefined : value,
    z.coerce.number().int().min(1).max(maximum)
      .refine(Number.isSafeInteger, "Must be a safe integer.")
      .default(fallback),
  );

export const warehouseListQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  page: positiveIntegerQuery(1, 100000),
  limit: positiveIntegerQuery(20, 100),
  branchId: z.string().uuid().optional(),
  isActive: z.enum(["true", "false"]).transform((value) => value === "true").optional(),
});

export const createWarehouseSchema = z.object({
  branchId: z.string().uuid("Invalid branch ID."),

  name: z
    .string()
    .trim()
    .min(2, "Warehouse name must be at least 2 characters.")
    .max(120, "Warehouse name cannot exceed 120 characters."),

  isActive: z.boolean().optional(),
});

export const updateWarehouseSchema = z
  .object({
    branchId: z.string().uuid("Invalid branch ID.").optional(),

    name: z
      .string()
      .trim()
      .min(2, "Warehouse name must be at least 2 characters.")
      .max(120, "Warehouse name cannot exceed 120 characters.")
      .optional(),

    isActive: z.boolean().optional(),
  })
  .refine(
    (data) => Object.values(data).some((value) => value !== undefined),
    {
      message: "At least one field must be provided for update.",
    },
  );

export type CreateWarehouseInput = z.infer<
  typeof createWarehouseSchema
>;

export type UpdateWarehouseInput = z.infer<
  typeof updateWarehouseSchema
>;
