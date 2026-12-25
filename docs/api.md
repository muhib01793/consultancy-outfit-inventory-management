# API reference

The application uses Next.js Route Handlers under `/api`. APIs return JSON with a `success` boolean; successful responses include `data`, and collection responses generally include `pagination`. Validation failures return `400` with `message` and Zod `errors`; unauthenticated requests return `401`, forbidden requests `403`, missing/inaccessible records `404`, state or uniqueness conflicts `409`, and unexpected failures `500`.

## Authentication and authorization

All application APIs except Auth.js handlers require an active authenticated user. `SUPER_ADMIN` bypasses named permission checks. Other users need the permission listed below. Location-owned reads and mutations are also constrained by server-side branch/warehouse assignments; a client-supplied location filter only narrows that scope.

| Route family | Methods | Permission / additional restriction |
|---|---|---|
| `/api/auth/[...nextauth]` | Auth.js `GET`, `POST` | Auth.js Credentials sign-in/out |
| `/api/products`, `/api/products/{id}` | `GET`, `POST`, `PATCH` | `products.read`, `products.write`; catalog is company-wide |
| `/api/categories`, `/api/categories/{id}` | `GET`, `POST`, `PATCH` | `categories.read`, `categories.write`; catalog is company-wide |
| `/api/branches`, `/api/branches/{id}` | `GET`, `POST`, `PATCH` | `branches.read`, `branches.write`; non-admin item access checks branch assignment |
| `/api/warehouses`, `/api/warehouses/{id}` | `GET`, `POST`, `PATCH` | `warehouses.read`, `warehouses.write`; queries and item access check assigned locations |
| `/api/inventory` | `GET` | `inventory.read`; branch/warehouse scoped |
| `/api/inventory/{warehouseId}/{productId}` | `GET`, `PATCH` | `inventory.read`, `inventory.write`; location scope checked |
| `/api/inventory/movements` | `GET`, `POST` | `inventory.read`, `inventory.write`; writes require an `Idempotency-Key` |
| `/api/suppliers`, `/api/suppliers/{id}` | `GET`, `POST`, `PATCH` | `suppliers.read`, `suppliers.write` |
| `/api/purchases`, `/api/purchases/{id}` | `GET`, `POST`, `PATCH` | `purchases.read`, `purchases.write`; orders are warehouse/branch scoped |
| `/api/purchases/{id}/receive` | `POST` | `purchases.receive`; warehouse scope and idempotency checked |
| `/api/transfers`, `/api/transfers/{id}` | `GET`, `POST` | `transfers.read`, `transfers.write`; both endpoints are location scoped |
| `/api/transfers/{id}/approve`, `/reject` | `POST` | `transfers.approve`; transfer must be visible in an assigned location |
| `/api/transfers/{id}/dispatch` | `POST` | `transfers.dispatch`; source warehouse access required |
| `/api/transfers/{id}/receive` | `POST` | `transfers.receive`; destination warehouse access required |
| `/api/reports/inventory`, `/purchases`, `/damages` | `GET` | `reports.read`; report filters intersect with caller location scope |
| `/api/audit-logs` | `GET` | `audit.read` and Super Admin role |
| `/api/notifications` | `GET`, `POST` | `notifications.read`; only the current user's notifications |
| `/api/notifications/{id}` | `PATCH` | `notifications.read`; only the current user's notification |
| `/api/users`, `/api/users/{id}` | `GET`, `POST`, `PATCH` | Super Admin only |
| `/api/roles`, `/api/roles/{id}` | `GET`, `POST`, `PATCH` | Super Admin only; system roles cannot be edited |

There are no generic `DELETE` endpoints. Master data is deactivated where supported to retain referenced history. Settings, sales, customers, and invoices have no APIs.

## Query parameters

List routes validate bounded pagination (normally `page` 1–100000 and `limit` 1–100). Product, branch, and warehouse lists validate search length and filters. Inventory reports accept date, branch, warehouse, page, limit, and `format=json|csv`. Purchase reports accept date range, status, supplier/location IDs or name searches, page, limit, and format. Damage reports accept date range, product/location IDs or name searches, page, limit, and format. Invalid UUIDs, enum values, date ranges, and pagination return `400`.

Purchase report date filters apply to order creation time. Purchase values are derived from item costs and quantities; currency is not represented in the schema. Damage reports include signed-ledger damage movements as positive damaged quantities and reason summaries. Damage status is not tracked, and the API reports that limitation rather than fabricating a status.

## CSV exports

Inventory, purchase, and damage report exports preserve the validated filters and authorization scope. Exports stream bounded keyset-paginated batches; inventory batches contain at most 500 records and purchase/damage batches at most 200. CSV cells are quoted and formula prefixes are neutralized. Exports use `Cache-Control: no-store`.

## Data preservation and workflow notes

- Inventory adjustments, returns, and damages use the stock-movement API; balances are changed transactionally with ledger entries.
- Purchase receipts and transfer dispatch/receipt are explicit workflow endpoints; creating an order or transfer does not itself perform those stock changes.
- Stock movement, purchase receipt, transfer receipt, and ordinary movement submissions use idempotency keys as applicable.
- No OpenAPI document or database-backed API integration suite is available yet. See [testing](./testing.md) and [QA database setup](./qa-database.md).
