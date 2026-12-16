---
name: owasp-check
description: Review the change about to be pushed against the OWASP Top 10 (2021) before any git push, commit-ready diff review or PR. Use whenever the user asks to push, open a PR, or says a change is ready, and whenever code touching input validation, payments, logging, headers, dependencies, storage or the API surface changes.
---

# OWASP pre-push check

Run this **before every push or PR**. It has two halves: a script that proves what a machine can prove, and a short
judgement review of the diff for what it cannot.

## 1. Run the guardrails

```bash
scripts/owasp-check.sh          # OWASP_SKIP_AUDIT=1 when offline
```

A Claude Code hook (`.claude/hooks/owasp-pre-push.sh`) and a git hook (`.githooks/pre-push`, enable with
`git config core.hooksPath .githooks`) run it automatically on `git push`. A failure blocks the push. Do not bypass it with
`--no-verify`; fix the cause, or record an accepted risk with its reasoning in `docs/security/owasp-review.md` (and, for an
npm advisory, add its GHSA id to `ACCEPTED` in the script).

## 2. Review the diff

Read `git diff origin/main...HEAD` and answer each question only for what the diff touches. Skip categories it does not.

| Id  | Ask about the diff                                                                                                                                            |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A01 | Does a new or changed endpoint let a caller read or change data that is not theirs? (IDOR, unauthenticated writes, overwrite by a known key such as an email) |
| A02 | Is sensitive data (card, token, PII) stored, logged, cached, put in a URL or sent over plain HTTP? Any new crypto comparison not constant-time?               |
| A03 | Is user input concatenated into SQL, shell, HTML or a URL? New `dangerouslySetInnerHTML`, `eval`, raw queries, unvalidated redirects or `href`s?              |
| A04 | Is there a new flow that can be abused at scale or out of order (double submit, race, no limit, trust in a client-computed amount)?                           |
| A05 | New header, CORS, debug route, verbose error, default credential, or setting that is open by default?                                                         |
| A06 | New or upgraded dependency: maintained, needed, known advisory (`npm audit`)? Lockfile updated?                                                               |
| A07 | New credential, session, token or signature path: verified server-side, expiring, replay-safe?                                                                |
| A08 | Anything trusted without integrity checks (webhook, CI step, downloaded script, unsigned artifact)?                                                           |
| A09 | Are security-relevant failures (401/403/422 spikes, bad signatures) visible in logs without leaking the payload?                                              |
| A10 | Does the server fetch a URL that a client influences (SSRF)? Is a host or path built from request data?                                                       |

Project-specific musts (from `CLAUDE.md`): card PAN/CVC/expiry never reach the backend, logs, DB, localStorage or Redux;
secrets only through env vars; no provider brand name anywhere in the repository.

## 3. Report

Answer in this shape, then stop:

```
OWASP check: <PASS | PASS with notes | BLOCK>
Script: <n passed / n failed>
Findings:
- [High|Medium|Low] <Axx> <file:line> <what, and the concrete failure scenario>
Fix: <one line each>
```

`BLOCK` when a High finding is open or the script fails. Medium and Low go in the PR description. When a finding is
fixed, add a regression test first, then update `docs/security/owasp-review.md`.
