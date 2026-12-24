# Architecture

## Status and scope

This document records the proposed architecture for the Consultancy Outfit Inventory Management System. It is a design baseline, not evidence that the planned modules have been implemented.

## System boundaries

The first release is a single-company application with multiple branches. Each operational record belongs to a branch and, where applicable, a warehouse. Head Office visibility is granted through explicit permissions; it is not an implicit bypass of authorization.

## Application structure

Use a Next.js App Router application with a modular monolith deployment:

- **Presentation:** route segments, server-rendered pages, client components only for interactive behavior, reusable UI components.
- **Transport:** Route Handlers expose versionable REST-style endpoints with Zod request validation and consistent response/error formats.
- **Application services:** domain operations implement use cases and transaction boundaries.
- **Authorization:** shared server-side permission and branch-scope guards run before data access or mutation.
- **Persistence:** Prisma repositories/data-access functions backed by PostgreSQL; database constraints complement, but do not replace, application validation.
- **Background/notifications:** in-app notifications first; isolate future email or job-queue integrations behind service interfaces.

Keep domain modules separated by business capability rather than putting all logic in route handlers. Route handlers should authenticate, validate, authorize, call an application service, and map results to HTTP responses.

## Proposed source layout

```text
src/
  app/
    (auth)/
    (dashboard)/
    api/
  components/
    layout/
    shared/
    ui/
  modules/
    auth/
    users/
    roles/
    branches/
    products/
    categories/
    warehouses/
    inventory/
    transfers/
    suppliers/
    purchases/
    sales/
    reports/
    notifications/
    audit/
  lib/
    auth/
    database/
    permissions/
    validation/
    utils/
  services/
  hooks/
  types/
  config/
prisma/
  schema.prisma
  migrations/
  seed.ts
tests/
  unit/
  integration/
  e2e/
docs/
```

## Domain and transaction boundaries

- Inventory is represented by a balance per warehouse, product (and variant if used), plus an append-only stock movement ledger.
- Every stock-changing service records its movement and updates the corresponding balance in one database transaction.
- Use conditional/atomic updates or row locking with a transaction to prevent concurrent issues from making stock negative. Enforce idempotency for retried commands.
- A transfer is a stateful workflow. Dispatch records stock leaving the source; receipt records stock entering the destination. Destination stock is never increased at approval or dispatch.
- Goods receipt and sales fulfillment are the inventory mutation points for purchases and sales respectively.
- Money uses PostgreSQL `Decimal`/Prisma `Decimal`, never binary floating-point.
- Audit events are written with the associated business operation in the same transaction when feasible.

## Authorization and branch isolation

Authentication establishes a user identity. Authorization is a separate server-side decision based on effective permissions and branch assignments:

1. Determine the operation's required permission.
2. Resolve requested branch scope from the resource or validated request.
3. Confirm the user is assigned to that branch, or has an explicit company-wide permission.
4. Constrain every read and write query to the authorized scope.

Client-side navigation and hidden controls are usability features only. They are never security boundaries. Resource identifiers supplied by a client must be rechecked against authorized branch scope.

## Data flow

```text
Browser -> Next.js page / Route Handler
       -> Auth session + permission/branch guard
       -> Zod validation
       -> Domain application service
       -> Prisma transaction -> PostgreSQL
       -> audit/notification records
       -> typed response
```

## Operational qualities

- Strict TypeScript and narrow module interfaces.
- Structured logs with request correlation; do not log passwords, tokens, or unnecessary personal data.
- Health/readiness checks and migration execution are deployment responsibilities.
- Tests cover domain invariants and cross-branch authorization at the service/API layer.
- Add caching only for data whose authorization and invalidation semantics are explicit.

## Decisions to revisit

- Whether branch-level stock is partitioned into mandatory warehouses for every branch.
- Tax, currency, accounting, and invoice rules for the company's jurisdiction.
- Expected volume, retention, backup objectives, and hosting provider.
- Whether Auth.js credentials or an external identity provider is appropriate for production.
