# Project audit

## Scope and evidence

This audit records repository implementation and verification status. It does not report a live database inspection: the configured environment points to `consultancy_outfit`, a separate `.env.qa` is absent, and no database operations were run. No database records were read, written, migrated, or reset for this audit.

Repository checks previously passed: unit tests, TypeScript typecheck, ESLint, and production build. These checks do not prove database-backed workflow correctness. A complete database-backed CRUD/RBAC/workflow audit remains blocked pending safe QA configuration.

## Implemented capabilities

- Next.js 16 App Router, React 19, TypeScript, PostgreSQL, Prisma 7, Zod 4, and Vitest.
- Auth.js Credentials authentication with bcrypt password checks, eight-hour maximum JWT sessions, session-version/account-active checks, and account lockout after repeated failed logins.
- Server-side API permission checks and branch/warehouse assignment scopes. Super Admin-only user/role administration and audit access.
- Product/category, branch/warehouse, supplier, purchase, inventory, and stock-transfer APIs and workspace pages.
- Stock movement operations, purchase receiving, and staged transfer operations.
- User-scoped notifications and audit-log access.
- Current inventory, purchase, and damage reports. CSV exports stream scoped data in bounded batches and neutralize spreadsheet formula prefixes.
- Server-side user pagination and validation of important list queries and entity path UUIDs.

## Static review findings and functional limits

- Inventory is modeled as a warehouse/product balance plus stock-movement ledger. Tests cover selected schema/query/CSV logic, but stock arithmetic, transaction rollback/concurrency, and complete business workflows have not been exercised against QA PostgreSQL.
- Purchase report values are derived from line unit cost and ordered/received quantities. There is no currency field, so those values must not be treated as accounting totals or payment status.
- Damage is recorded as a stock movement; there is no damage status field or separate status lifecycle.
- `SystemSetting` is a generic key/value model with no defined editable settings contract. The Settings page is informational; no settings API has been inferred or added.
- There are no sales, customer, invoice, payment, product-variant, or warehouse-bin modules.
- Generic hard-delete APIs are not provided; deactivation and restrictive foreign-key behavior preserve referenced history.
- Role administration upserts permission codes. Unknown codes do not match an API guard unless a handler explicitly checks that code; permission catalog curation remains an admin UX limitation.
- Static review and the existing unit suite are not an independent security assessment. Deployment-specific TLS/cookie/header/CSP, network rate limiting, database least privilege, monitoring, and recovery controls still need validation.

## Verification status

| Check | Status |
|---|---|
| Unit tests (`npm test`) | Passed in last verified run; database-free |
| TypeScript (`npm run typecheck`) | Passed in last verified run |
| ESLint (`npm run lint`) | Passed in last verified run |
| Production build (`npm run build`) | Passed in last verified run |
| Prisma schema validation | Passed in last verified run; does not connect to DB |
| Migration status | Not run; no verified QA URL |
| CRUD, authorization, session lifecycle, branch isolation | Not database-tested |
| Inventory, purchase, transfer, return/damage lifecycle | Not database-tested |
| Browser end-to-end tests | Not configured/run |

## Database safety

The workspace has no `.env.qa`. The default `.env` target is `consultancy_outfit`. No QA migrations, tests, bootstrap operations, or database queries were executed. Do not use the default target for testing. Follow [QA database setup](./docs/qa-database.md) to provision and independently verify `consultancy_outfit_qa`.

## Release assessment

Phase 3 is incomplete. The codebase has meaningful functional implementation and passing database-free checks, but the critical data isolation, authorization, and stock workflows still require real PostgreSQL integration tests on a separate QA database. Production readiness must not be claimed until those tests and deployment/recovery gates pass.
