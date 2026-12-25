# Database schema and migrations

## Current schema

The source of truth is [`prisma/schema.prisma`](../prisma/schema.prisma). PostgreSQL is accessed through Prisma 7. The schema contains:

| Domain | Models | Key relationships / behavior |
|---|---|---|
| Organization | `Branch`, `Warehouse` | A warehouse belongs to one branch; warehouse names are unique within a branch. Both support deactivation. |
| Catalog | `Category`, `Product` | Products have a unique SKU, optional category, brand/description fields, unit, and active flag. Category and product records are retained when deactivated. |
| Inventory ledger | `Inventory`, `StockMovement` | One balance per `(warehouseId, productId)` with decimal quantity/reorder level. Movement records use signed deltas, movement types, optional actor/reason/reference, and a unique optional idempotency key. |
| Transfers | `StockTransfer`, `StockTransferItem` | Source and destination warehouses, status, reason, actors, timestamps, requested/shipped/received quantities per product. |
| Procurement | `Supplier`, `PurchaseOrder`, `PurchaseOrderItem` | Orders reference a supplier, warehouse, creator, and product lines with ordered/received quantities and unit cost. |
| Access control | `User`, `Role`, `Permission`, `UserRole`, `RolePermission`, `UserBranch`, `UserWarehouse` | Users have role and direct location assignments; roles grant permission codes. |
| Operations | `AuditLog`, `Notification`, `SystemSetting` | Audit actor/details are optional; notifications belong to a user and have a nullable `readAt`; system settings are untyped key/value strings. |

Movement types are `OPENING`, `RECEIPT`, `ISSUE`, `ADJUSTMENT`, `TRANSFER_OUT`, `TRANSFER_IN`, `RETURN`, and `DAMAGE`. Purchase and transfer workflows have explicit status enums in the schema. There are no customer, sales, invoice, payment, product-variant, storage-location, goods-receipt, or damage-status models.

## Data integrity and application boundaries

- Foreign-key deletes are generally restrictive for operational history; join records and user-owned notifications have explicit cascade behavior.
- Inventory is keyed by warehouse/product. Stock-changing services must update a balance and append the corresponding ledger movement in one transaction. Application-level ledger invariants have unit tests, but the complete workflows have not been database-integration-tested in QA.
- Purchase report amounts are derived from item `unitCost` and quantities. No currency is stored, so these are not accounting or paid totals.
- Damage is represented by a `DAMAGE` movement and has no separate status field.
- `SystemSetting` does not define allowed keys, types, or editable business settings; no editable settings API is documented or assumed.

## Migration safety

Schema history is stored under `prisma/migrations/`. `npx prisma validate` validates the schema without applying migrations. Do not run migration commands against the configured `consultancy_outfit` database.

The QA database is not currently configured. Before `migrate status`, migration deployment, bootstrap, or integration testing, provision a separate `consultancy_outfit_qa`, verify its host and port independently, and follow [QA database setup](./qa-database.md). Use reviewed additive migrations and `prisma migrate deploy` only against that verified target. Never reset, drop, truncate, or delete existing data.
