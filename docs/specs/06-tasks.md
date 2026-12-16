# 06 — Task roadmap

Each task = one feature branch + PR. Tick only after `/verify-task` passes. Specs: `R#` in `00-requirements.md`.

## Phase 0 — Foundations
- [x] T0.1 `chore/repo-setup` — git init (repo name WITHOUT the provider's brand), monorepo folders, lint/prettier, README skeleton. (R24, R25)
- [x] T0.2 `chore/backend-scaffold` — Nest + Prisma + docker-compose Postgres + Jest + helmet/CORS/validation pipe. (R14, R17)
- [x] T0.3 `chore/frontend-scaffold` — Vite React TS + Redux Toolkit + redux-persist + Jest/Testing Library. (R19)

## Phase 1 — Backend
- [x] T1.1 `feat/domain-core` — Money, Result/ROP helpers, Transaction state machine, fee calculation. Tests first. (R17, R18, R13)
- [x] T1.2 `feat/products` — schema, migration, seed, `GET /products(/:id)`. (R1, R12)
- [x] T1.3 `feat/customers-transactions` — create PENDING (stock check, server amounts), `GET /transactions/:id`. (R6, R13)
- [x] T1.4 `feat/payment-gateway` — provider adapter (acceptance token, charge, poll), signature, fake for tests. (R7, R14)
- [x] T1.5 `feat/pay-transaction` — pay use case: idempotent, finalize (update tx, create delivery, atomic stock). (R8, R15)
- [x] T1.6 `feat/webhook-and-hardening` — webhook verify, rate limit, error mapping, Swagger. (R16, R22)
- [x] T1.7 `test/backend-coverage` — reach > 80 % and record numbers. (R20)

## Phase 2 — Frontend
- [x] T2.1 `feat/product-page` — list, stock, responsive grid, lazy images. (R1, R21)
- [x] T2.2 `feat/card-delivery-modal` — validation, brand logos, masks, a11y. (R2, R3, R4)
- [x] T2.3 `feat/summary-backdrop` — amounts, Pay button. (R5)
- [ ] T2.4 `feat/payment-flow` — acceptance checkboxes, tokenize, pay (the tx already exists from T2.3), loading/error states, double-click guard. (R6-R9)
- [ ] T2.5 `feat/result-and-persistence` — result screen, redirect, refresh recovery. (R9, R10, R11)
- [ ] T2.6 `test/frontend-coverage` — reach > 80 %, record numbers. (R20)

## Phase 3 — Delivery
- [ ] T3.1 `chore/docker` — Dockerfiles for backend, frontend build. (R23)
- [ ] T3.2 `infra/aws` — IaC: S3 + CloudFront, backend host, RDS, env secrets (decision D6). (R23, R22)
- [ ] T3.3 `chore/ci` — GitHub Actions: lint, test, coverage, deploy. (R25)
- [ ] T3.4 `docs/readme` — setup, ER diagram, API/Swagger link, coverage results, deployed URLs. (R24, R16)
- [ ] T3.5 `chore/final-audit` — Mozilla Observatory, cross-browser, 375×667 check, secret scan, no brand word. (R21, R22)

## Suggested order

T0.1 → T0.2 → T1.1 → T1.2 → T1.3 → T1.4 → T1.5 → T0.3 → T2.x → T1.6/T1.7 → T3.x.
Deploy a thin vertical slice early (after T1.2 + T2.1) so infra surprises show up before the deadline.
