
import { z } from "zod";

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
