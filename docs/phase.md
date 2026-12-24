# Development phases

## Overall status

The [project audit](../PROJECT_AUDIT.md) and [implementation roadmap](../IMPLEMENTATION_ROADMAP.md) reflect the current repository. A read-only dashboard and API-only CRUD for categories, products, branches, and warehouses exist. Authentication, branch-level authorization, operational pages, and stock-changing workflows are not implemented, so the application is not production-ready.

## Phase 1 — Planning and architecture

**Status: Complete (planning baseline).**

- [x] Record modular monolith architecture and proposed source layout.
- [x] Document initial normalized PostgreSQL entities, invariants, and ERD.
- [x] Define server-side RBAC and branch isolation principles.
- [x] Document API conventions, security baseline, deployment plan, user-guide outline, and Git workflow.
- [x] Establish phased roadmap and acceptance gates.

## Phase 2 — Project foundation

**Status: In progress.**

- [x] Initialize Next.js App Router with strict TypeScript and Tailwind.
- [x] Configure Prisma and document the PostgreSQL environment contract.
- [x] Add lint/type-check/build scripts and CI checks.
- [x] Generate an initial versioned PostgreSQL migration offline.
- [x] Add a read-only dashboard preview using the existing database schema.
- [ ] Add focused automated tests as domain behavior is introduced.
- [x] Apply and verify both existing Prisma migrations against the configured PostgreSQL database.
- [ ] Establish shared validation, response, error, and database patterns.
- Acceptance: clean install, lint, type check, tests, and production build pass; no secret values are committed.

## Phase 3 — Authentication and authorization

**Status: Not started.** Implement session lifecycle, invitations/resets as required, configurable roles/permissions, branch assignments, and tested server-side access guards.

## Phase 4 — Company, branches, and warehouses

**Status: Partial (API only).** Branch and warehouse list/detail/create/update endpoints exist. Management pages, company settings, employees, warehouse locations, authorization, consistent API hardening, and tests remain.

## Phase 5 — Product catalog

**Status: Partial (API only).** Product and category list/detail/create/update endpoints exist, including SKU/category validation and basic search/filter/pagination. Management pages, movement history, inventory views, brands/units, comprehensive query validation, authorization, and tests remain.

## Phase 6 — Inventory ledger

**Status: Schema only.** Inventory balances, reorder levels, and stock movement models/constraints exist, but no inventory API or stock-changing service exists. Implement transactional ledger operations, concurrency/idempotency protection, and tests before allowing quantity changes.

## Phase 7 — Stock transfers

**Status: Not started.** Implement request, approval/rejection, dispatch, partial/full receipt, cancellation rules, idempotency, and audit trail.

## Phase 8 — Procurement

**Status: Not started.** Implement suppliers, purchase orders, approvals, partial goods receipts, and purchase returns.

## Phase 9 — Sales

**Status: Not started.** Implement customers, sales orders, transactional fulfillment, invoices, payments, and sales returns.

## Phase 10 — Reports and analytics

**Status: Dashboard preview only.** The current home page shows schema-backed counts, stock quantity, movement summaries, and branch/warehouse overviews. Authorized reports, date filters, pagination, and CSV/PDF exports are not implemented.

## Phase 11 — Notifications and audit

**Status: Not started.** Implement in-app notifications, operational activity, and append-only protected audit access.

## Phase 12 — Testing and security

**Status: Not started.** Add end-to-end workflows, permission/branch-isolation tests, security review, performance checks, and recovery verification.

## Phase 13 — Deployment

**Status: Not started.** Configure production infrastructure, migration process, CI/CD, backups/monitoring, and final operational documentation.

## Release gate

Do not represent a feature as complete until its frontend, server-side business rules, persistence, validation, authorization, and relevant tests are all implemented. No production rollout before branch isolation, stock consistency, migration safety, and restore procedures are verified.
