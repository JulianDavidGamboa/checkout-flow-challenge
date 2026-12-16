# 04 — Frontend flow

| Step | Screen | Redux `step` | Recoverable on refresh |
|------|--------|--------------|------------------------|
| 1 | Product page (list + stock) | `PRODUCT` | yes (refetch) |
| 2 | Card + delivery modal | `CARD_DELIVERY` | delivery form yes; card fields NO (re-enter) |
| 3 | Summary backdrop (amounts + Pay) | `SUMMARY` | yes (transactionId or draft + card token if still valid) |
| 4 | Final status (approved/declined/error) | `RESULT` | yes (`GET /transactions/:id`) |
| 5 | Redirect to product page, stock refreshed | `PRODUCT` | yes |

## Behaviors

- Card form: live Luhn validation, brand detection (VISA `4`, MasterCard `51-55`/`2221-2720`) with logo, expiry MM/YY not past, CVC 3 digits, holder required, inline errors, input masks. Disable Pay while invalid.
- Summary step: call `GET /payments/acceptance`, show two checkboxes (privacy policy, personal data authorization) linking to each `permalink`; Pay stays disabled until both are checked. Tokens are single use, so refetch them for every attempt (retry after a failure, refresh on the summary step).
- Entering the summary: `POST /transactions` (or `GET` the saved id after a refresh) so the amounts shown are the server's. Pay click: tokenize card with provider public key → `POST /transactions/:id/pay` → show loading state, then RESULT.
- Double-click safe: button disabled while `status === 'loading'`.
- Persist with redux-persist (whitelist: `checkout.step`, `checkout.delivery`, `checkout.transactionId`). Blacklist anything card-related.
- Mobile first at 375×667; modal and backdrop scroll internally, never exceed viewport. Images lazy-loaded, sized, compressed.
- Accessibility: focus trap in modal, labels, `aria-live` for result.

## Sandbox test cards (verify in provider docs before relying)

Approved: `4242 4242 4242 4242`. Declined: `4111 1111 1111 1111`. Any future expiry, any 3-digit CVC.

## Implementation notes (T2.1)

- Products are fetched on every visit to the product step and are **not persisted**: stock must be fresh.
  A refresh keeps the previous list on screen (stale-while-revalidate) and shows the error above it.
- `makeStore(deps)` injects the API clients through the thunk `extraArgument`, so tests use fakes.
- Persistence uses `shared/storage/webStorage` instead of `redux-persist/lib/storage`: the latter is
  CommonJS and, under Vite, its default export arrives wrapped (`storage.getItem is not a function`),
  leaving the app blank behind the `PersistGate`. Jest does not reproduce this; only a real browser does.
  The adapter also tolerates browsers that block storage.

## Implementation notes (T2.2)

- The modal opens over the product page (`CARD_DELIVERY`); the page behind is `inert`. Closing it (Cancel,
  Escape, click outside) dispatches `cancelCheckout`: back to `PRODUCT`, delivery draft kept.
- **Where the card lives.** Card values exist only in the form's component state and, after a valid submit, in
  `features/checkout/card/cardVault` (module memory). The vault is outside Redux and storage, hands the card
  over once (`take()`), and is cleared on cancel. A refresh therefore loses the card by design. The payment
  step (T2.4) must `take()` it, tokenize with the public key and not keep it.
- Validation rules mirror the server DTOs (phone `^3\d{9}$`, name 2-100, address 5-200, ...). Card holder
  length 2-50 is an assumption: the provider docs do not state a limit.
- Any card number of 13-19 digits passing Luhn is accepted; VISA/MasterCard only drive the logo. A known brand
  needs 16 digits. CVC is exactly 3 digits (as in the spec).
- Errors show on blur or after the first submit; a failed submit focuses the first invalid field.

## Implementation notes (T2.3)

- **The transaction is created when the summary opens, not on Pay.** The base and delivery fees come from
  server config and there is no quote endpoint, so the only way to show true amounts is to create the
  `PENDING` transaction. It reserves no stock and `transactionId` is persisted, so a refresh `GET`s the same
  transaction instead of creating another (checked in a real browser: 1 POST, then 0 POST and 1 GET).
  Abandoned `PENDING` rows are covered by the expiry rule in `02-api-contract.md`.
