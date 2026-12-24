# Consultancy Outfit Inventory Management System

Enterprise inventory management for centralized and branch-level operations. The project currently includes a read-only dashboard and API-only CRUD for categories, products, branches, and warehouses. Authentication, management pages, inventory workflows, and other operational modules are still being implemented.

## Planned capabilities

- Branch-scoped inventory, warehouses, stock ledger, and transfers.
- Product catalog, procurement, receiving, sales, and returns.
- Configurable roles and permissions, reporting, notifications, and audit history.

## Technology

- Next.js App Router, React, TypeScript (strict mode), and Tailwind CSS.
- PostgreSQL with Prisma.
- Auth.js-based authentication, server-enforced RBAC, and branch scope.
- Vitest, React Testing Library, and Playwright as the test strategy.

## Project status

See [docs/phase.md](./docs/phase.md) for phase status and acceptance criteria. The dashboard reads live counts and stock activity from the existing Prisma schema. Authentication, RBAC, branch-level access control, and stock-changing workflows are not implemented; do not expose this company-wide dashboard in production until those controls are in place.

See the [project audit](./PROJECT_AUDIT.md) for the verified implementation and database snapshot, and the [implementation roadmap](./IMPLEMENTATION_ROADMAP.md) for the remaining delivery phases.

## Local setup

Requirements: Node.js 20.9 or newer and PostgreSQL.

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env` and set `DATABASE_URL` to a local PostgreSQL database.
3. Generate the Prisma client with `npm run db:generate`.
4. Apply development migrations with `npm run db:migrate`.
5. Start the development server with `npm run dev`.

Authentication and business workflows are not implemented. Never put real credentials in source control.

Quality checks: `npm run lint`, `npm run typecheck`, and `npm run build`.

## Documentation

- [Architecture](./docs/architecture.md)
- [Database model and ERD](./docs/database.md)
- [API conventions](./docs/api.md)
- [Security policy](./docs/security.md)
- [Deployment plan](./docs/deployment.md)
- [User guide](./docs/user-guide.md)
- [Git workflow](./docs/git-workflow.md)
- [Development phases](./docs/phase.md)
