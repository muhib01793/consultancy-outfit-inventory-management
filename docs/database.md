# Database model and ERD

## Design status

This is the initial relational design for PostgreSQL and Prisma. Exact fields, deletion policies, and regional financial/tax requirements must be validated before migrations are treated as final. Operational history is retained; catalog and account records should generally be deactivated or archived rather than hard-deleted.

The foundation schema currently contains branches, warehouses, products, inventory balances, and stock movements. Identity/RBAC, movement actors, audit references, and the remaining business entities are planned for later phases; no stock-changing endpoint is exposed yet.

## ERD

```mermaid
erDiagram
  USER ||--o{ USER_ROLE : has
  ROLE ||--o{ USER_ROLE : assigned
  ROLE ||--o{ ROLE_PERMISSION : grants
  PERMISSION ||--o{ ROLE_PERMISSION : included
  USER ||--o{ USER_BRANCH : assigned
  BRANCH ||--o{ USER_BRANCH : includes
  BRANCH ||--o{ WAREHOUSE : owns
  WAREHOUSE ||--o{ STORAGE_LOCATION : contains
  CATEGORY ||--o{ PRODUCT : classifies
  BRAND ||--o{ PRODUCT : brands
  UNIT ||--o{ PRODUCT : measures
  PRODUCT ||--o{ PRODUCT_VARIANT : offers
  WAREHOUSE ||--o{ INVENTORY : stores
  PRODUCT ||--o{ INVENTORY : balances
  PRODUCT_VARIANT o|--o{ INVENTORY : variant_balance
  INVENTORY ||--o{ STOCK_MOVEMENT : ledger
  USER ||--o{ STOCK_MOVEMENT : performs
  BRANCH ||--o{ STOCK_TRANSFER : source_or_destination
  STOCK_TRANSFER ||--|{ STOCK_TRANSFER_ITEM : contains
  SUPPLIER ||--o{ PURCHASE_ORDER : receives_order
  PURCHASE_ORDER ||--|{ PURCHASE_ORDER_ITEM : contains
  PURCHASE_ORDER ||--o{ GOODS_RECEIPT : fulfilled_by
  GOODS_RECEIPT ||--|{ GOODS_RECEIPT_ITEM : contains
  CUSTOMER ||--o{ SALES_ORDER : places
  SALES_ORDER ||--|{ SALES_ORDER_ITEM : contains
  SALES_ORDER ||--o| INVOICE : billed_as
  INVOICE ||--o{ PAYMENT : paid_by
  USER ||--o{ AUDIT_LOG : performs
  BRANCH o|--o{ AUDIT_LOG : scopes
  USER ||--o{ NOTIFICATION : receives
```

## Core entities and invariants

| Area | Entities | Key constraints |
|---|---|---|
| Identity and access | `User`, `Role`, `Permission`, `UserRole`, `RolePermission`, `UserBranch` | Unique normalized email; unique user/role and user/branch pairs; permissions are named capabilities, not client-provided role claims. |
| Organization | `Branch`, `CompanySetting` | Stable branch code unique within company; deactivation prevents new operations but preserves history. |
| Catalog | `Product`, `ProductCategory`, `Brand`, `Unit`, `ProductVariant` | SKU unique; barcode uniqueness where present; prices and reorder quantities validated; category hierarchy cannot reference itself. |
| Storage | `Warehouse`, `StorageLocation` | Warehouse belongs to one branch; location belongs to one warehouse; inactive locations cannot receive new stock. |
| Stock | `Inventory`, `StockMovement`, `StockAdjustment` | Unique balance per warehouse/product/variant; quantity nonnegative; all balance changes have a movement; movement records are immutable. |
| Transfers | `StockTransfer`, `StockTransferItem` | Source and destination differ; item quantities positive; state transitions enforced; idempotency key prevents duplicate dispatch/receipt. |
| Procurement | `Supplier`, `PurchaseOrder`, `PurchaseOrderItem`, `GoodsReceipt`, `GoodsReceiptItem` | Ordered/received quantities are nonnegative and received cannot exceed allowed order quantity; inventory increases only upon receipt. |
| Sales | `Customer`, `SalesOrder`, `SalesOrderItem`, `Invoice`, `Payment`, `SalesReturn` | Money is Decimal; fulfillment is branch/warehouse scoped; inventory deduction and sale completion are atomic. |
| Operations | `Notification`, `AuditLog` | Audit entries are append-only and access-controlled; notifications reference recipient and optional branch. |

## Schema conventions

- Use UUID primary keys for externally addressable records and `createdAt`/`updatedAt` timestamps.
- Use PostgreSQL `Decimal` for cost, price, tax, discount, totals, and payment amounts. Choose precision/scale after confirming currency and tax requirements.
- Use explicit foreign keys and indexes for foreign keys plus common filters (branch, warehouse, product, status, and created date).
- Use uniqueness constraints for SKU, normalized email, branch code, balance identity, and external idempotency keys.
- Inventory records resolve branch through their warehouse; avoid independently storing a branch value that can disagree with the warehouse.
- Store movements with signed quantity delta, movement type, source/destination context, actor, timestamp, and references to originating workflow records. Corrections are compensating movements, not edits to history.
- The initial migration enforces nonnegative inventory, nonzero movement deltas, and movement-type sign consistency. Keep these database checks aligned with application validation.
- For transfers, store source and destination branch/warehouse references on the transfer and movement references for dispatch and receipt.
- Apply restrictive deletion for records referenced by ledger or financial history. Soft deletion/deactivation is for user-facing master data, not ledger rows.
- Consider optimistic concurrency (`version`) or guarded updates for workflow state transitions; use atomic stock updates in database transactions.
- Store immutable snapshots for product description/SKU and unit prices on purchase/sales lines to preserve document history.

## Indexing and querying

Add compound indexes based on actual access paths, including inventory by warehouse/product, movements by inventory and time, transfers by source/destination/status, purchase/sales documents by branch/status/date, and audit entries by branch/actor/time. Validate with query plans before adding speculative indexes.

## Migration and seed policy

Schema changes are versioned Prisma migrations. Production applies reviewed migrations; application startup must not silently mutate production schema. Seed only non-sensitive development/test data, and never seed a known production administrator password.
