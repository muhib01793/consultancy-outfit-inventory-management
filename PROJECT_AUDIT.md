# Project audit

## Scope and evidence

This audit records repository implementation and verification status. `.env.qa` is present and configured for `localhost:5432/consultancy_outfit_qa`, but live PostgreSQL verification failed with `password authentication failed for user "support_user"`. No database records were read, written, migrated, or reset in either `consultancy_outfit` or `consultancy_outfit_qa`.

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
- `SystemSetting` is a generic key/value model with no defined editable settings contract. The Settings page is intentionally kept read-only; implementing editable settings requires defining allowed keys, value schemas/types, and read/write RBAC permissions.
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
| Production build (`npm run build`) | Passed (with `experimental.turbopackPluginRuntimeStrategy: "workerThreads"`; `npx next build --webpack` also passed) |
| Prisma schema validation | Passed in last verified run; does not connect to DB |
| Migration status | Blocked; QA PostgreSQL authentication failed for `support_user` |
| CRUD, authorization, session lifecycle, branch isolation | Scaffolded in `npm run test:qa`; blocked on QA PostgreSQL auth |
| Inventory, purchase, transfer, return/damage lifecycle | Scaffolded in `npm run test:qa`; blocked on QA PostgreSQL auth |
| Browser end-to-end tests | Not configured/run (blocked on QA PostgreSQL auth) |

## Database safety

`.env.qa` is present and targets `localhost:5432/consultancy_outfit_qa` (ignored by `.gitignore` via `.env*`). No QA migrations, tests, bootstrap operations, or database queries were executed because PostgreSQL rejected `support_user` authentication. Do not use the default `.env` (`consultancy_outfit`) for testing. Follow [QA database setup](./docs/qa-database.md) to fix QA credentials and run `npm run test:qa`.

## Release assessment

Phase 3 is incomplete. The codebase has meaningful functional implementation and passing database-free checks, but the critical data isolation, authorization, and stock workflows still require real PostgreSQL integration tests on a separate QA database. Production readiness must not be claimed until those tests and deployment/recovery gates pass.
