import { z } from "zod";

export const notificationListQuerySchema = z.object({
  unreadOnly: z.enum(["true", "false"]).optional(),
  page: z.preprocess(
    (value) => value === null ? 1 : Number(value),
    z.number().int().min(1).max(100000),
  ),
  limit: z.preprocess(
    (value) => value === null ? 20 : Number(value),
    z.number().int().min(1).max(100),
  ),
});

export type NotificationListQuery = z.infer<typeof notificationListQuerySchema>;
