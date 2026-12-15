# 00 — Requirements (traceable)

Each requirement has an id used by tasks and tests. Points = rubric weight from the brief.

## Functional

| Id | Requirement | Rubric |
|----|-------------|--------|
| R1 | Product page shows product, description, price, units in stock | 20 (checkout) |
| R2 | "Pay with credit card" button opens a modal for card data | 20 |
| R3 | Card validated (Luhn, expiry not past, CVC length, holder); VISA / MasterCard brand detection + logo (plus) | 20 |
| R4 | Delivery info collected (name, phone, address, city, notes) | 20 |
| R5 | Summary in a backdrop component: product amount + base fee (always) + delivery fee + total, with Pay button | 20 |
| R6 | Pay click: create PENDING transaction in backend → get transaction number | 20 |
| R7 | Call payment provider to complete payment (card token + acceptance token + integrity signature) | 20 |
| R8 | On result (APPROVED / DECLINED / ERROR): update transaction, assign delivery, update stock | 20 |
| R9 | Final status screen, then redirect to product page with refreshed stock | 20 |
| R10 | 5-step flow: Product → Card/Delivery → Summary → Final status → Product | 20 |
| R11 | Resilience: refresh at any step restores progress (no sensitive data restored) | 20 |

## API

| Id | Requirement | Rubric |
|----|-------------|--------|
| R12 | Resources: products/stock, customers, transactions, deliveries; mixed verbs (GET/POST/PATCH) | 20 |
| R13 | Validation per endpoint (stock, quantity, amounts server-computed, email/phone formats, state machine) | 20 |
| R14 | Sensitive data handled safely (no PAN/CVC stored; masked logs; secrets in env) | 20 |
| R15 | Idempotency: paying twice / double-click never double-charges or double-decrements stock | 20 |
| R16 | Swagger (OpenAPI) public URL or Postman collection linked in README | 5 (README) |

## Engineering

| Id | Requirement | Rubric |
|----|-------------|--------|
| R17 | Hexagonal architecture, Ports & Adapters, logic outside controllers | 10 bonus |
| R18 | ROP in Use Cases (`Result<T,E>` pipelines, no thrown business errors) | 10 bonus |
| R19 | Redux store with Flux-style actions/reducers/selectors | mandatory |
| R20 | Jest unit tests, > 80 % coverage backend AND frontend, numbers in README | 30 |
| R21 | Mobile first, responsive, fits 375×667, no overflow; flex/grid; fast images | 5 + 5 + 10 bonus |
| R22 | OWASP alignment, HTTPS, security headers (check with Mozilla Observatory) | 5 bonus |
| R23 | Deployed on AWS (front + API) and connected | 20 |
| R24 | README: setup, data model, API docs link, coverage results, deployed links | 5 |
| R25 | Clean code, feature branches, PRs, steady commit history | 10 bonus |

## Out of scope

Product creation endpoint, auth/login, real payments, other payment methods, admin UI.

## Passing bar

Needs >= 100 points. Base is 100 → every base item must be fully delivered (coverage and deploy included).
