import "server-only";

import type { Prisma } from "@/generated/prisma/client";

export async function createNotification(
  transaction: Prisma.TransactionClient,
  input: {
    userId: string;
    title: string;
    message: string;
    entityType?: string;
    entityId?: string;
  },
) {
  await transaction.notification.create({
    data: input,
  });
}
