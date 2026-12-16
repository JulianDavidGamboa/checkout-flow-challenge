# 01 — Architecture

## Stack

| Layer | Choice | Why |
|-------|--------|-----|
| Frontend | React 18 + Vite + TypeScript + Redux Toolkit + redux-persist | Mandatory Redux; persist = refresh resilience |
| Styling | CSS Modules + flex/grid (no heavy framework) | CSS skills bonus, small bundle |
| Backend | NestJS + TypeScript | Allowed; DI fits ports/adapters |
| DB | PostgreSQL + Prisma | Recommended DB; typed, easy seed/migrations |
| Tests | Jest (+ Testing Library, supertest) | Brief demands Jest |
| Infra | Docker, Terraform/CDK, AWS | Deploy rubric |

## Backend layers (dependency rule: inward only)

```
presentation  (Nest controllers, DTOs, filters)      → calls use cases only
application   (use cases, ports, Result/ROP)         → depends on domain
domain        (entities, value objects, rules)       → depends on nothing
infrastructure(Prisma repos, provider HTTP adapter)  → implements ports
```

Folder sketch:

```
backend/src/
  domain/        shared/ (Result/ROP, DomainError), money, pricing, transaction (state machine), ...
  application/
    ports/       ProductRepository, TransactionRepository, PaymentGateway, UnitOfWork, Clock
    use-cases/   list-products, create-transaction, pay-transaction, get-transaction, ...
    shared/      (reserved for cross-use-case helpers)
  infrastructure/ prisma/, payment/payment-gateway.adapter.ts, config/
  presentation/  http/ controllers, dto, filters, guards
```

### ROP

`Result<T, E> = Ok<T> | Err<E>`. Use cases are pipelines of small steps
(`validateInput → loadProduct → checkStock → computeAmounts → persistPending`). Domain/business failures are
`Err` values mapped to HTTP codes in ONE place (exception filter / mapper). No `throw` for business rules.

## Frontend

```
frontend/src/
  app/store.ts, app/hooks.ts
  features/{products,checkout,transaction}/  slice, thunks, selectors, components
  pages/   ProductPage, CheckoutModal, SummaryBackdrop, ResultPage
  shared/  ui, api client, validators (luhn, expiry), card-brand
```

Flux: UI dispatches action → thunk calls API → reducer updates → selectors feed UI. Steps stored in
`checkout.step` (`PRODUCT | CARD_DELIVERY | SUMMARY | RESULT`).

## Decisions

| # | Decision | Status |
|---|----------|--------|
| D1 | Card is tokenized **in the browser** with the provider public key; backend receives only the token | proposed (reason: PAN never reaches us, minimal PCI scope) |
| D2 | Amounts computed **only on the server**; client totals are display-only | proposed |
| D3 | Stock is decremented only on APPROVED, atomically (`UPDATE ... WHERE stock >= qty`); stock re-checked at PENDING creation | proposed |
| D4 | Provider status resolved by polling `GET /transactions/{id}` (bounded) + optional webhook as reconciliation | proposed |
| D5 | Persist non-sensitive progress (step, delivery form, transactionId, card token metadata) via redux-persist; never PAN/CVC | proposed |
| D6 | AWS: frontend S3 + CloudFront (HTTPS); backend container on ECS Fargate or EC2 free tier + RDS Postgres (private subnet, TLS verified with the RDS CA bundle, `migrate deploy` on release) | **open** for the backend host (Lambda would additionally need RDS Proxy for connection pooling) |
| D7 | Fees: base fee and delivery fee are config values, flat | proposed |

## Environment variables (a git-ignored `.env.example` could not be created by the tool; keep this table in sync)

Backend: `PORT`, `DATABASE_URL`, `DATABASE_SSL`, `DATABASE_SSL_CA_PATH`, `DATABASE_POOL_MAX`, `CORS_ORIGINS`, `PAYMENT_API_URL`, `PAYMENT_PUBLIC_KEY`, `PAYMENT_PRIVATE_KEY`,
`PAYMENT_EVENTS_SECRET`, `PAYMENT_INTEGRITY_SECRET`, `BASE_FEE_CENTS`, `DELIVERY_FEE_CENTS`.
Frontend (Vite): `VITE_API_URL`, `VITE_PAYMENT_API_URL`, `VITE_PAYMENT_PUBLIC_KEY`.
Sandbox values come from the brief; they must never be committed (public repo).
