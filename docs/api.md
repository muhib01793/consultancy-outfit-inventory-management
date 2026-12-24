# API conventions

## Status

This document defines the initial API conventions. Category routes are implemented; other listed routes may still be planned or in progress.

## Design

Use Next.js Route Handlers under `/api`. Resource collections use plural nouns; workflow transitions use explicit action endpoints. The target policy is to authenticate the session, validate input with Zod, check permissions and branch scope on the server, and delegate business rules to an application service.

The current category handlers do not yet enforce authentication or branch authorization. Do not expose them or the application to untrusted networks until those controls are implemented.

Implemented category routes:

- `GET /api/categories` — optional `search` (up to 100 characters), `page` (default 1, range 1–100000), `limit` (default 20, range 1–100), and `isActive` (`true` or `false`). Invalid query parameters return `400`.
- `POST /api/categories`
- `GET /api/categories/{id}`
- `PATCH /api/categories/{id}`

Other planned route families include:

- `/api/auth/*`
- `/api/branches`
- `/api/products`, `/api/brands`, `/api/units`
- `/api/warehouses`, `/api/inventory`
- `/api/transfers` and `/api/transfers/{id}/approve|reject|dispatch|receive`
- `/api/suppliers`, `/api/purchases`, `/api/goods-receipts`
- `/api/customers`, `/api/sales`, `/api/reports`

## Response shape

The following is the target response convention. Current category routes wrap responses with `success`; list responses include `data` and `pagination`, while validation errors include `message` and `errors`.

Successful single-resource response:

```json
{ "data": { "id": "resource-id" } }
```

Successful collection response:

```json
{
  "data": [],
  "meta": { "page": 1, "pageSize": 25, "total": 0 }
}
```

Error response:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "The request is invalid.",
    "details": []
  }
}
```

Never return stack traces, secrets, or authorization details that disclose inaccessible resources. Use standard HTTP status codes: `200`/`201` for success, `400` for malformed input, `401` for unauthenticated, `403` for forbidden, `404` for inaccessible or missing resource as appropriate, `409` for state/conflict/idempotency conflicts, and `500` for unexpected failures.

## Query rules

List endpoints support bounded pagination and documented filters. The server applies branch authorization constraints before returning data; a `branchId` filter can narrow access but cannot expand it. Sort fields are allow-listed. Mutating stock/financial operations accept an idempotency key and use transactional service logic.

## Documentation and tests

Publish OpenAPI documentation from the implemented schemas/routes. Add request/response, validation, authorization, branch-isolation, conflict, and transaction tests for each implemented operation.
