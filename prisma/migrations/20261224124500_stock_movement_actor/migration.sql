ALTER TABLE "StockMovement"
ADD COLUMN "actorId" UUID;

CREATE INDEX "StockMovement_actorId_createdAt_idx"
ON "StockMovement"("actorId", "createdAt");

ALTER TABLE "StockMovement"
ADD CONSTRAINT "StockMovement_actorId_fkey"
FOREIGN KEY ("actorId") REFERENCES "User"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
