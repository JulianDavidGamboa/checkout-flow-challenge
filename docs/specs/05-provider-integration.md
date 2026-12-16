# 05 — Payment provider integration (sandbox)

Verified against the provider docs and by calling the UAT sandbox with the brief's keys (T1.4).
Base URL comes from `PAYMENT_API_URL`; keys only from env.

## Verified flow

1. **Acceptance tokens** — `GET /merchants/info` with header `x-merchant-public-key: <public key>`.
   Returns TWO pre-signed tokens, each with a `permalink` (PDF the user must read):
   `data.presigned_acceptance` (END_USER_POLICY) and `data.presigned_personal_data_auth` (PERSONAL_DATA_AUTH).
   - The user must explicitly accept both (two checkboxes with the links).
   - **Each token is single use**: reusing one returns 422 "acceptance token already used".
     Fetch a fresh pair for every payment attempt (also after a failed attempt or a refresh).
   - The old `GET /merchants/:key` form is deprecated; do not use it.
2. **Card token** — `POST /tokens/cards`, `Authorization: Bearer <public key>`, **from the browser**.
   Simple body: `{ number, cvc, exp_month: "08", exp_year: "30", card_holder }` → `201 data.id` (card token).
   An encrypted variant (JWE, `GET /tokens/keys/tokenization`) is the provider's default recommendation.
   **Decision (T2.4): simple tokenization.** The browser already sends the card straight to the provider over
   TLS with the public key, so our backend never sees it either way; JWE would add a crypto dependency and a
   key fetch without changing who can read the card. Revisit if the provider makes JWE mandatory.
   In sandbox only the test cards below are accepted (422 otherwise).
3. **Create transaction** — `POST /transactions`, `Authorization: Bearer <private key>` (backend only).
   Body: `acceptance_token`, `accept_personal_auth`, `amount_in_cents`, `currency: "COP"`, `customer_email`,
   `reference` (unique), `signature`, `payment_method: { type: "CARD", token, installments }`.
   Responds `201` with `status: "PENDING"`.
4. **Signature** — `sha256(reference + amount_in_cents + currency + integrity_secret)`, hex, in that order.
5. **Final status** — `GET /transactions/:id` with the private key (public key / unauthenticated no longer works).
   Sandbox settles in about 2 seconds: `PENDING → APPROVED | DECLINED | ERROR`. `VOIDED` also exists.
6. Webhook `transaction.updated` reconciles transactions the polling window left `PENDING` (T1.6).
   Checksum: `sha256(values of signature.properties from data + timestamp + events secret)`, uppercase hex; also sent in the
   `X-Event-Checksum` header. The published example checksum (`3476DDA5...`) does **not** match its own documented inputs
   (an independent SHA-256 gives `5A18EC5E...`), so it is not used as a test vector. The events secret is different from
   the keys and the integrity secret. The provider retries up to 3 times in 24 h for any non-200 answer.

## Sandbox test data

| Card                  | Final status |
| --------------------- | ------------ |
| `4242 4242 4242 4242` | APPROVED     |
| `4111 1111 1111 1111` | DECLINED     |
| any other             | rejected at tokenization (422) |

Any future expiry and any 3 digit CVC.

## Provider errors observed

Shape: `{ "error": { "type": "...", "messages": { field: [ "text" ] } } }`

| Case                       | HTTP | Type                      |
| -------------------------- | ---- | ------------------------- |
| Duplicate `reference`      | 422  | INPUT_VALIDATION_ERROR    |
| Invalid `signature`        | 422  | INPUT_VALIDATION_ERROR    |
| Acceptance token reused    | 422  | INPUT_VALIDATION_ERROR    |
| Amount below 1,500 COP     | 422  | INPUT_VALIDATION_ERROR    |
| Invalid / foreign key      | 401  | INVALID_ACCESS_TOKEN (`reason`) |

## Adapter contract (port `PaymentGateway`)

```
getAcceptanceTokens(): Result<AcceptanceTokens, GatewayError>
charge(request): Result<ProviderTransaction, GatewayError>
getTransaction(id): Result<ProviderTransaction, GatewayError>
```

`GatewayError.kind`: `VALIDATION` (provider rejected the input, not retryable), `AUTH` (our keys are wrong),
`NOT_FOUND`, `UNAVAILABLE` (network, timeout, 5xx).

- Timeout on every call. `charge` is **never retried automatically** (a retry could double charge);
  idempotent GETs retry on `UNAVAILABLE`.
- Provider status → domain: `APPROVED`, `DECLINED`, `ERROR` map 1:1; `VOIDED` and unknown values map to `ERROR`.
- Polling lives in the application layer (`awaitFinalStatus`): bounded attempts; if still `PENDING`, leave the
  transaction PENDING and let the webhook reconcile.
- Never log card tokens, keys or the integrity secret.
- Unit tests use a fake gateway; the adapter is tested with a scripted `fetch`.
