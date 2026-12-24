import { z } from "zod";

const page = (fallback: number, maximum: number) =>
  z.preprocess(
    (value) => value === null ? fallback : Number(value),
    z.number().int().min(1).max(maximum),
  );

export const auditLogQuerySchema = z.object({
  action: z.string().trim().max(100).optional(),
  entityType: z.string().trim().max(64).optional(),
  entityId: z.string().trim().max(128).optional(),
  from: z.iso.datetime({ offset: true }).optional(),
  to: z.iso.datetime({ offset: true }).optional(),
  page: page(1, 100000),
  limit: page(50, 100),
}).refine(
  (query) => !query.from || !query.to || new Date(query.from) <= new Date(query.to),
  { message: "The from date must be before the to date.", path: ["from"] },
);

export type AuditLogQuery = z.infer<typeof auditLogQuerySchema>;
