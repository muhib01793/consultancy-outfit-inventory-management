import { z } from "zod";

const uuidList = z
  .array(z.string().uuid())
  .max(100)
  .refine((ids) => new Set(ids).size === ids.length, "Duplicate IDs are not allowed.")
  .default([]);
const strongPassword = z
  .string()
  .min(12, "Password must contain at least 12 characters.")
  .max(128, "Password cannot exceed 128 characters.");

const queryPage = (fallback: number, maximum: number) =>
  z.preprocess(
    (value) => value === null ? fallback : Number(value),
    z.number().int().min(1).max(maximum).refine(Number.isSafeInteger),
  );

export const userListQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  status: z.enum(["active", "inactive"]).optional(),
  page: queryPage(1, 100000),
  limit: queryPage(20, 100),
});

export const createUserSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(320).transform((value) => value.toLowerCase()),
  password: strongPassword,
  roleIds: z
    .array(z.string().uuid())
    .min(1)
    .max(20)
    .refine((ids) => new Set(ids).size === ids.length, "Duplicate roles are not allowed."),
  branchIds: uuidList,
  warehouseIds: uuidList,
});

export const updateUserSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    email: z.string().trim().email().max(320).transform((value) => value.toLowerCase()).optional(),
    password: strongPassword.optional(),
    isActive: z.boolean().optional(),
    roleIds: z
      .array(z.string().uuid())
      .min(1)
      .max(20)
      .refine((ids) => new Set(ids).size === ids.length, "Duplicate roles are not allowed.")
      .optional(),
    branchIds: uuidList.optional(),
    warehouseIds: uuidList.optional(),
  })
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: "At least one field must be provided for update.",
  });

export const createRoleSchema = z.object({
  code: z.string().trim().min(2).max(64).regex(/^[A-Z][A-Z0-9_]*$/),
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(500).nullable().optional(),
  permissionCodes: z
    .array(z.string().trim().min(3).max(100).regex(/^[a-z][a-z0-9.*_-]*$/))
    .max(100)
    .refine((codes) => new Set(codes).size === codes.length, "Duplicate permissions are not allowed."),
});

export const updateRoleSchema = z
  .object({
    code: z.string().trim().min(2).max(64).regex(/^[A-Z][A-Z0-9_]*$/).optional(),
    name: z.string().trim().min(2).max(120).optional(),
    description: z.string().trim().max(500).nullable().optional(),
    permissionCodes: z
    .array(z.string().trim().min(3).max(100).regex(/^[a-z][a-z0-9.*_-]*$/))
    .max(100)
    .refine((codes) => new Set(codes).size === codes.length, "Duplicate permissions are not allowed.")
    .optional(),
  })
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: "At least one field must be provided for update.",
  });

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
export type CreateRoleInput = z.infer<typeof createRoleSchema>;
export type UpdateRoleInput = z.infer<typeof updateRoleSchema>;
export type UserListQuery = z.infer<typeof userListQuerySchema>;
