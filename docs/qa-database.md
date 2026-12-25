# QA database setup and safety

## Current status

`.env.qa` is present in the workspace (untracked by Git via `.env*`) and configured for `localhost:5432/consultancy_outfit_qa` with `AUTH_SECRET`. However, live connection verification failed with `password authentication failed for user "support_user"`. No QA migrations, bootstrap, or database-backed tests have been executed against `consultancy_outfit_qa`, and the original `consultancy_outfit` database remains untouched.

To run the QA integration suite once PostgreSQL credentials are fixed:

```powershell
npm run test:qa
```

`scripts/run-qa-tests.mjs` loads `.env.qa` explicitly, verifies `DATABASE_URL` and `SELECT current_database()` both equal `consultancy_outfit_qa`, and refuses to run otherwise.

## Provisioning requirements

Ask the database administrator to provision a separate PostgreSQL database and dedicated QA credentials. The database name must be exactly `consultancy_outfit_qa`. Obtain the expected QA host and port from the administrator independently; do not infer them from `.env`, `.env.example`, or the production connection.

Create an untracked `.env.qa` (the `.env*` ignore rule excludes it) containing a dotenv `DATABASE_URL` that points to the QA host, port, and database. Do not commit the file or share its contents. Do not copy the default `.env` URL.

## Verify before any database command

In PowerShell, parse the QA URL without printing credentials and check its database, host, and port against the administrator-provided QA connection details:

```powershell
$line = Get-Content .env.qa | Where-Object { $_ -match '^\s*DATABASE_URL\s*=' } | Select-Object -First 1
if (-not $line) { throw "DATABASE_URL is missing from .env.qa" }
$qaUrl = ($line -replace '^\s*DATABASE_URL\s*=\s*', '').Trim().Trim('"').Trim("'")
$uri = [Uri]$qaUrl
$database = [Uri]::UnescapeDataString($uri.AbsolutePath.TrimStart('/'))
if ($database -ne 'consultancy_outfit_qa') { throw "Refusing database operation: target is not consultancy_outfit_qa" }
Write-Output ("Configured QA target: {0}:{1}/{2}" -f $uri.Host, $uri.Port, $database)
```

Stop unless the printed host and port also match the independently provisioned QA target. Never print `$qaUrl` or the full environment file.

After verification, in the **same PowerShell process**, set the process-only variable and check migration status:

```powershell
$env:DATABASE_URL = $qaUrl
npx prisma migrate status
Remove-Item Env:DATABASE_URL
```

Only after reviewing the verified QA target and migration status may a QA migration or database integration test be run. Use `npx prisma migrate deploy` for reviewed migrations in QA. Do not use `prisma migrate reset`; do not drop, truncate, or delete existing records.

`.env.qa` is not auto-loaded by the current Prisma config; set `DATABASE_URL` explicitly as above. Unit tests (`npm test`) are database-free and can run without QA configuration.
