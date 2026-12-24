# Implementation roadmap

This roadmap is based on the checked-in code and database described in [PROJECT_AUDIT.md](./PROJECT_AUDIT.md). A capability is complete only when its UI (if applicable), validated server behavior, persistence, authorization, and focused tests work together.

## 0. Secure foundation and test harness

- Select and integrate a supported authentication/session approach; add safe first-user provisioning without a public registration backdoor.
- Add users, roles/permissions, and branch/warehouse assignments through reviewed, additive Prisma migrations.
- Add reusable server-side authentication, permission, and branch-scope guards; apply them to every existing API before exposing new write flows.
- Add focused tests for login/session behavior, unauthenticated and forbidden requests, and cross-branch isolation.
- Establish shared API error/response patterns, query validation, and sanitized structured error logging.

**Exit gate:** protected APIs reject anonymous access; users cannot read or mutate unassigned branches; existing API behavior is covered by tests.

## 1. Master-data APIs and management screens

- Harden category, product, branch, and warehouse list/detail/create/update endpoints with consistent bounded pagination, search limits, ID validation, authorization, and tests.
- Build functional list, create, detail, edit, search/filter, pagination, and activate/deactivate screens for these existing resources.
- Add inventory overview and movement history links only when backed by actual endpoints.
- Ensure all visible navigation and actions lead to working features; otherwise keep them explicitly unavailable.

**Exit gate:** each master-data form and table uses the real API, handles loading/empty/error/success states, and is verified at desktop and mobile widths.

## 2. Inventory ledger and stock operations

- Define and validate opening stock, receipt, issue, adjustment, return, damage, and loss rules.
- Add actor/reference fields or relations needed to record who performed each movement; preserve the existing ledger and data.
- Implement transactional movement services with conditional balance updates, nonnegative-stock enforcement, and idempotency protection.
- Add inventory list/detail/filter APIs and UI. Never allow ordinary product or inventory edits to change quantity outside the ledger service.
- Define low-stock reporting semantics using `Inventory.reorderLevel` (per warehouse/product) and cover zero-stock and multi-warehouse cases in tests.

**Exit gate:** every balance change creates an immutable movement atomically; retries cannot duplicate a movement; insufficient stock and concurrent updates are safely rejected.

## 3. Stock transfers

- Model transfer headers/items and explicit request, approval/rejection, dispatch, partial receipt, completion, and cancellation states.
- Record `TRANSFER_OUT` only when dispatched and `TRANSFER_IN` only for actually received quantities.
- Enforce different source/destination locations, branch access, idempotency, and transaction boundaries.
- Build transfer creation, detail, status, and history screens with discrepancy handling.

**Exit gate:** destination inventory never increases before receipt; partial receipts and retries preserve exact ledger totals.

## 4. Suppliers and purchasing

- Add supplier management with safe deactivation and historical reference protection.
- Add purchase orders with draft/submission/approval/rejection states, validated line items, decimal costs/totals, and supplier/location scope.
- Add partial/full goods receipt workflows that increase inventory only through stock receipt movements.
- Build supplier, purchase-order, and receiving screens and focused workflow tests.

**Exit gate:** creating or approving an order does not change stock; only a committed receipt does.

## 5. Returns, damage, and operational records

- Add return/damage/loss workflows with reasons, quantities, references, actors, authorization, and associated ledger movements.
- Add append-only audit records for privileged and stock-changing operations.
- Add persistent in-app notifications for configured operational events and approval queues.

**Exit gate:** each workflow preserves the record and movement history and is covered for authorization and duplicate submission.

## 6. Reports, dashboard, and exports

- Expand the dashboard with actual category/supplier/low-stock/out-of-stock metrics once their schema and aggregation semantics are available.
- Add authorized current-stock, warehouse/branch/category, movement, transfer, purchasing, supplier, and damage/loss reports with bounded filters.
- Add CSV export only for datasets and fields the requesting user may access.
- Remove stale dashboard configuration messaging and ensure cards navigate only to implemented pages.

**Exit gate:** totals reconcile with ledger/balances, filters are tested, and no chart or KPI uses fabricated values.

## 7. Verification and deployment readiness

- Add unit/integration tests for domain invariants and API tests for validation, errors, authorization, and transactions; add browser tests for critical flows.
- Run lint, typecheck, tests, and production build in CI; review additive migrations and verify restore procedures in an isolated environment.
- Complete environment, setup, testing, user, API, database, and deployment documentation from implemented behavior.
- Configure production secrets, HTTPS/cookie settings, backups, monitoring, and controlled migrations only after security and transaction gates pass.

**Release gate:** do not call the project production-ready while authentication, branch isolation, stock invariants, migration safety, tests, or recovery procedures remain incomplete.

## Delivery policy

Implement and verify one coherent capability at a time. Review and stage only its files, create a focused commit, and push to the verified `main` remote when checks pass. Never force-push, discard unrelated changes, commit secrets, or run destructive database commands.
