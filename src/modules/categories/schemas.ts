import { z } from "zod";

const positiveIntegerQuerySchema = (fallback: number, maximum: number) =>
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

export const listCategoriesQuerySchema = z.object({
  search: z
    .string()
    .trim()
    .max(100, "Search cannot exceed 100 characters.")
    .optional(),
  page: positiveIntegerQuerySchema(1, 100000),
  limit: positiveIntegerQuerySchema(20, 100),
  isActive: z
    .enum(["true", "false"])
    .transform((value) => value === "true")
    .optional(),
});

export const createCategorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Category name must be at least 2 characters.")
    .max(100, "Category name cannot exceed 100 characters."),

  description: z
    .string()
    .trim()
    .max(500, "Description cannot exceed 500 characters.")
    .nullable()
    .optional(),

  isActive: z.boolean().optional(),
});

export const updateCategorySchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Category name must be at least 2 characters.")
      .max(100, "Category name cannot exceed 100 characters.")
      .optional(),

    description: z
      .string()
      .trim()
      .max(500, "Description cannot exceed 500 characters.")
      .nullable()
      .optional(),

    isActive: z.boolean().optional(),
  })
  .refine(
    (data) => Object.values(data).some((value) => value !== undefined),
    {
      message: "At least one field must be provided for update.",
    },
  );

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;

export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;