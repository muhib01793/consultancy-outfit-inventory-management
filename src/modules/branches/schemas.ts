
import { z } from "zod";

const positiveIntegerQuery = (fallback: number, maximum: number) =>
  z.preprocess(
    (value) => value === null ? undefined : value,
    z.coerce.number().int().min(1).max(maximum)
      .refine(Number.isSafeInteger, "Must be a safe integer.")
      .default(fallback),
  );

export const branchListQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  page: positiveIntegerQuery(1, 100000),
  limit: positiveIntegerQuery(20, 100),
  isActive: z.enum(["true", "false"]).transform((value) => value === "true").optional(),
});

export const createBranchSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2, "Branch code must be at least 2 characters.")
    .max(20, "Branch code cannot exceed 20 characters.")
    .transform((value) => value.toUpperCase()),

  name: z
    .string()
    .trim()
    .min(2, "Branch name must be at least 2 characters.")
    .max(120, "Branch name cannot exceed 120 characters."),

  isActive: z.boolean().optional(),
});

export const updateBranchSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(2, "Branch code must be at least 2 characters.")
      .max(20, "Branch code cannot exceed 20 characters.")
      .transform((value) => value.toUpperCase())
      .optional(),

    name: z
      .string()
      .trim()
      .min(2, "Branch name must be at least 2 characters.")
      .max(120, "Branch name cannot exceed 120 characters.")
      .optional(),

    isActive: z.boolean().optional(),
  })
  .refine(
    (data) => Object.values(data).some((value) => value !== undefined),
    {
      message: "At least one field must be provided for update.",
    },
  );

export type CreateBranchInput = z.infer<typeof createBranchSchema>;
export type UpdateBranchInput = z.infer<typeof updateBranchSchema>;
