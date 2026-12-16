# 02 — API contract (draft)

Base path `/api/v1`. JSON. Business errors: `{ "code": "STOCK_INSUFFICIENT", "message": "..." }`. Validation errors (422) use `{ message: string[], error, statusCode }`.
Money in cents (integers). Swagger UI at `/docs`, OpenAPI JSON at `/docs-json` (importable into Postman). Request schemas come from the DTOs through the Nest Swagger build plugin; response schemas live in `swagger-schemas.ts` and a test fails if a presenter drifts from them.

| Method | Path | Purpose | Success | Errors |
|--------|------|---------|---------|--------|
| GET | `/products` | List products with stock | 200 | — |
| GET | `/products/:id` | Product detail | 200 | 404 |
| POST | `/customers` | Create a customer, or find the one with that email (never modifies an existing one) | 201 / 200 | 422 |
| POST | `/transactions` | Create PENDING transaction (product, qty, customer, delivery) | 201 | 404, 409 stock, 422 |
| GET | `/transactions/:id` | Read status (used for refresh recovery) | 200 | 404 |
| GET | `/payments/acceptance` | Fresh single-use acceptance tokens + document links (call once per payment attempt) | 200 | 502 |
| POST | `/transactions/:id/pay` | Pay with `{ cardToken, acceptanceToken, personalDataAuthToken, installments }` | 200 | 404, 409 not pending, 422, 502 provider |
| POST | `/webhooks/payment` | Provider event, signature-verified (events secret) | 200 | 401, 422 |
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

`POST /transactions/:id/pay` body: `{ cardToken, acceptanceToken, personalDataAuthToken, installments? }` (`installments` 1-36, default 1; unknown fields rejected with 422).
Response: the transaction fields above plus `deliveryId` (set only when `APPROVED`).

- **200**: final answer (`APPROVED`, `DECLINED` or `ERROR`).
- **202**: the provider has not settled within the polling window; status stays `PENDING`. The client re-reads `GET /transactions/:id` (or calls pay again, which resumes polling and never charges twice).
- **Idempotent**: paying a finished transaction returns the stored result without calling the provider. Concurrent calls are serialized by an atomic claim; the loser gets `409 PAYMENT_IN_PROGRESS` and should retry.
- **409 STOCK_INSUFFICIENT**: checked before charging, so the customer is never charged for an item that is gone. If the stock disappears between charge and approval, the transaction is stored as `ERROR` with `failureReason = STOCK_UNAVAILABLE_AFTER_PAYMENT` (never oversells; needs a manual refund).
- **422 PAYMENT_REJECTED** (provider validation, e.g. an already used acceptance token) and **502 PAYMENT_PROVIDER_UNAVAILABLE** leave the transaction `PENDING` and retryable with fresh tokens.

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

## Webhook `POST /webhooks/payment`

Reconciles transactions the synchronous flow left `PENDING` (and corrects nothing else: a final transaction is never changed).

- Public endpoint, authenticated only by the event checksum: `sha256(values of signature.properties from data, in the listed order + timestamp + events secret)`, uppercase hex, compared in constant time against `signature.checksum` and, when sent, the `X-Event-Checksum` header. The property list is read from each event, never hard coded.
- `401 EVENT_SIGNATURE_INVALID` bad or missing checksum; `422 EVENT_MALFORMED` unusable body. Nothing is written in either case.
- A verified event is always answered `200 { "received": true }`, even when ignored (not final, unknown reference, other event type, amount different from what we charged), because the provider retries anything that is not a 200.
- The transaction is matched by `reference` (the event can arrive before the provider id is stored). Approval, stock decrement and delivery use the same code as the pay endpoint, so whichever arrives second finds the work done.
- `VOIDED` and unknown statuses map to `ERROR` and, like every event, cannot change a transaction that is already final.

## Rate limiting

Every route: 100 requests/minute per client. Tighter per route: `POST /transactions/:id/pay` 10, `GET /payments/acceptance` 20, `POST /transactions` 30. Over the limit: `429`. Behind a load balancer set `TRUST_PROXY_HOPS` to the number of proxies so the limit is per real client; with the default `0`, `X-Forwarded-For` is ignored so it cannot be spoofed.
