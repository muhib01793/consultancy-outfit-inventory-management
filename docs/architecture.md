# Architecture

## Implemented shape

The system is a Next.js App Router modular monolith using server-rendered pages, client components for interactive workspace features, Next.js Route Handlers, domain modules, Prisma, and PostgreSQL. There are no separately deployed frontend or backend services.

```text
Browser
  -> Next.js page / API Route Handler
  -> Auth.js session (API handlers also authorize explicitly)
  -> Zod validation and permission/location scope
  -> domain service
  -> Prisma / PostgreSQL
  -> typed response
```

The codebase is organized around `src/app` (pages and API routes), `src/components` (shared and workspace UI), `src/modules` (domain schemas/services), and `src/lib` (auth, authorization, database, and shared utilities). Prisma schema and migrations live under `prisma/`.

## Domain boundaries

- **Authentication and administration:** Credentials sign-in, session validity checks, user/role administration, and branch/warehouse assignments.
- **Catalog and organization:** Products, categories, branches, warehouses, and suppliers.
- **Inventory:** A per-warehouse/product balance and signed stock-movement ledger. Movement, receipt, damage, and return changes are represented through explicit movement operations.
- **Purchasing:** Supplier purchase orders and receiving.
- **Transfers:** A stateful warehouse-to-warehouse workflow. Source dispatch and destination receipt are separate operations.
- **Reports:** Current inventory, purchases, and damage movements, with scoped filters and streamed CSV output.
- **Operations:** User notifications and protected audit logs.

Sales, customer, invoicing, payments, product variants, and warehouse bin/location workflows are not implemented.

## Security boundaries

Auth.js protects application pages. API route handlers separately call server-side authorization; client navigation and controls are not authorization boundaries. Permission checks use the authenticated user's current roles, and operational data queries must also intersect branch/warehouse assignments. `SUPER_ADMIN` is an explicit permission bypass.

Every new route must validate path IDs, query parameters, and bodies; authorize before reading or mutating; constrain data to the resolved location scope; and map known validation/not-found/conflict failures to appropriate HTTP status codes. See [API permissions](./api.md#authentication-and-authorization) and [security status](./security.md).

## Inventory and transaction boundaries

Stock-changing operations must preserve the invariant that an inventory balance and its movement history change atomically. Use a transaction, guarded balance updates, and idempotency keys where clients may retry. A transfer does not add destination stock until the destination receipt step. Purchase order creation does not itself increase stock; receiving does.

The schema and unit-level checks establish parts of these boundaries, but database-backed concurrency, workflow, and rollback behavior have not been validated because QA is not configured.

## Operations

The application has `dev`, `build`, `start`, `lint`, `typecheck`, `test`, Prisma generate/migrate/deploy, and initial-admin bootstrap scripts. Production hosting, secret management, health monitoring, backups, restore drills, and deployment automation are not configured. Database command safety is described in [QA database setup](./qa-database.md).
