# Development phases

## Overall status

Phase 1 planning artifacts are established. A read-only dashboard now queries the current Product, Branch, Warehouse, Inventory, and StockMovement models. Authentication, branch-level authorization, and stock-changing operations are not implemented, so this dashboard is not production-ready.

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
- [ ] Apply and verify the initial Prisma migration against a PostgreSQL instance.
- [ ] Establish shared validation, response, error, and database patterns.
- Acceptance: clean install, lint, type check, tests, and production build pass; no secret values are committed.

## Phase 3 — Authentication and authorization

**Status: Not started.** Implement session lifecycle, invitations/resets as required, configurable roles/permissions, branch assignments, and tested server-side access guards.

## Phase 4 — Company, branches, and warehouses

**Status: Not started.** Implement company settings, branch lifecycle, employees, warehouses, and location management; verify cross-branch isolation.

## Phase 5 — Product catalog

**Status: Not started.** Implement products, categories, brands, units, SKU/barcode uniqueness, search, filters, and pagination.

## Phase 6 — Inventory ledger

**Status: Not started.** Implement balances, receives, issues, adjustments, returns/damage, valuation, low-stock alerts, concurrency protection, and immutable movement history.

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
