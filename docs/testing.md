# Tests and validation

## Available checks

Run database-free checks from the repository root:

```powershell
npm test
npm run typecheck
npm run lint
npm run build
npx prisma validate
```

`npm test` runs Vitest unit tests in `src/**/*.test.ts`. Current coverage includes input/query schemas, user and role validation, purchase/transfer input validation, warehouse and stock-movement scope query construction, shared UUID validation, report query validation, and CSV streaming/escaping (including 501 data rows). These tests do not connect to PostgreSQL.

At the last verified run, all unit tests passed, as did typecheck, lint, and production build. The exact test count can change as new tests are added; use the command output for the current count.

## Not configured or not run

- Database-backed QA integration tests are scaffolded in `tests/qa.integration.test.ts` and executed via `npm run test:qa` (`scripts/run-qa-tests.mjs`), which enforces `.env.qa` and `current_database() === 'consultancy_outfit_qa'`. Execution is currently **blocked** by PostgreSQL authentication failure for `support_user` on `consultancy_outfit_qa`.
- No browser/Playwright end-to-end suite is configured or run (also blocked on live QA database access).
- CRUD, authentication/session lifecycle, role matrix, branch-isolation, stock math, purchase receiving, transfer lifecycle, and audit persistence have not been proven against PostgreSQL.
- Migration status has not been run against QA because QA PostgreSQL authentication failed.
- The default `.env` target is `consultancy_outfit`; do not use it for any test or migration.

## Database validation

`npx prisma validate` checks the Prisma schema and does not apply migrations. Do not run `prisma migrate status`, `prisma migrate deploy`, `npm run db:migrate`, `npm run auth:bootstrap`, or any database-backed test until the QA URL has been verified as described in [QA database setup](./qa-database.md).

No test may reset, drop, truncate, or delete existing data. Integration tests must create and clean up only records marked as belonging to their run, and must target only `consultancy_outfit_qa`.
