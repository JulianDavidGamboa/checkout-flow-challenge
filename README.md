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
npm install
# Create backend/.env with the variables below
npm run start:dev                # http://localhost:3000/api/v1/health
npm run test:cov                 # unit tests + coverage (threshold: 80%)
```

| Variable       | Example                                                  | Notes                           |
| -------------- | -------------------------------------------------------- | ------------------------------- |
| `DATABASE_URL` | `postgresql://postgres:postgres@localhost:5432/checkout` | required                        |
| `CORS_ORIGINS` | `http://localhost:5173`                                  | comma separated, required       |
| `PORT`         | `3000`                                                   | optional                        |
| `NODE_ENV`     | `development`                                            | `development\|test\|production` |

The API refuses to start if the environment is invalid.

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

_TBD — Swagger link added with the API hardening task._

## Test coverage

| Package  | Statements | Branches | Functions | Lines |
| -------- | ---------- | -------- | --------- | ----- |
| backend  | _TBD_      | _TBD_    | _TBD_     | _TBD_ |
| frontend | _TBD_      | _TBD_    | _TBD_     | _TBD_ |

## Security notes

- Card data is tokenized in the browser; the API never receives or stores card numbers or CVC.
- Secrets are provided through environment variables only.
