# Deployment plan

## Status

Deployment is not configured. Select and validate the production hosting and PostgreSQL providers before release.

## Environments

Maintain separate local, test/preview, and production environments with isolated databases and credentials. Production secrets must be supplied by a secret manager or protected environment configuration, never committed to the repository.

## Release sequence

1. Run lint, type checks, unit/integration tests, and a production build in CI.
2. Review migration SQL and take a verified backup before applying production migrations.
3. Apply migrations as a controlled deployment step using a least-privilege migration identity.
4. Deploy the application with production environment variables and secure HTTPS/cookie settings.
5. Verify health/readiness, authentication, authorized branch access, and key workflows.
6. Monitor error rates, database health, and audit events; document rollback and recovery procedures.

## Readiness requirements

- Document provider, supported Node.js version, build/start commands, and environment variables after Phase 2 establishes the runtime.
- Configure database connection limits, backups, restore drills, monitoring, log retention, and alert ownership.
- Do not deploy until branch authorization and inventory transaction tests pass.
- Do not run automatic schema synchronization against production.
