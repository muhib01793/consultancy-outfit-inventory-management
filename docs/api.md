# API conventions

## Status

The API currently has resource handlers for categories, products, branches, and warehouses. These endpoints are not authenticated or branch-scoped and must not be exposed to untrusted networks. Inventory, authentication, transfer, supplier, purchase, user, notification, and reporting routes are not implemented.

## Design

Use Next.js Route Handlers under `/api`. Resource collections use plural nouns; workflow transitions use explicit action endpoints. The target policy is to authenticate the session, validate input with Zod, check permissions and branch scope on the server, and delegate business rules to an application service.

No current handler enforces authentication, authorization, or branch access. Keep the application on a trusted development network until those controls are implemented and covered by tests.

Implemented routes:

| Resource | Collection routes | Item routes | Notes |
|---|---|---|---|
| `/api/categories` | `GET`, `POST` | `GET`, `PATCH` | List accepts `search` (max 100 characters), `page` (1–100000), `limit` (1–100), and `isActive` (`true`/`false`); invalid query values return `400`. |
| `/api/products` | `GET`, `POST` | `GET`, `PATCH` | List accepts `search`, `page`, `limit`, `categoryId`, and `isActive`. Invalid active filters return `400`; invalid page/limit values currently fall back or clamp instead of consistently returning `400`. |
| `/api/branches` | `GET`, `POST` | `GET`, `PATCH` | List accepts `search`, `page`, `limit`, and `isActive`; invalid pagination or active filters return `400`. |
| `/api/warehouses` | `GET`, `POST` | `GET`, `PATCH` | List accepts `search`, `page`, `limit`, `branchId`, and `isActive`; invalid pagination or active filters return `400`. |

All four resources support updates through `PATCH`; `isActive` can be used to deactivate rather than delete. There are no `DELETE` handlers. These are API-only capabilities; management pages are not implemented.

Planned route families include:

- `/api/auth/*`
- `/api/brands`, `/api/units`
- `/api/inventory`
- `/api/transfers` and `/api/transfers/{id}/approve|reject|dispatch|receive`
- `/api/suppliers`, `/api/purchases`, `/api/goods-receipts`
- `/api/customers`, `/api/sales`, `/api/reports`

## Response shape

Current handlers wrap responses with `success`. List responses include `data` and `pagination`; single-resource responses include `data`; validation errors include `message` and `errors`. The following is a future normalized response convention, not the current response shape:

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

Planned list endpoints must support bounded pagination and documented filters. Once authorization is implemented, the server must apply branch scope before returning data; a `branchId` filter may narrow access but must never expand it. Sort fields must be allow-listed. Stock/financial mutations must accept an idempotency key and use transactional service logic.

## Documentation and tests

Publish OpenAPI documentation from the implemented schemas/routes. Add request/response, validation, authorization, branch-isolation, conflict, and transaction tests for each implemented operation.
