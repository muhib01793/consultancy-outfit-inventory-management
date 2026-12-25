# Remaining implementation roadmap

Phase 1 and Phase 2 UI redesign work is accepted. Phase 3 implementation has advanced, but database and end-to-end verification is still incomplete. Work should proceed in small milestones and preserve the existing database.

## 1. Complete static API review

- Finish a route-by-route pass for authentication, permission checks, path/query/body validation, location scope, error handling, and sensitive response fields.
- Fix only actionable findings and add focused database-free tests where appropriate.
- Keep APIs and UI behavior aligned; do not infer missing business rules.

## 2. Establish isolated QA testing

- Obtain a dedicated PostgreSQL QA database named `consultancy_outfit_qa`, QA credentials, and independently confirmed host/port.
- Create the ignored `.env.qa`; never copy the configured `consultancy_outfit` URL.
- Verify the target before migration status or any database test. See [QA setup](./docs/qa-database.md).
- Add an integration harness that refuses to execute unless it confirms the verified QA target; do not reset or delete pre-existing data.

## 3. Test critical workflows against QA

Cover create/read/update/deactivate and invalid/unauthorized behavior for catalog, branch/warehouse, supplier, user, and role APIs; login/logout/session expiration/revocation; and role/location isolation.

Verify opening stock, receipt, issue, adjustment, transfer dispatch/receipt, returns, damage, reconciliation, movement history, purchase receiving, report filters/exports, audit records, and notification read state. Check balances mathematically after each operation and test duplicate/conflicting requests.

## 4. Resolve only defined product gaps

- Do not add editable settings until specific keys, types, ownership, permissions, and behavior are agreed.
- Preserve the current report caveats: purchase values have no currency; damages have no status.
- Do not add sales or other unrequested modules as part of Phase 3.

## 5. Final quality and release gates

- Run unit tests, typecheck, lint, build, Prisma validation, and QA migration status.
- Add database integration and browser tests for critical flows; report unavailable checks explicitly.
- Review deployment, secret management, backups, monitoring, least-privilege DB access, and restore procedure before production use.
- Never run reset/drop/truncate/delete operations. Never run migrations or database tests against `consultancy_outfit`.

The project is not production-ready until QA-backed authorization, data isolation, stock/purchase/transfer invariants, and operational recovery have been verified.
