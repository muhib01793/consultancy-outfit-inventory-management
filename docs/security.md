# Authentication and security status

This document records implemented controls and unverified areas. It is not a penetration-test result or a claim that the system is production-ready.

## Implemented controls

- Auth.js Credentials authentication. Passwords are checked using bcryptjs; unknown-user authentication still performs a dummy-hash check.
- JWT sessions have an eight-hour maximum age. Session callbacks verify that the account is still active and that its `sessionVersion` matches, supporting revocation after password changes.
- Five consecutive failed attempts lock an active account for 15 minutes. Public authentication failures do not identify whether an account exists.
- Auth.js proxy protection covers application pages; API handlers perform their own authorization checks.
- `authorizeRequest` reloads the active user, roles, permissions, and direct location assignments from the database for protected API requests. `SUPER_ADMIN` is an explicit application-level bypass.
- User and role administration are Super Admin-only. System roles, including `SUPER_ADMIN`, cannot be edited through the role update endpoint.
- Branch and warehouse queries apply server-side location scopes. Inventory, purchasing, transfers, and reports further check the relevant warehouse/branch.
- Zod validates request bodies and query filters; raw SQL uses Prisma tagged parameters. CSV output neutralizes spreadsheet formula prefixes.
- Audit events are written for covered administrative, catalog, inventory, purchase, and transfer operations. Password values are not included in user audit details.
- User deactivation and password changes invalidate sessions through `isActive` and `sessionVersion`.

## Limitations and required verification

- Authentication, role matrix, branch isolation, session expiry/revocation, CRUD, and workflow behavior have not been integration-tested against a database. The QA database configuration is currently absent.
- The current lockout is account-based; no network/IP rate limiter is configured.
- The application has not had an independent security assessment. Production cookie/HTTPS behavior, deployment headers/CSP, database least-privilege access, monitoring, and recovery procedures require deployment-specific verification.
- Role administration accepts permission-code strings and upserts unknown codes. Unknown codes do not grant any API capability unless a handler checks that exact code, but permission catalog management is not a separate controlled UI.
- Damage status, currency, and editable setting semantics are not defined by the schema.
- Never run bootstrap, migrations, or tests using the repository's configured `consultancy_outfit` database. Follow the [QA database procedure](./qa-database.md).

## Permission enforcement

Client-side navigation is not a security boundary. Route handlers use named permissions and service/query filters; the `SUPER_ADMIN` exception is deliberate. Audit logs require both `audit.read` and Super Admin. User and role management endpoints enforce Super Admin directly. Notifications are always filtered by the authenticated user ID.

See the [API permission table](./api.md#authentication-and-authorization) for route requirements.
