#!/usr/bin/env bash
# Deterministic OWASP Top 10 (2021) guardrails. Run before every push:
#   scripts/owasp-check.sh            all checks
#   OWASP_SKIP_AUDIT=1 scripts/...    skip `npm audit` (offline)
# Exit code 1 when any check fails. The judgement-based review lives in
# .claude/skills/owasp-check/SKILL.md; this script only covers what a machine can prove.
set -u
cd "$(git rev-parse --show-toplevel)" || exit 2

FAILS=0
pass() { printf '  \033[32mPASS\033[0m %s\n' "$1"; }
fail() { printf '  \033[31mFAIL\033[0m %s\n' "$1"; shift; for l in "$@"; do printf '       %s\n' "$l"; done; FAILS=$((FAILS + 1)); }
skip() { printf '  \033[33mSKIP\033[0m %s\n' "$1"; }

SRC_BACKEND=(backend/src)
SRC_FRONTEND=(frontend/src)
NOT_SPEC=(':!*.spec.ts' ':!*.spec.tsx' ':!*.int-spec.ts' ':!*/generated/*')

echo "A01 Broken access control / A04 Insecure design"
hits=$(git grep -nE '\$(queryRawUnsafe|executeRawUnsafe)' -- "${SRC_BACKEND[@]}" "${NOT_SPEC[@]}")
[ -z "$hits" ] && pass "no unsafe raw SQL (A03)" || fail "unsafe raw SQL" "$hits"
grep -q "forbidNonWhitelisted: true" backend/src/presentation/http/configure-app.ts \
  && pass "DTO whitelist rejects unknown fields (A04)" || fail "ValidationPipe lost forbidNonWhitelisted"
grep -q "ThrottlerGuard" backend/src/app.module.ts \
  && pass "rate limiting guard is registered (A04)" || fail "ThrottlerGuard missing from AppModule"

echo "A02 Cryptographic failures / sensitive data"
grep -q "timingSafeEqual" backend/src/infrastructure/payment/event-signature.ts \
  && pass "webhook checksum compared in constant time" || fail "webhook checksum no longer uses timingSafeEqual"
persist=$(grep -E "whitelist:[[:space:]]*\[" frontend/src/app/store.ts)
echo "$persist" | grep -qE "card|cvc|pan|token|holder|expiry" \
  && fail "redux-persist whitelist may persist card data" "$persist" || pass "persisted Redux keys carry no card data"
hits=$(git grep -niE '(localStorage|sessionStorage)\.setItem\([^)]*(card|cvc|cvv|pan|expir)' -- "${SRC_FRONTEND[@]}" "${NOT_SPEC[@]}")
[ -z "$hits" ] && pass "no card data written to web storage" || fail "card data in web storage" "$hits"

echo "A03 Injection / XSS"
hits=$(git grep -nE 'dangerouslySetInnerHTML|\.innerHTML\s*=|\beval\(|new Function\(|document\.write\(' -- "${SRC_FRONTEND[@]}" "${NOT_SPEC[@]}")
[ -z "$hits" ] && pass "no dangerous DOM sinks in the frontend" || fail "dangerous DOM sink" "$hits"
hits=$(git grep -nE 'target="_blank"' -- "${SRC_FRONTEND[@]}" "${NOT_SPEC[@]}" | grep -v 'noopener')
[ -z "$hits" ] && pass "target=_blank links carry rel=noopener" || fail "target=_blank without noopener" "$hits"

echo "A05 Security misconfiguration"
grep -q "helmet" backend/src/presentation/http/configure-app.ts \
  && pass "security headers (helmet) enabled" || fail "helmet removed from configureApp"
hits=$(git grep -nE "origin:\s*(true|'\*'|\"\*\")" -- "${SRC_BACKEND[@]}" "${NOT_SPEC[@]}")
[ -z "$hits" ] && pass "CORS is an allowlist, not a wildcard" || fail "wildcard CORS" "$hits"
grep -qE '^USER (node|[0-9]+)' backend/Dockerfile \
  && pass "API image runs as a non-root user" || fail "backend/Dockerfile no longer drops root (USER node)"
grep -q 'nginx-unprivileged' frontend/Dockerfile \
  && pass "web image uses unprivileged nginx" || fail "frontend/Dockerfile no longer uses nginx-unprivileged"
grep -q 'Content-Security-Policy' frontend/nginx/default.conf.template \
  && pass "web server sends a Content-Security-Policy" || fail "CSP header missing from the nginx template"
grep -q 'http_tokens *= *"required"' infra/backend-host.tf \
  && pass "backend host enforces IMDSv2" || fail "infra/backend-host.tf must require IMDSv2 (http_tokens = required)"
grep -q 'publicly_accessible *= *false' infra/database.tf && grep -q 'rds.force_ssl' infra/database.tf \
  && pass "database is private and rejects plain-text connections" || fail "infra/database.tf: keep publicly_accessible = false and rds.force_ssl"
