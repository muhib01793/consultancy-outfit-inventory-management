# Deployment readiness

## Status

No production hosting provider, CI/CD deployment pipeline, database operations process, or production secret-management configuration is present. The application is not certified production-ready. Database-backed workflow and authorization tests remain blocked on a separate QA database.

## Runtime

The package scripts provide:

- `npm run build` and `npm start` for a production Next.js build and server.
- `npm run lint`, `npm run typecheck`, and `npm test` for static checks and database-free unit tests.
- Prisma commands for client generation and migrations.

Use a supported Node.js 20.9+ runtime. Provide Auth.js secrets and PostgreSQL credentials through the chosen platform's secret manager. Do not commit environment files. The checked-in `.env.example` database name is `consultancy_outfit`; do not use it as a QA or production connection string without independently verifying the destination.

## Release prerequisites

1. Provision distinct local, QA, staging, and production databases and credentials; verify host, port, and database name before each database operation.
2. Complete QA integration tests for auth/session lifecycle, role permissions, branch isolation, CRUD, stock calculations, purchases, transfers, returns, damages, reports, audit, and notifications.
3. Review migration SQL and run migrations only as a controlled deployment step after a verified backup. Do not auto-sync production schema at app startup.
4. Configure HTTPS, secure cookie behavior, security headers/CSP, database least privilege, rate limiting, secret rotation, monitoring, log retention, backup schedules, and tested restore/recovery procedures.
5. Run lint, typecheck, unit/integration/E2E checks, Prisma validation, and production build in CI.
6. Smoke-test sign-in, authorized and denied access, location isolation, stock operations, and report exports in the deployment environment.

Provider-specific environment names, scaling, connection pooling, health checks, rollback steps, and incident ownership must be documented once a provider is selected. See [QA database setup](./qa-database.md) and [security status](./security.md).
