# Consultancy Outfit Inventory Management System

A single-application inventory system for branch and warehouse operations, built with Next.js, TypeScript, PostgreSQL, and Prisma.

## Current status

Phase 1 and Phase 2 UI work is accepted. Phase 3 backend and verification work is continuing. The application currently includes authenticated, permission-checked APIs and workspace pages for catalog, locations, inventory movements, purchasing, transfers, users/roles, notifications, audit logs, and reports. Report pages cover current inventory, purchase history, and recorded damages.

The project is **not yet production-ready**. Unit tests and static checks pass, but database-backed authorization and business-workflow integration tests have not run because no separate QA database configuration is available. The project environment's `.env` targets `consultancy_outfit`; do not use it for QA, migrations, or tests.

## Technology

- Next.js 16 App Router, React 19, TypeScript strict mode, Tailwind CSS 4.
- PostgreSQL with Prisma 7 and Zod 4.
- Auth.js Credentials authentication with bcrypt password hashes, JWT sessions, and server-side permission/location checks.
- Vitest unit tests. Database integration and browser end-to-end suites are not configured.

## Prerequisites and safe local setup

Use Node.js 20.9+ and a **disposable local database that is not `consultancy_outfit`**.

1. Install dependencies: `npm install`.
2. Configure `.env` for a disposable local database and set `AUTH_SECRET` to a locally generated secret.
3. Before any database command, inspect the effective `DATABASE_URL` and confirm it is the intended disposable database.
4. Generate the Prisma client: `npm run db:generate`.
5. Apply development migrations only to the verified disposable local database: `npm run db:migrate`.
6. Start the application: `npm run dev`.

The checked-in `.env.example` contains placeholder credentials and uses the `consultancy_outfit` database name. Do not copy it unchanged for tests or run database commands against that target. See [QA database instructions](./docs/qa-database.md) before configuring QA.

`npm run auth:bootstrap` writes the initial Super Admin to the database selected by `DATABASE_URL`; only use it on a newly provisioned, verified database. Never run it against the original database.

## Quality checks

```powershell
npm test
npm run typecheck
npm run lint
npm run build
npx prisma validate
```

`npm test` runs database-free unit tests. It does not prove that CRUD, authentication, authorization, inventory, purchase, or transfer workflows work against PostgreSQL.

## Known limitations

- QA migrations and database-backed integration tests are blocked until a separate `consultancy_outfit_qa` URL and its expected host/port are provisioned and verified.
- Damage records are represented by stock movements; damage status is not stored in the schema.
- Purchase report values are calculated from line `unitCost` and ordered/received quantities. The database does not define a currency.
- The Settings page shows account access information; there is no defined editable settings catalog or settings API.
- There are no sales/customer/invoice modules or generic hard-delete endpoints.
- Production hosting, operational monitoring, backup/restore drills, and deployment automation are not configured.

## Documentation

- [API routes and permissions](./docs/api.md)
- [Authentication and security status](./docs/security.md)
- [Unit testing and validation](./docs/testing.md)
- [QA database setup and safety](./docs/qa-database.md)
- [Database schema and migration policy](./docs/database.md)
- [Architecture](./docs/architecture.md)
- [User guide](./docs/user-guide.md)
- [Deployment readiness](./docs/deployment.md)
- [Development phase status](./docs/phase.md)
- [Remaining roadmap](./IMPLEMENTATION_ROADMAP.md)