grep -q 'block_public_policy *= *true' infra/frontend.tf && grep -q 'strict_transport_security' infra/frontend.tf \
  && pass "bucket is private and CloudFront sends HSTS" || fail "infra/frontend.tf: keep the public access block and the HSTS header"
wfbad=$(grep -L '^permissions:' .github/workflows/*.yml; grep -ln 'pull_request_target' .github/workflows/*.yml)
[ -z "$wfbad" ] && pass "workflows declare least-privilege permissions and avoid pull_request_target" || fail "workflow without top-level permissions, or using pull_request_target" "$wfbad"
grep -q 'refs/heads/main' infra/deploy-role.tf && grep -q 'token.actions.githubusercontent.com:sub' infra/deploy-role.tf \
  && pass "AWS deploy role is limited to this repository's main branch" || fail "infra/deploy-role.tf must pin the OIDC subject to the main branch"
missing=$(grep -o "img('[a-z0-9-]*')" backend/src/infrastructure/prisma/seed.ts | sed "s/img('\(.*\)')/\1/" | while read -r n; do [ -f "frontend/public/products/$n.webp" ] || echo "frontend/public/products/$n.webp"; done)
[ -z "$missing" ] && pass "every seeded product photo exists in the frontend" || fail "seeded product photo missing" "$missing"
tfsecrets=$(git ls-files | grep -E '\.tfvars($|\.json$)|\.tfstate')
[ -z "$tfsecrets" ] && pass "no Terraform variable or state file is tracked" || fail "tracked Terraform secrets/state" "$tfsecrets"
tracked=$(git ls-files | grep -E '(^|/)\.env($|\.)' | grep -vE '\.env\.example$')
[ -z "$tracked" ] && pass "no .env file is tracked" || fail "tracked env file" "$tracked"

echo "A06 Vulnerable and outdated components"
if [ "${OWASP_SKIP_AUDIT:-0}" = "1" ]; then
  skip "npm audit (OWASP_SKIP_AUDIT=1)"
else
  # Accepted advisories are listed, with their reasoning, in docs/security/owasp-review.md.
  ACCEPTED='GHSA-7589-6fvf-x4pw'
  for pkg in backend frontend; do
    out=$(cd "$pkg" && timeout 90 npm audit --omit=dev --json 2>/dev/null)
    if bad=$(printf '%s' "$out" | python3 scripts/audit-gate.py "$ACCEPTED" 2>&1); then
      [ -z "$bad" ] && pass "$pkg: no unaccepted high/critical advisories" || fail "$pkg: vulnerable dependency" "$bad"
    else
      fail "$pkg: could not read the npm audit report (offline? set OWASP_SKIP_AUDIT=1)" "$(printf '%s' "$bad" | tail -2)"
    fi
  done
fi

echo "A07 Identification and authentication failures"
grep -qE "checksum|signature" backend/src/presentation/http/webhooks/webhooks.controller.ts \
  && pass "webhook endpoint verifies a signature" || fail "webhook controller no longer verifies a signature"

echo "A08 Software and data integrity / secrets"
pattern='(pub|prv)_(stag|prod|test)[a-z]*_[A-Za-z0-9]{16,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|AKIA[0-9A-Z]{16}|(events|integrity)_[A-Za-z0-9]{24,}'
hits=$(git grep -nE "$pattern" -- . ':!*.pdf' ':!package-lock.json' ':!docs/security/*' ':!scripts/owasp-check.sh' ':!*.spec.ts')
[ -z "$hits" ] && pass "no keys or private keys in tracked files" || fail "possible secret committed" "$(printf '%s' "$hits" | cut -c1-120)"

echo "A09 Logging and monitoring failures"
hits=$(git grep -nE 'console\.(log|debug|info)|logger\.[a-z]+\([^)]*(cardToken|cvc|req\.body|dto\b)' -- "${SRC_BACKEND[@]}" "${NOT_SPEC[@]}" ':!*/seed.ts' ':!*/sandbox-smoke.ts')
[ -z "$hits" ] && pass "no console output or body/token logging in the API" || fail "logging that can leak data" "$hits"

echo "Project rule: provider brand name"
brand='w''ompi'
hits=$(git grep -liI "$brand" -- . ':!*.pdf' ':!.claude/*' ':!scripts/owasp-check.sh')
[ -z "$hits" ] && pass "brand name absent from tracked files" || fail "brand name found" "$hits"

echo
if [ "$FAILS" -gt 0 ]; then
  printf '\033[31m%d check(s) failed.\033[0m Fix them, or record an accepted risk in docs/security/owasp-review.md.\n' "$FAILS"
  exit 1
fi
printf '\033[32mAll OWASP guardrails passed.\033[0m\n'
