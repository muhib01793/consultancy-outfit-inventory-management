# Security policy

## Security status

This is the intended baseline, not a claim that controls have been implemented or independently assessed. Security-sensitive features require tests before release.

## Identity and sessions

- Use Auth.js or a reviewed identity provider; persist sessions securely and use HTTPS-only, `HttpOnly`, appropriately `SameSite` cookies in production.
- If local passwords are supported, hash with a modern adaptive password-hashing algorithm via a maintained library. Never store or log plaintext passwords.
- Invitation and reset links must be random, single-use, short-lived, and stored as hashes.
- Rate-limit login, password reset, and other abuse-prone endpoints. Avoid account enumeration in public responses.

## Authorization and branch isolation

- Apply permission checks on every protected server action, Route Handler, and service entry point.
- Resolve effective permissions server-side. Do not trust role names, branch identifiers, or permission claims from request bodies or client state.
- Scope every branch-owned query and mutation to authorized branch IDs; verify resource ownership after resolving IDs.
- Company-wide access is an explicit permission, not a special case inferred from a role label.
- Add negative tests proving a user assigned to one branch cannot read or mutate another branch's records.

## Data and application protections

- Validate all external input; use Prisma parameterized queries and avoid unsafe raw SQL.
- Keep secrets in deployment environment/secret storage. Commit placeholder-only `.env.example`; exclude `.env*` secrets from Git.
- Apply CSRF protections appropriate to cookie-authenticated mutations, output encoding, restrictive content security policy, and secure headers.
- File upload support must validate size, detected content type, storage policy, and access controls before being enabled.
- Return generic external errors; log sanitized diagnostic detail with request correlation IDs.
- Protect audit history against application-level editing/deletion and restrict read access.

## Operations

- Use least-privilege database credentials, encrypted transport, encrypted backups, dependency updates, and documented restore tests.
- Define retention, privacy, breach response, and jurisdiction-specific legal obligations before production deployment.
- Run dependency, static analysis, and security checks in CI. Review migrations and permission changes.
