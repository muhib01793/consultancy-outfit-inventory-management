# Project audit

## Audit baseline

- Repository: `muhib01793/consultancy-outfit-inventory-management`
- Branch: `main`
- Audited commit: `3eab9e359f1daecf626f1bb274771970c131033a`
- Worktree was clean before this audit.
- The configured `origin` fetch and push URLs point to the repository above.

This audit describes the checked-in implementation and the locally configured PostgreSQL database at the time of inspection. Database counts are a snapshot, not application constants.

## Stack and project structure

- Next.js 16.5.3 App Router, React 19.3.1, strict TypeScript, and Tailwind CSS 4.3.3.
- PostgreSQL with Prisma 7.10.1, `@prisma/adapter-pg`, a generated client under `src/generated/prisma`, and the shared Prisma instance in `src/lib/database/prisma.ts`.
- Zod 4 validates request bodies and some query parameters.
- The app is a single Next.js project. There are no separate frontend or backend applications.
- The source contains a dashboard page and components, four domain modules (categories, products, branches, warehouses), their API route handlers, and the database client.
- There is no `tests` directory and no test script in `package.json`. CI currently runs dependency installation, Prisma client generation, lint, typecheck, and build.
- `.env.example` contains a placeholder connection string. `.env` is ignored by Git and is not tracked.

## Implemented functionality

### Dashboard

The home page is a server-rendered, database-backed dashboard. It queries product, branch, warehouse, inventory, and stock-movement data, displays empty/error states, and filters recent movement rows through the page search parameter. It does not provide operational forms or module pages. Sidebar entries for modules without pages are explicitly disabled; profile and notification panels explain that those systems are not configured.

The current dashboard's low-stock note is stale: `Inventory` has a per-warehouse `reorderLevel` field, introduced by the second migration. The dashboard does not yet calculate low-stock or out-of-stock records, and the correct product-versus-location aggregation still needs to be defined and tested.

### API surface

| Resource | Collection | Item | Implemented behavior |
|---|---|---|---|
| Categories | `GET`, `POST` | `GET`, `PATCH` | Search, pagination, active filter, create, update/deactivate |
| Products | `GET`, `POST` | `GET`, `PATCH` | Search, pagination, category/active filters, create, update/deactivate |
| Branches | `GET`, `POST` | `GET`, `PATCH` | Search, pagination, active filter, create, update/deactivate |
| Warehouses | `GET`, `POST` | `GET`, `PATCH` | Search, pagination, branch/active filters, create, update/deactivate |

These are API endpoints only; corresponding management pages are not implemented. There is no inventory API, stock-changing workflow, transfer, supplier, purchase, user, role, notification, or report API. There are no `DELETE` handlers.

The modules generally keep Prisma operations in server-only service files and use Zod schemas for write input. Query validation and error logging differ among modules; for example, product pagination falls back/clamps invalid values while categories reject invalid query parameters. ID validation is not consistent across item routes.

**Security blocker:** none of the existing API handlers enforces authentication, authorization, or branch scope. Do not expose this application to untrusted networks or treat it as production-ready until server-side access control is implemented and tested.

## Database audit

The Prisma schema currently defines:

- `Branch`, `Warehouse`, `Category`, and `Product` master records.
- `Inventory`, keyed by warehouse and product, with decimal quantity and reorder level.
- `StockMovement`, with signed quantity deltas, movement type, optional reason/reference, and a unique optional idempotency key.

There are no user/role/permission, supplier, purchase-order, goods-receipt, transfer, notification, or audit-log models. The existing migration SQL enforces nonnegative inventory balances, nonzero movement deltas, movement-type sign consistency, and restrictive foreign-key deletion for stock history. No schema changes were made during this audit.

`prisma migrate status` connected to the configured local database and reported both existing migrations applied and the schema up to date. A read-only count query observed:

| Table | Rows |
|---|---:|
| Category | 1 |
| Product | 2 |
| Branch | 1 |
| Warehouse | 1 |
| Inventory | 0 |
| StockMovement | 0 |

The inventory quantity total is therefore zero in this database snapshot. No records were written or changed during the audit.

## Documentation and operational gaps

- `docs/api.md` previously described only category routes even though product, branch, and warehouse API handlers also exist; it has been updated with the actual route surface and limitations.
- `docs/phase.md` previously marked branch/warehouse and catalog implementation as not started without distinguishing their partial API work from missing UI/security; it has been corrected.
- `docs/git-workflow.md` previously described a `feature/dashboard` worktree and an unverified remote. The actual audit baseline is `main` with the supplied `origin` verified.
- Existing architecture, database, security, deployment, and user-guide documents are planning guidance; they do not imply those planned features are implemented.
- No automated unit, API integration, or browser tests exist yet.
- Production hosting, secret management, backups/restore verification, and deployment automation are not configured.

## Baseline checks

- `npm run lint`: passed during this audit.
- `npm run typecheck`: passed during this audit.
- `prisma migrate status`: passed; database schema is up to date.
- The most recent implementation validation at this audited commit also reported `npm run build` passing.
- Automated tests: not available; no test runner or test script is configured.

## Release assessment

This is an early development foundation, not a complete or production-ready inventory system. Authentication and branch isolation are the highest-priority blockers. Stock balances currently have no application workflow and must not be changed directly; any future stock operation must atomically record the corresponding movement and update its balance.
