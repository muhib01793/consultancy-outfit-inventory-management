import { z } from "zod";

const optionalContact = (max: number) =>
  z.string().trim().max(max).nullable().optional();

export const supplierInputSchema = z.object({
  name: z.string().trim().min(1).max(160),
  contactName: optionalContact(120),
  email: z.union([z.email().max(320), z.literal("")]).nullable().optional(),
  phone: optionalContact(32),
  address: optionalContact(500),
  notes: optionalContact(1000),
  isActive: z.boolean().optional(),
});

export const supplierUpdateSchema = supplierInputSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, "Provide at least one field to update.");

export const supplierListQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  isActive: z.enum(["true", "false"]).optional(),
  page: z.preprocess((value) => value === null ? 1 : Number(value), z.number().int().min(1).max(100000)),
  limit: z.preprocess((value) => value === null ? 20 : Number(value), z.number().int().min(1).max(100)),
});

export type SupplierInput = z.infer<typeof supplierInputSchema>;
export type SupplierUpdate = z.infer<typeof supplierUpdateSchema>;
export type SupplierListQuery = z.infer<typeof supplierListQuerySchema>;