- `openTransaction` is never aborted (cancelling a POST in flight could orphan an order) and a `condition`
  drops a second call while one is loading, which is what keeps React StrictMode from creating two.
- A refresh onto an already settled transaction goes to `RESULT`. A saved id the server no longer knows (404)
  is replaced by a new transaction; any other read failure is shown, never answered with a duplicate.
- Errors that retrying cannot fix (`STOCK_INSUFFICIENT`, `QUANTITY_LIMIT_EXCEEDED`, `PRODUCT_NOT_FOUND`) show
  only "Back to products".
- The Pay button is rendered but disabled: `SummaryBackdrop` takes an optional `onPay`, which T2.4 wires
  together with the acceptance checkboxes and tokenization.

## Implementation notes (T2.4)

- **Pay is enabled only when** both acceptances are ticked, a fresh token pair is loaded, the card is still in
  memory and no attempt is running. The pair is fetched when the summary opens (once, StrictMode-safe).
- **Attempt**: tokenize the card in the browser (`POST <provider>/tokens/cards`, public key) → `POST
  /transactions/:id/pay` with the card token and both acceptance tokens → any answer (`APPROVED`, `DECLINED`,
  `ERROR`, or `PENDING` on 202) clears the card and moves to `RESULT`.
- **Double click**: a `condition` on the thunk drops a second submit while one is in flight (mutation-checked
  in the slice spec); the button also shows "Processing…" and Cancel/Escape are disabled meanwhile.
- **Retry**: the card stays in the vault until the payment settles, because a retryable failure needs a new card
  token. If the failure happened at the pay call, a new token pair is fetched (they are single use) and the
  customer's ticks are kept: the documents are the same ones they already accepted. If tokenization failed,
  nothing was spent and the pair is kept. The server's `pay` is idempotent, so retrying never charges twice.
- Errors that retrying cannot fix (`STOCK_INSUFFICIENT`, ...) leave Pay disabled and Cancel available.
- Provider error text is never shown: a refused card becomes a fixed message, because the provider's text can
  echo the card number.
- After a refresh the card is gone by design: the summary offers "Enter card again", which reopens the form with
  the delivery kept and creates a new transaction after it (the old `PENDING` one expires).

## Implementation notes (T2.5)

- **Outcomes**: `APPROVED` shows the reference, total and destination; `DECLINED` offers "Try another card" (form
  reopened with the delivery kept, new transaction made later) and a way back; `ERROR` asks to quote the reference;
  `PENDING` explains that the bank is confirming. The heading takes focus and a polite live region announces it.
- **Pending**: the screen asks `GET /transactions/:id` every 3 s, at most 10 times. After that it says it is
  taking longer than usual and offers "Check again", which restarts the cycle. Leaving stops it.
- **Redirect**: only an approved payment returns to the products by itself (after 10 s, with a visible countdown and
  "Stay on this page" so the reference can be copied). Declined and failed payments never leave on their own.
  The products list is fetched on every visit, so the stock shown is the server's current one.
- **Refresh on RESULT**: the persisted state keeps the step and the transaction id; the outcome itself is read
  again from the server. If the id is unknown (404) the screen offers only "Back to products"; if there is no id
  at all it returns to the products. The card is never restored.

## Implementation notes (storefront design)

- The catalogue reads as a store: a sticky header with the store mark and a "Secure card payment" chip, a dark entry
  banner with one action ("Shop the collection") and three plain facts, a card grid, and a footer stating that card
  details go straight to the payment provider.
- Stock appears as a badge on the picture only when it is low or gone; otherwise as plain text beside the price.
- The store name lives in one constant (`STORE_NAME` in `shared/ui/StoreChrome.tsx`) and is a placeholder.
- The header and footer hold nothing interactive, so they stay reachable while a dialog is open without breaking
  the focus trap.
- Product photos are still random stand-ins from the seed; real photos are the next visible improvement.
