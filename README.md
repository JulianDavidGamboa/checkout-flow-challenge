# Checkout Flow Challenge

Card-payment checkout in 5 steps: product → card & delivery → summary → result → product.
React + Redux frontend, NestJS (hexagonal, ROP) backend, PostgreSQL. Payments run against the
provider's sandbox only.

> Work in progress. Sections below are filled in as each roadmap task lands.

## Live demo

- App: _TBD_
- API: _TBD_
- API docs (Swagger): _TBD_

## Tech stack

| Layer    | Technology                                       |
| -------- | ------------------------------------------------ |
| Frontend | React, Vite, TypeScript, Redux Toolkit           |
| Backend  | NestJS, TypeScript, Prisma                       |
| Database | PostgreSQL                                       |
| Tests    | Jest, Testing Library, supertest                 |
| Infra    | Docker, AWS (S3 + CloudFront, backend host, RDS) |

## Repository layout

```
backend/    NestJS API (domain / application / infrastructure / presentation)
frontend/   React SPA
infra/      Infrastructure as code
docs/specs/ Requirements, architecture, API contract, data model, roadmap
```

## Getting started

### Backend

Requirements: Node 20+, Docker.

```bash
docker compose up -d db          # PostgreSQL 16 on localhost:5432
cd backend
npm install                      # also generates the Prisma client
# Create backend/.env with the variables below
npm run db:migrate               # apply migrations
npm run db:seed                  # seed dummy products (idempotent)
npm run start:dev                # http://localhost:3000/api/v1/health
npm run test:cov                 # unit tests + coverage (threshold: 80%)
```

| Variable                   | Example                                                  | Notes                                                                                                 |
| -------------------------- | -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`             | `postgresql://postgres:postgres@localhost:5432/checkout` | required                                                                                              |
| `CORS_ORIGINS`             | `http://localhost:5173`                                  | comma separated, required                                                                             |
| `PORT`                     | `3000`                                                   | optional                                                                                              |
| `NODE_ENV`                 | `development`                                            | `development\|test\|production`                                                                       |
| `TRUST_PROXY_HOPS`         | `1` behind one load balancer                             | optional (default `0`). Makes rate limits per real client; leave `0` when the API is exposed directly |
| `PAYMENT_API_URL`          | provider sandbox base URL                                | required                                                                                              |
| `PAYMENT_PUBLIC_KEY`       | `pub_...`                                                | required (acceptance tokens)                                                                          |
| `PAYMENT_PRIVATE_KEY`      | `prv_...`                                                | required, server only (charges, status reads)                                                         |
| `PAYMENT_INTEGRITY_SECRET` | `..._integrity_...`                                      | required, server only (transaction signature)                                                         |
| `PAYMENT_EVENTS_SECRET`    | `..._events_...`                                         | required, server only (verifies provider events)                                                      |
| `PAYMENT_TIMEOUT_MS`       | `10000`                                                  | optional, per provider call                                                                           |
| `PAYMENT_POLL_ATTEMPTS`    | `8`                                                      | optional, status reads after a charge before answering `PENDING`                                      |
| `PAYMENT_POLL_INTERVAL_MS` | `1000`                                                   | optional, wait between status reads                                                                   |
| `PAYMENT_CLAIM_TTL_MS`     | `60000`                                                  | optional, a payment claim older than this is considered abandoned                                     |

The API refuses to start if the environment is invalid.

### Payment provider (sandbox)

The adapter has been verified against the provider sandbox with the test cards (`4242...` approved,
`4111...` declined). To re-run that check with your own keys:

```bash
cd backend && npm run build
PAYMENT_API_URL=... PAYMENT_PUBLIC_KEY=... PAYMENT_PRIVATE_KEY=... PAYMENT_INTEGRITY_SECRET=... \
  npm run smoke:payment
```

### Database in AWS (RDS)

- `DATABASE_SSL=verify` with `DATABASE_SSL_CA_PATH` pointing to the RDS CA bundle. Node does not trust
  the RDS certificate authority by default, so `sslmode=require` in the URL would fail. SSL URL
  parameters are ignored on purpose: `DATABASE_SSL` is the single switch.
- Size `DATABASE_POOL_MAX` against the instance limit (instances x pool must stay below RDS
  `max_connections`).
- Production migrations: `npm run db:migrate:deploy` (never `migrate dev`). First-time data:
  `npm run build && npm run db:seed:prod` (compiled seed, no `ts-node` needed).
