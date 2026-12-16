# OWASP Top 10 (2021) review

Scope: the whole repository (NestJS API, React SPA, Prisma schema and migrations). Method: manual code review per
category, `npm audit`, targeted searches for dangerous sinks and secrets, and a runtime check of the built API
(logs, headers, error bodies). Date of this review: 2026-12-16. Re-run it before every push with the `owasp-check`
skill (`.claude/skills/owasp-check/SKILL.md`) and `scripts/owasp-check.sh`.

This is a self-review, not a penetration test or a certification. Deployment-level controls (HTTPS, CSP/HSTS for the
static site, WAF) are verified when the AWS task lands.

## Findings fixed in this review

| #   | Category | Severity | Finding                                                                                                                                                      | Fix and regression test                                                                                                                                                   |
| --- | -------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F1  | A01, A04 | Medium   | `POST /customers` is unauthenticated and refreshed name and phone of an existing email. Anyone who knew an email could rewrite that customer's stored data.  | An existing customer is never modified and its stored data is never returned (the response echoes what the caller sent plus the id). `prisma-customer.repository.spec.ts` |
| F2  | A04, A05 | Low      | The three provider tokens of `POST /transactions/:id/pay` only had `@IsString()`: unbounded length forwarded upstream.                                       | `@MaxLength(512)` on each. Three cases in `transactions-pay.controller.spec.ts`                                                                                           |
| F3  | A03      | Low      | The terms and personal-data links come from an API response and were rendered as `href` unchecked, so a `javascript:` or `data:` URL would have been a link. | Only `https:` URLs become links, otherwise plain text. `ConsentChecks.spec.tsx`                                                                                           |

## Category by category

| Id  | Category                           | Status  | Evidence                                                                                                                                                                                                                                                                                                                                                                                            |
| --- | ---------------------------------- | ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A01 | Broken access control              | Partial | No user accounts exist: reads are by unguessable UUID and payment needs the transaction id plus one-time provider tokens. F1 fixed. A caller who knows a transaction id can read its amounts and status (no customer or address data, see `transaction.presenter.ts`).                                                                                                                              |
| A02 | Cryptographic failures             | Pass    | Card data never reaches the API: the browser tokenizes. Provider events are verified with SHA-256 and `timingSafeEqual`. Secrets come from env vars only. The database client supports `DATABASE_SSL=verify` with the RDS CA bundle. HTTPS for the public endpoints arrives with the deploy.                                                                                                        |
| A03 | Injection                          | Pass    | Prisma parameterizes every query; the only raw SQL is the constant `SELECT 1`. DTOs use `whitelist` and `forbidNonWhitelisted`. No `dangerouslySetInnerHTML`, `eval` or `innerHTML` in the SPA. F3 fixed.                                                                                                                                                                                           |
| A04 | Insecure design                    | Pass    | Amounts and fees are computed on the server, never trusted from the client. One charge per transaction (atomic claim), stock decremented in the same DB transaction as the approval, per-route and global rate limits. Integration tests prove the races.                                                                                                                                           |
| A05 | Security misconfiguration          | Partial | `helmet` on the API (default policy, relaxed only on `/docs` for the Swagger UI), CORS allowlist without credentials, validated environment at boot, Nest's default body for unexpected errors (no stack or message). Swagger is public on purpose (the brief asks for a public URL). CSP, HSTS and `X-Frame-Options` for the SPA belong to the CloudFront response-headers policy (T3.2, pending). |
| A06 | Vulnerable and outdated components | Partial | `npm audit --omit=dev`: frontend 0 advisories; backend 1 accepted advisory, see below. Run in `scripts/owasp-check.sh` on every push.                                                                                                                                                                                                                                                               |
| A07 | Identification and authentication  | Partial | No login by design (guest checkout). The webhook is authenticated by signature. Provider events carry a timestamp inside the signed payload but it is not checked for freshness; replays are harmless because a final transaction is never overwritten (integration test).                                                                                                                          |
| A08 | Software and data integrity        | Partial | Lockfiles committed, no CI-downloaded scripts, webhook integrity verified. CI with `npm ci` and the OWASP script is roadmap T3.3 (pending).                                                                                                                                                                                                                                                         |
| A09 | Logging and monitoring             | Pass    | JSON logs with request id, 4xx at `warn` and 5xx at `error`, path only (no query, body or headers), `Authorization` and `Cookie` redacted. Alerting needs the cloud environment (pending).                                                                                                                                                                                                          |
| A10 | Server-side request forgery        | Pass    | The only outbound calls go to `PAYMENT_API_URL` from the environment; no URL, host or path is built from request data besides our own transaction id.                                                                                                                                                                                                                                               |

## Accepted risk

| Advisory            | Package                         | Why it is accepted                                                                                                                                                                                                                              | Revisit                                |
| ------------------- | ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| GHSA-7589-6fvf-x4pw | `effect` through `prisma` (CLI) | ReDoS in a regex of a library used by the Prisma CLI for its config, run at build and migration time on files we author. It is not loaded by the API at runtime and no request data reaches it. The suggested "fix" is a downgrade to Prisma 6. | When Prisma ships a patched dependency |

## How to repeat the review

```bash
scripts/owasp-check.sh                 # machine-checkable guardrails (A01-A09 plus project rules)
```

Then follow the diff questions in `.claude/skills/owasp-check/SKILL.md`. The script runs automatically on `git push`
through a Claude Code hook and, after `git config core.hooksPath .githooks`, through a git hook.
