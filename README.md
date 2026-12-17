# Checkout Flow Challenge

[![CI](https://github.com/JulianDavidGamboa/checkout-flow-challenge/actions/workflows/ci.yml/badge.svg)](https://github.com/JulianDavidGamboa/checkout-flow-challenge/actions/workflows/ci.yml)
![React](https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=white)
![Redux Toolkit](https://img.shields.io/badge/Redux_Toolkit-state-764abc?logo=redux&logoColor=white)
![NestJS](https://img.shields.io/badge/NestJS-11-e0234e?logo=nestjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169e1?logo=postgresql&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-7-2d3748?logo=prisma&logoColor=white)
![Tests](https://img.shields.io/badge/tests-633_passing-brightgreen?logo=jest&logoColor=white)
![Backend coverage](https://img.shields.io/badge/backend_coverage-98%25-brightgreen)
![Frontend coverage](https://img.shields.io/badge/frontend_coverage-98%25-brightgreen)
![Accessibility](https://img.shields.io/badge/a11y-WCAG_2.2_AA-blue)
![Languages](https://img.shields.io/badge/i18n-EN_%7C_ES-orange)
[![OWASP Top 10](https://img.shields.io/badge/OWASP_Top_10-reviewed_%C2%B7_3_fixed-success)](docs/security/owasp-review.md)
![Hexagonal](https://img.shields.io/badge/architecture-hexagonal-informational)
![ROP](https://img.shields.io/badge/use_cases-ROP-informational)

Card-payment checkout in 5 steps: product → card & delivery → summary → result → product.
React + Redux frontend, NestJS (hexagonal, ROP) backend, PostgreSQL. Payments run against the
provider's sandbox only.

## Evaluation checklist

Where to verify each point of the evaluation rubric, in a couple of minutes. Status is stated honestly: items marked
**Pending** are scheduled in `docs/specs/06-tasks.md` and not done yet.

| Rubric item                         | Status  | Evidence and how to verify                                                                                                                                                                                                                                                                                                                                       |
| ----------------------------------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| README                              | Done    | This file: setup, env vars, API table, Swagger, data model, coverage, security notes.                                                                                                                                                                                                                                                                            |
| Images and no out-of-bounds UI      | Done    | Fixed-ratio image frames reserve space (no layout shift), `width`/`height` set, first picture loaded eagerly, the rest lazy, initials fallback if a picture fails. Product photos are 900×900 WebP (7–82 KB each) served from the app's own origin, so there is no third-party image host. Checked at 375×667 with no horizontal overflow.                       |
| Full checkout onboarding            | Done    | Product → card & delivery (modal) → summary (backdrop) → result → product with updated stock. Card validation (Luhn, expiry, CVC), Visa/Mastercard logo detection, fees computed server-side. Frontend tests drive each screen.                                                                                                                                  |
| API working correctly               | Done    | 9 endpoints with DTO validation and correct status codes (table below), idempotent payment, webhook signature check. Swagger at `/docs`. `backend/test/integration` proves the SQL guarantees against a real PostgreSQL.                                                                                                                                         |
| Unit tests above 80 % coverage      | Done    | Backend 98.40 % / frontend 98.55 % statements (see _Test coverage_). Jest enforces the 80 % threshold on every metric.                                                                                                                                                                                                                                           |
| App and API deployed in the cloud   | Done    | Live on AWS behind HTTPS (see _Live demo_). Infrastructure as code in `infra/`, images in _Docker_, and a CI/CD pipeline (see _Continuous integration and delivery_) that deploys on every green `main`.                                                                                                                                                         |
| Resilience on refresh               | Done    | Step, delivery draft and transaction id survive a refresh (`redux-persist` whitelist). A refresh on the result step re-reads the transaction from the API. Card data is never persisted.                                                                                                                                                                         |
| OWASP, security headers (bonus)     | Done    | Reviewed against the Top 10 (_Security review_), 3 findings fixed, checked on every push. `helmet`, CORS allowlist, rate limiting, DTO whitelist with `forbidNonWhitelisted`, secrets only in env, card data never reaches the backend. HTTPS, HSTS and CSP are live on the public site, which scores **A+** on the MDN HTTP Observatory (see _Security notes_). |
| Responsive (bonus)                  | Partial | Mobile first, flexbox and grid, verified at 375×667 and 1440×900. Cross-browser testing is not done yet.                                                                                                                                                                                                                                                         |
| CSS skills (bonus)                  | Done    | Plain CSS with design tokens, grid/flex layout, `aspect-ratio`, `inert`, `prefers-reduced-motion`, dark hero and light storefront. No CSS framework.                                                                                                                                                                                                             |
| Observability                       | Done    | JSON access logs with a request id, no PII, and liveness/readiness probes. See _Observability_.                                                                                                                                                                                                                                                                  |
| Clean code (bonus)                  | Done    | TypeScript strict, lint and prettier clean, small files named by role (`*.use-case.ts`, `*.port.ts`, `*.adapter.ts`, `*.controller.ts`, `*.dto.ts`).                                                                                                                                                                                                             |
| Hexagonal, ports & adapters (bonus) | Done    | `backend/src/{domain,application,infrastructure,presentation}`. `domain/` and `application/` import no Nest or ORM code. Ports in `application/ports`, adapters (Prisma, payment provider) in `infrastructure`. Controllers only translate HTTP.                                                                                                                 |
| ROP (bonus)                         | Done    | Every use case returns `Result<T, E>` (`backend/src/domain/shared/result.ts`) and chains steps without throwing; controllers map the error to an HTTP status.                                                                                                                                                                                                    |
| Accessibility and two languages     | Done    | English and Spanish switcher; WCAG 2.2 AA work audited with `jest-axe` and Lighthouse (Accessibility 96 before the badge contrast fix). See _Languages and accessibility_ for the manual checks.                                                                                                                                                                 |

### Run it in five minutes

```bash
docker compose up -d db
cd backend && npm install && npm run db:migrate && npm run db:seed && npm run start:dev   # API + /docs
cd frontend && npm install && npm run dev                                                    # http://localhost:5173
cd backend && npm run test:cov && cd ../frontend && npm run test:cov                         # coverage tables
```

Payments need the provider sandbox keys in `backend/.env` (see the variable table below).

## Live demo

| What               | URL                                                                   |
| ------------------ | --------------------------------------------------------------------- |
| App                | https://dtkpytgjvxhl0.cloudfront.net                                  |
| API                | https://dtkpytgjvxhl0.cloudfront.net/api/v1 (e.g. `/api/v1/products`) |
| API docs (Swagger) | https://dtkpytgjvxhl0.cloudfront.net/docs                             |
| Health             | https://dtkpytgjvxhl0.cloudfront.net/api/v1/health/ready              |

Deployed on AWS (CloudFront, S3, one EC2 instance and RDS) from `infra/` and shipped by the `Deploy` workflow. It
talks to the payment provider **sandbox** only, so no real money moves. The demo may be taken down after the
evaluation to avoid cloud costs; [Run it in five minutes](#run-it-in-five-minutes) starts the same stack locally.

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
| `LOG_LEVEL`                | `info`                                                   | optional: `fatal\|error\|warn\|info\|debug\|trace\|silent`                                            |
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

### Docker

```bash
docker compose up -d db                       # database only (local development)

# Whole stack in containers: Postgres, one-shot migrate + seed, API, web
export PAYMENT_API_URL=...                    # provider sandbox, e.g. https://<host>/v1 (the web CSP origin is derived from it)
export PAYMENT_PUBLIC_KEY=... PAYMENT_PRIVATE_KEY=... PAYMENT_INTEGRITY_SECRET=... PAYMENT_EVENTS_SECRET=...
docker compose --profile app up --build       # app: http://localhost:8080  api: http://localhost:3000/docs
```

- `backend/Dockerfile`: multi-stage (build, then production dependencies only), runs as the unprivileged `node` user,
  has a health check on `/api/v1/health`. Migrations run from the same image:
  `docker run --rm -e DATABASE_URL=... <image> npx prisma migrate deploy`.
- `frontend/Dockerfile`: Vite build, served by unprivileged nginx (21 MB) with SPA fallback, long-lived caching for
  hashed assets and security headers (CSP limited to the app itself, the API and the provider, `nosniff`,
  `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, COOP). Public settings are build arguments
  (`VITE_API_URL`, `VITE_PAYMENT_API_URL`, `VITE_PAYMENT_PUBLIC_KEY`); never pass a private key to this image.
- Private keys reach only the API container, through environment variables.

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

```mermaid
erDiagram
    CUSTOMERS ||--o{ TRANSACTIONS : places
    PRODUCTS ||--o{ TRANSACTIONS : "is bought in"
    TRANSACTIONS ||--o| DELIVERIES : "creates when APPROVED"
    CUSTOMERS ||--o{ DELIVERIES : receives
    PRODUCTS ||--o{ DELIVERIES : "is delivered in"

    PRODUCTS {
        uuid id PK
        string name
        string description
        string image_url
        int price_cents
        int stock "CHECK stock >= 0"
    }
    CUSTOMERS {
        uuid id PK
        string full_name
        string email UK
        string phone
    }
    TRANSACTIONS {
        uuid id PK
        string reference UK
        uuid product_id FK
        uuid customer_id FK
        int quantity
        int product_amount_cents
        int base_fee_cents
        int delivery_fee_cents
        int total_cents "CHECK = product + fees"
        enum status "PENDING APPROVED DECLINED ERROR"
        string provider_transaction_id
        timestamp payment_started_at "single-charge claim"
    }
    DELIVERIES {
        uuid id PK
        uuid transaction_id FK, UK
        uuid customer_id FK
        uuid product_id FK
        string address
        string city
        enum status "ASSIGNED"
    }
```

Design notes: money is stored as integer minor units (COP cents); card number, CVC, expiry and the card token are never
stored, only the provider transaction id and status; approving a payment is one database transaction (status, a
conditional `stock = stock - n WHERE stock >= n`, and the delivery row), so stock can never go negative. Full column list
in `docs/specs/03-data-model.md`; migrations in `backend/prisma/migrations`.

## API

Base path `/api/v1`. Swagger link is added with the API hardening task.

| Method | Path                    | Description                                                                                                                     |
| ------ | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/health`               | Liveness                                                                                                                        |
| GET    | `/health/ready`         | Readiness: 200 when the database answers, 503 otherwise (no error details leaked)                                               |
| GET    | `/products`             | List products with stock                                                                                                        |
| GET    | `/products/:id`         | Product detail (404 / 400 on bad id)                                                                                            |
| POST   | `/customers`            | Create a customer, or find the one with that email (201 new, 200 existing; existing data is never modified)                     |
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

## Observability

- **Structured logs.** One JSON line per request (`pino`): method, path, status, response time and request id. Level by
  outcome: 5xx `error`, 4xx `warn`, the rest `info`. Set the minimum with `LOG_LEVEL`.
- **Request id.** Every response carries `X-Request-Id` (also exposed to the browser through CORS). A safe id sent by the
  caller is reused so one trace can be followed across services; anything else is replaced by a UUID.
- **No PII in logs.** Query strings, bodies and headers are never logged (only the path), and `Authorization`/`Cookie` are
  redacted as a second line of defence.
- **Probes.** `GET /api/v1/health` is liveness (process is up); `GET /api/v1/health/ready` is readiness (database reachable,
  503 otherwise). Both are skipped in the access log so load-balancer polling does not drown real traffic.

```json
{
  "level": 30,
  "req": { "id": "demo-trace-0001", "method": "GET", "url": "/api/v1/products" },
  "res": { "statusCode": 200 },
  "responseTime": 69,
  "msg": "GET /api/v1/products 200"
}
```

## Continuous integration and delivery

Every pull request runs `.github/workflows/ci.yml`; a green run is required to trust a merge.

| Job         | What it proves                                                                                        |
| ----------- | ----------------------------------------------------------------------------------------------------- |
| `backend`   | ESLint, unit tests with an 80 % coverage gate, integration tests on a real Postgres, production build |
| `frontend`  | oxlint, unit tests with an 80 % coverage gate, production build                                       |
| `format`    | Prettier over the whole repository                                                                    |
| `security`  | `scripts/owasp-check.sh`: guardrails plus the dependency audit                                        |
| `docker`    | Both container images build                                                                           |
| `terraform` | `fmt` and `validate` on `infra/`                                                                      |

Coverage reports are attached to each run as artifacts. After CI passes on `main`, `deploy.yml` ships the API image,
runs the release on the instance and publishes the SPA, authenticating to AWS through OpenID Connect (no stored keys).

## Security review (OWASP Top 10)

The code was reviewed against the OWASP Top 10 (2021), category by category, with `npm audit`, targeted searches for
dangerous sinks and secrets, and a runtime check of the built API. Full report: [`docs/security/owasp-review.md`](docs/security/owasp-review.md).

**Fixed during the review (each with a regression test):**

- `POST /customers` is unauthenticated and used to overwrite the name and phone of an existing email. It now never
  modifies or returns stored data (A01/A04).
- The provider tokens in `POST /transactions/:id/pay` had no length limit; each is capped at 512 characters (A04/A05).
- Document links that come from an API response are rendered only when they are `https:` URLs (A03).

| Id  | Category                          | Status  | Main control                                                                                         |
| --- | --------------------------------- | ------- | ---------------------------------------------------------------------------------------------------- |
| A01 | Broken access control             | Partial | Guest checkout, unguessable UUIDs, no customer data in transaction responses                         |
| A02 | Cryptographic failures            | Pass    | Browser-side card tokenization, constant-time signature check, secrets only in env                   |
| A03 | Injection                         | Pass    | Prisma parameterized queries, DTO whitelist, no unsafe DOM sinks                                     |
| A04 | Insecure design                   | Pass    | Server-side amounts, atomic single charge, rate limits, race-tested stock                            |
| A05 | Security misconfiguration         | Partial | `helmet`, CORS allowlist, validated env. SPA headers (CSP/HSTS) are set in the image and in `infra/` |
| A06 | Vulnerable components             | Partial | `npm audit` on every push; one documented accepted advisory (Prisma CLI, build-time)                 |
| A07 | Identification and authentication | Partial | Signed webhooks; no accounts by design                                                               |
| A08 | Software and data integrity       | Partial | Lockfiles, signed events, CI gate on every pull request                                              |
| A09 | Logging and monitoring            | Pass    | JSON logs with request id, no PII, secrets redacted                                                  |
| A10 | Server-side request forgery       | Pass    | Outbound calls only to the configured provider URL                                                   |

"Partial" means the control exists but part of it depends on the cloud deployment or has a documented limitation. This
is a self-review, not a penetration test or a certification.

**Checked on every push.** `scripts/owasp-check.sh` proves 26 machine-checkable guardrails (no unsafe SQL or DOM sinks,
helmet and rate limiting present, constant-time checksum, no card data in storage, no committed secrets, no
vulnerable dependency beyond the accepted one, no provider brand name). It runs automatically on `git push` through a
Claude Code hook and a git hook (`git config core.hooksPath .githooks`), and the `owasp-check` skill
(`.claude/skills/owasp-check/SKILL.md`) adds a per-category review of the diff before anything is pushed.

## Test coverage

| Package  | Statements | Branches | Functions | Lines   |
| -------- | ---------- | -------- | --------- | ------- |
| backend  | 98.25 %    | 89.04 %  | 97.44 %   | 98.72 % |
| frontend | 98.55 %    | 95.18 %  | 97.73 %   | 99.31 % |

Backend: 311 tests in 38 suites (`cd backend && npm run test:cov`, Jest fails below 80 % on any metric).
Frontend: 322 tests in 27 suites (`cd frontend && npm run test:cov`, same 80 % threshold).
Backend measured after the observability work, frontend after the languages and accessibility work.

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

- **Public site scan:** the live URL scores **A+** on the [MDN HTTP Observatory](https://developer.mozilla.org/en-US/observatory)
  (scanned 2026-12-16). HTTPS only, HSTS, a CSP, `X-Frame-Options: DENY`, `nosniff`, a strict `Referrer-Policy`
  and `form-action` limited to the site itself.
- **Known trade-off:** the CSP keeps `'unsafe-inline'` in `style-src`, which the scan flags as a note without
  lowering the grade. Removing it means moving every inline style out of the components, which is left as a future
  improvement rather than risking a visual regression.

- Card data is tokenized in the browser; the API never receives or stores card numbers or CVC.
- Secrets are provided through environment variables only.