- Provide `DATABASE_URL` from a secret store, and keep RDS in a private subnet reachable only from
  the backend security group.

### Frontend

```bash
cd frontend
npm install
# Optional frontend/.env: VITE_API_URL, VITE_PAYMENT_API_URL, VITE_PAYMENT_PUBLIC_KEY
npm run dev                      # http://localhost:5173
npm run test:cov                 # Jest + Testing Library (threshold: 80%)
npm run build
```

Checkout progress (step, delivery draft, transaction id) is persisted with `redux-persist` through an
explicit whitelist, so a refresh restores it. Card data is never stored.

## Data model

_TBD — ER diagram added with the schema task._

## API

Base path `/api/v1`. Swagger link is added with the API hardening task.

| Method | Path                    | Description                                                                                                                     |
| ------ | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/health`               | Liveness                                                                                                                        |
| GET    | `/products`             | List products with stock                                                                                                        |
| GET    | `/products/:id`         | Product detail (404 / 400 on bad id)                                                                                            |
| POST   | `/customers`            | Upsert customer by email (201 new, 200 existing)                                                                                |
| POST   | `/transactions`         | Create a PENDING transaction; amounts are computed server-side (409 no stock, 422 invalid)                                      |
| GET    | `/transactions/:id`     | Transaction status and amounts (404 / 400)                                                                                      |
| GET    | `/payments/acceptance`  | Fresh single-use acceptance tokens and document links (502 if the provider is down)                                             |
| POST   | `/webhooks/payment`     | Provider event. Signature-verified; always 200 for a valid event, 401 bad signature, 422 malformed                              |
| POST   | `/transactions/:id/pay` | Charge a card token. Idempotent. 200 final status, 202 still `PENDING`, 409 no stock, 422 provider rejection, 502 provider down |

## API documentation

With the API running: interactive Swagger UI at `http://localhost:3000/docs` and the raw OpenAPI document at
`http://localhost:3000/docs-json` (import that URL into Postman or Insomnia to get a ready collection).

## Languages and accessibility

The storefront is available in **English and Spanish**: a switcher in the header, remembered between visits, defaulting
to the browser language. Texts that come from the server are translated by error code.

Accessibility work targets WCAG 2.2 AA: full keyboard use with a skip link and a focus trap in dialogs, landmarks and a
tab title that names each step, form errors tied to their fields, the payment outcome announced to screen readers,
status never conveyed by colour alone, contrast of at least 6:1, and `prefers-reduced-motion` respected. `jest-axe`
checks every screen in both languages. The app has no audio, video or voice input. Details in
`docs/specs/04-frontend-flow.md`.

## Test coverage

| Package  | Statements | Branches | Functions | Lines   |
| -------- | ---------- | -------- | --------- | ------- |
| backend  | 98.40 %    | 89.34 %  | 98.34 %   | 98.94 % |
| frontend | 98.55 %    | 95.31 %  | 97.72 %   | 99.31 % |

Backend: 276 tests in 34 suites (`cd backend && npm run test:cov`, Jest fails below 80 % on any metric).
Frontend: 318 tests in 27 suites (`cd frontend && npm run test:cov`, same 80 % threshold).
Backend measured after T1.6, frontend after the languages and accessibility work.

Not counted in the backend figures: `main.ts`, Nest `*.module.ts` wiring, `PrismaService`, the seed script, the manual
sandbox smoke script, the generated Prisma client and test helpers.
Not counted in the frontend figures: `main.tsx`, the `import.meta.env` reader (`shared/config/env.ts`), type
declarations and test helpers. Frontend tests drive the screens through the public interface (Testing Library) with
the network replaced by fakes; card data is checked to never reach the store or storage.

**Database integration tests.** The unit tests mock Prisma, so they cannot prove the guarantees that live in SQL.
`npm run test:int` runs `backend/test/integration` against a real PostgreSQL (migrated, `DATABASE_URL` set) and checks
that only one of many concurrent requests wins the payment claim, that two approvals racing for the last unit never
oversell and the loser rolls back completely, and that a final transaction is never overwritten. It is not part of
`npm test` because it needs a database; the CI task runs it against a Postgres service.

## Security notes

- Card data is tokenized in the browser; the API never receives or stores card numbers or CVC.
- Secrets are provided through environment variables only.
