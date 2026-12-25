
import { z } from "zod";

const positiveIntegerQuery = (fallback: number, maximum: number) =>
  z.preprocess(
    (value) => value === null ? undefined : value,
    z.coerce.number().int().min(1).max(maximum)
      .refine(Number.isSafeInteger, "Must be a safe integer.")
      .default(fallback),
  );

export const productListQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  page: positiveIntegerQuery(1, 100000),
  limit: positiveIntegerQuery(20, 100),
  categoryId: z.string().uuid().optional(),
  isActive: z.enum(["true", "false"]).transform((value) => value === "true").optional(),
});

export const createProductSchema = z.object({
  sku: z
    .string()
    .trim()
    .min(2, "SKU must be at least 2 characters.")
    .max(64, "SKU cannot exceed 64 characters.")
    .transform((value) => value.toUpperCase()),

  name: z
    .string()
    .trim()
    .min(2, "Product name must be at least 2 characters.")
    .max(200, "Product name cannot exceed 200 characters."),

  categoryId: z.string().uuid("Invalid category ID.").nullable().optional(),

  brand: z
    .string()
    .trim()
    .max(120, "Brand cannot exceed 120 characters.")
    .nullable()
    .optional(),

  description: z
    .string()
    .trim()
    .max(1000, "Description cannot exceed 1000 characters.")
    .nullable()
    .optional(),

  unit: z
    .string()
    .trim()
    .min(1, "Unit is required.")
    .max(24, "Unit cannot exceed 24 characters.")
    .optional(),

  isActive: z.boolean().optional(),
});

export const updateProductSchema = z
  .object({
    sku: z
      .string()
      .trim()
      .min(2, "SKU must be at least 2 characters.")
      .max(64, "SKU cannot exceed 64 characters.")
      .transform((value) => value.toUpperCase())
      .optional(),

    name: z
      .string()
      .trim()
      .min(2, "Product name must be at least 2 characters.")
      .max(200, "Product name cannot exceed 200 characters.")
      .optional(),

    categoryId: z.string().uuid("Invalid category ID.").nullable().optional(),

    brand: z
      .string()
      .trim()
      .max(120, "Brand cannot exceed 120 characters.")
      .nullable()
      .optional(),

    description: z
      .string()
      .trim()
      .max(1000, "Description cannot exceed 1000 characters.")
      .nullable()
      .optional(),

    unit: z
      .string()
      .trim()
      .min(1, "Unit is required.")
      .max(24, "Unit cannot exceed 24 characters.")
      .optional(),

    isActive: z.boolean().optional(),
  })
  .refine(
    (data) => Object.values(data).some((value) => value !== undefined),
    {
      message: "At least one field must be provided for update.",
    },
  );

export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
