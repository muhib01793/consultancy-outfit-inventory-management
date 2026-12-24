import "server-only";

import type { Prisma } from "@/generated/prisma/client";

type AuditTransaction = Prisma.TransactionClient;

export async function writeAuditLog(
  transaction: AuditTransaction,
  input: {
    actorId: string | null;
    action: string;
    entityType: string;
    entityId: string;
    details?: Prisma.InputJsonValue;
  },
) {
  await transaction.auditLog.create({
    data: {
      ...input,
      details: input.details,
    },
  });
}
