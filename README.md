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

_TBD — added with the backend and frontend scaffolds._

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
