# API conventions

## Status

This document defines the initial API contract conventions. Routes are planned; the examples below do not claim that endpoints exist.

## Design

Use Next.js Route Handlers under `/api`. Resource collections use plural nouns; workflow transitions use explicit action endpoints. Each endpoint authenticates the session, validates input with Zod, checks permissions and branch scope on the server, and delegates business rules to an application service.

Planned route families include:

- `/api/auth/*`
- `/api/branches`
- `/api/products`, `/api/categories`, `/api/brands`, `/api/units`
- `/api/warehouses`, `/api/inventory`
- `/api/transfers` and `/api/transfers/{id}/approve|reject|dispatch|receive`
- `/api/suppliers`, `/api/purchases`, `/api/goods-receipts`
- `/api/customers`, `/api/sales`, `/api/reports`

## Response shape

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
