CREATE TYPE "StockTransferStatus" AS ENUM (
    'REQUESTED',
    'APPROVED',
    'REJECTED',
    'IN_TRANSIT',
    'PARTIALLY_RECEIVED',
    'RECEIVED',
    'CANCELLED'
);

CREATE TABLE "StockTransfer" (
    "id" UUID NOT NULL,
    "reference" VARCHAR(48) NOT NULL,
    "sourceWarehouseId" UUID NOT NULL,
    "destinationWarehouseId" UUID NOT NULL,
    "status" "StockTransferStatus" NOT NULL DEFAULT 'REQUESTED',
    "reason" VARCHAR(500) NOT NULL,
    "rejectionReason" VARCHAR(500),
    "createdById" UUID NOT NULL,
    "approvedById" UUID,
    "rejectedById" UUID,
    "dispatchedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "StockTransfer_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "StockTransfer_distinct_warehouses_check"
      CHECK ("sourceWarehouseId" <> "destinationWarehouseId")
);

CREATE TABLE "StockTransferItem" (
    "transferId" UUID NOT NULL,
    "productId" UUID NOT NULL,
    "requestedQuantity" DECIMAL(14,3) NOT NULL,
    "shippedQuantity" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "receivedQuantity" DECIMAL(14,3) NOT NULL DEFAULT 0,
    CONSTRAINT "StockTransferItem_pkey" PRIMARY KEY ("transferId", "productId"),
    CONSTRAINT "StockTransferItem_requested_positive_check"
      CHECK ("requestedQuantity" > 0),
    CONSTRAINT "StockTransferItem_shipped_range_check"
      CHECK ("shippedQuantity" >= 0 AND "shippedQuantity" <= "requestedQuantity"),
    CONSTRAINT "StockTransferItem_received_range_check"
      CHECK ("receivedQuantity" >= 0 AND "receivedQuantity" <= "shippedQuantity")
);

CREATE UNIQUE INDEX "StockTransfer_reference_key" ON "StockTransfer"("reference");
CREATE INDEX "StockTransfer_sourceWarehouseId_status_createdAt_idx"
  ON "StockTransfer"("sourceWarehouseId", "status", "createdAt");
CREATE INDEX "StockTransfer_destinationWarehouseId_status_createdAt_idx"
  ON "StockTransfer"("destinationWarehouseId", "status", "createdAt");
CREATE INDEX "StockTransferItem_productId_idx" ON "StockTransferItem"("productId");

ALTER TABLE "StockTransfer" ADD CONSTRAINT "StockTransfer_sourceWarehouseId_fkey"
  FOREIGN KEY ("sourceWarehouseId") REFERENCES "Warehouse"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "StockTransfer" ADD CONSTRAINT "StockTransfer_destinationWarehouseId_fkey"
  FOREIGN KEY ("destinationWarehouseId") REFERENCES "Warehouse"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "StockTransfer" ADD CONSTRAINT "StockTransfer_createdById_fkey"
  FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "StockTransfer" ADD CONSTRAINT "StockTransfer_approvedById_fkey"
  FOREIGN KEY ("approvedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "StockTransfer" ADD CONSTRAINT "StockTransfer_rejectedById_fkey"
  FOREIGN KEY ("rejectedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "StockTransferItem" ADD CONSTRAINT "StockTransferItem_transferId_fkey"
  FOREIGN KEY ("transferId") REFERENCES "StockTransfer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "StockTransferItem" ADD CONSTRAINT "StockTransferItem_productId_fkey"
  FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
