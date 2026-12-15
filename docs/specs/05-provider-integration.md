# 05 — Payment provider integration (sandbox)

Docs to confirm before coding: the provider quick-start and environments/keys pages (URLs in the local brief; not repeated here).
Base URL (sandbox): taken from env `PAYMENT_API_URL`. Keys come from the brief, loaded via env only.

## Expected flow (verify each call against the docs; do not trust this from memory)

1. `GET /merchants/{public_key}` → `acceptance_token` (user must accept terms; show link in UI).
2. `POST /tokens/cards` (public key, **from browser**) → card token. Body: number, cvc, exp_month, exp_year, card_holder.
3. Backend: `POST /transactions` (private key as Bearer) with
   `amount_in_cents, currency, customer_email, reference, acceptance_token, payment_method {type: CARD, token, installments}, signature`.
4. `signature` = SHA256 of `reference + amount_in_cents + currency + integrity_secret` (confirm exact order in docs).
5. Poll `GET /transactions/{id}` until `APPROVED | DECLINED | ERROR | VOIDED` (bounded retries + timeout).
6. Optional: webhook with events secret to reconcile; verify checksum.

## Adapter contract (port `PaymentGateway`)

```
getAcceptanceToken(): Result<AcceptanceToken, GatewayError>
charge(input): Result<ProviderTransaction, GatewayError>
getTransaction(id): Result<ProviderTransaction, GatewayError>
```

Timeouts, retry on network errors only (never on a definitive decline), map provider errors to domain errors.
Unit tests use a fake gateway; one optional manual/e2e script hits the sandbox.
