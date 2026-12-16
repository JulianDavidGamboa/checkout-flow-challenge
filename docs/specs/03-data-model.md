# 03 — Data model (PostgreSQL)

```
products      id uuid PK, name, description, image_url, price_cents int, stock int CHECK(stock >= 0), created_at
customers     id uuid PK, full_name, email UNIQUE, phone, created_at
transactions  id uuid PK, reference UNIQUE, product_id FK, customer_id FK, quantity int,
              product_amount_cents, base_fee_cents, delivery_fee_cents, total_cents,
              currency char(3) default 'COP', status enum(PENDING, APPROVED, DECLINED, ERROR),
              provider_transaction_id NULL, provider_status NULL, failure_reason NULL,
              delivery_address, delivery_city, delivery_region, delivery_notes,
              payment_started_at (claim, see below), created_at, updated_at
deliveries    id uuid PK, transaction_id FK UNIQUE, customer_id FK, product_id FK, quantity,
              address, city, region, notes, status enum(ASSIGNED), created_at
```

Relations: customer 1—N transactions; product 1—N transactions; transaction 1—0..1 delivery.

Rules:
- Never store PAN, CVC, expiry, or the card token. Only provider transaction id + status.
- The delivery address entered before paying is stored on the transaction (`delivery_*` columns). The `deliveries` row is created only for APPROVED transactions (R8) and copies it.
- Payment claim: `payment_started_at` is set atomically (`UPDATE ... WHERE status = 'PENDING' AND provider_transaction_id IS NULL AND (payment_started_at IS NULL OR payment_started_at < now - ttl)`), so only one request can charge. It is released on a failed charge and ignored once `provider_transaction_id` exists.
- Approval is one DB transaction: `status -> APPROVED`, `UPDATE products SET stock = stock - n WHERE stock >= n`, insert `deliveries`. If the stock guard matches no row the whole unit rolls back.
- DB CHECKs: `quantity > 0`, amounts `>= 0`, `total_cents = product + base fee + delivery fee`.
- Seed: 4-6 dummy products with varied stock (include one with stock 1 and one with 0 for edge cases).
- Stock update is a single conditional statement inside the same DB transaction as the status update.

The final README must include an ER diagram (mermaid) of this model.
