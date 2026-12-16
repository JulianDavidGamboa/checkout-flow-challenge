# Checkout Challenge — Project Guide

Full-stack card-payment onboarding app (product → card/delivery → summary → result → product).
Source requirements: the challenge brief PDF (local only, git-ignored, never commit it).
Working method: **spec-driven**. Specs live in `docs/specs/`; read them before coding.

## Hard rules (from the challenge)

- Frontend: **React** SPA + **Redux (Toolkit)** mandatory. No other framework.
- Backend: **NestJS (TypeScript)**. No Rails, no Express-only app.
- Business logic NEVER in controllers. Hexagonal / Ports & Adapters. Use Cases return `Result` (ROP).
- DB: PostgreSQL, seeded with dummy products (no product-creation endpoint).
- Tests: **Jest** on both sides, **> 80 % coverage**, results pasted in README.
- Payment provider: **Sandbox only**, integrate with API keys (never the shared user login).
- Mobile first; min viewport 375×667 (iPhone SE). Must not overflow.
- Public GitHub repo; **repo name and content must NOT contain the provider's brand name** (code, README, commits, identifiers).
  Refer to it as "the payment provider" in prose; the sandbox API URL/keys in `.env` are fine.
- Feature branches + PRs, many small commits (empty history = voided test).

## Security rules

- Card PAN/CVC/expiry never touch our backend, logs, DB, localStorage or Redux. The browser tokenizes
  with the provider's public key; backend only receives the card token.
- Secrets only via env vars. `.env*` is git-ignored; commit `.env.example` with placeholders only.
- Never log request bodies containing card/customer PII. Mask in error output.
- Backend: helmet, CORS allowlist, rate limiting, DTO validation (whitelist + forbidNonWhitelisted), HTTPS in deploy.

## Layout (target)

```
backend/   NestJS — src/{domain,application,infrastructure,presentation}
frontend/  React + Vite + Redux Toolkit
docs/specs/  requirements, architecture, API, data model, flow, provider integration, tasks
infra/     IaC (Terraform or CDK) for AWS
```

## Conventions

- Conventional Commits, English only. No AI attribution lines in commits.
- Code, comments, UI copy, README in English.
- Money: integers in minor units (COP cents) end to end. Never floats.
- Naming: `*.use-case.ts`, `*.port.ts`, `*.adapter.ts`, `*.controller.ts`, `*.dto.ts`.
- Pure domain: no Nest/ORM imports inside `domain/` or `application/`.

## Commands (fill as scaffolded)

```
backend:  npm run start:dev | test | test:cov | test:int (needs Postgres) | lint
frontend: npm run dev | test | test:cov | lint | build
```

## Workflow

1. `/next-task` picks the next unchecked task in `docs/specs/06-tasks.md`.
2. Write failing test (RED) → implement (GREEN) → refactor.
3. `/verify-task` checks the spec acceptance criteria, coverage, lint, and secrets leakage.
4. Tick the task, commit on the feature branch, open a PR.

## Open decisions

Tracked in `docs/specs/01-architecture.md` § Decisions. Do not silently change them; update the spec first.
