# 02 — API contract (draft)

Base path `/api/v1`. JSON. Business errors: `{ "code": "STOCK_INSUFFICIENT", "message": "..." }`. Validation errors (422) use `{ message: string[], error, statusCode }`.
Money in cents (integers). Swagger served at `/docs`.

| Method | Path | Purpose | Success | Errors |
|--------|------|---------|---------|--------|
| GET | `/products` | List products with stock | 200 | — |
| GET | `/products/:id` | Product detail | 200 | 404 |
| POST | `/customers` | Upsert customer by email | 201 / 200 | 422 |
| POST | `/transactions` | Create PENDING transaction (product, qty, customer, delivery) | 201 | 404, 409 stock, 422 |
| GET | `/transactions/:id` | Read status (used for refresh recovery) | 200 | 404 |
| GET | `/payments/acceptance` | Fresh single-use acceptance tokens + document links (call once per payment attempt) | 200 | 502 |
| POST | `/transactions/:id/pay` | Pay with `{ cardToken, acceptanceToken, personalDataAuthToken, installments }` | 200 | 404, 409 not pending, 422, 502 provider |
| PATCH | `/transactions/:id/status` | Internal reconcile (provider status → local) — or via webhook only | 200 | 404, 409 |
| POST | `/webhooks/payment` | Provider event, signature-verified (events secret) | 200 | 401 |
| GET | `/deliveries/:id` | Delivery of a transaction | 200 | 404 |
| GET | `/health` | Liveness | 200 | — |

## Key payloads

`POST /transactions` request:
```json
{ "productId": "uuid", "quantity": 1,
  "customer": { "fullName": "...", "email": "...", "phone": "..." },
  "delivery": { "address": "...", "city": "...", "region": "...", "notes": "" } }
```
Response: `{ id, reference, status: "PENDING", productId, quantity, currency: "COP", amounts: { productCents, baseFeeCents, deliveryFeeCents, totalCents }, createdAt }`. Customer and address are not echoed back.

`POST /transactions/:id/pay` response: `{ id, status: "APPROVED|DECLINED|ERROR", providerTransactionId, deliveryId|null, stock }`.

## Validation rules

- `quantity` integer 1..stock, max per order configurable (`MAX_ORDER_QUANTITY`, default 10 → 422 `QUANTITY_LIMIT_EXCEEDED`; above stock → 409 `STOCK_INSUFFICIENT`).
- Strings are trimmed; email is lower-cased so one email maps to one customer.
- Email RFC-ish, phone Colombian (10 digits, starts with 3) — configurable.
- `pay` only when status PENDING; repeated call returns the stored result (idempotent, R15).
- `acceptanceToken`, `personalDataAuthToken` and `cardToken` non-empty; never logged. Acceptance tokens are single use.
- Reject unknown body fields (`forbidNonWhitelisted`).
- Transaction expires if PENDING > N minutes (stock never reserved while pending).

## State machine

`PENDING → APPROVED | DECLINED | ERROR`. No other transitions. Terminal states are immutable.
