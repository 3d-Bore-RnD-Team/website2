# PART 3: Technical Specification Document (TSD)

## 3.1 Database Schema

Engine: **PostgreSQL 16 (Neon)** managed via **Drizzle ORM** (`drizzle-orm/neon-http` or pooled `drizzle-orm/node-postgres` for transactions). All currency values are stored as **whole Indonesian Rupiah integers (`INTEGER`)** to eliminate floating-point rounding bugs. All timestamps use `TIMESTAMPTZ` (stored in UTC, formatted in `Asia/Jakarta` / WIB in UI).

### 3.1.1 `admins`

Stores the two owner accounts (Reza and Boris).

| Column          | Type          | Constraints                     | Notes                             |
| --------------- | ------------- | ------------------------------- | --------------------------------- |
| `id`            | `UUID`        | `PK, DEFAULT gen_random_uuid()` | Internal ID                       |
| `username`      | `VARCHAR(32)` | `UNIQUE, NOT NULL`              | e.g., `reza`, `boris`             |
| `display_name`  | `VARCHAR(64)` | `NOT NULL`                      | `Reza`, `Boris`                   |
| `password_hash` | `TEXT`        | `NOT NULL`                      | `scrypt` hash (`salt:derivedKey`) |
| `is_active`     | `BOOLEAN`     | `NOT NULL, DEFAULT true`        | Allows emergency disable          |
| `created_at`    | `TIMESTAMPTZ` | `NOT NULL, DEFAULT now()`       |                                   |
| `updated_at`    | `TIMESTAMPTZ` | `NOT NULL, DEFAULT now()`       |                                   |

### 3.1.2 `admin_sessions`

Server-side revocable sessions.

| Column       | Type          | Constraints                                   | Notes                              |
| ------------ | ------------- | --------------------------------------------- | ---------------------------------- |
| `id`         | `UUID`        | `PK, DEFAULT gen_random_uuid()`               |                                    |
| `admin_id`   | `UUID`        | `FK -> admins.id ON DELETE CASCADE, NOT NULL` |                                    |
| `token_hash` | `CHAR(64)`    | `UNIQUE, NOT NULL`                            | SHA-256 hex digest of cookie token |
| `expires_at` | `TIMESTAMPTZ` | `NOT NULL`                                    | Sliding or fixed 14-day TTL        |
| `ip_address` | `VARCHAR(45)` | `NULL`                                        | Audit context                      |
| `user_agent` | `TEXT`        | `NULL`                                        | Audit context                      |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT now()`                     |                                    |

_Index:_ `idx_admin_sessions_token_hash` (unique), `idx_admin_sessions_expires_at`.

### 3.1.3 `customers`

Deduplicated customer directory linked to one or more orders.

| Column             | Type           | Constraints                     | Notes                                               |
| ------------------ | -------------- | ------------------------------- | --------------------------------------------------- |
| `id`               | `UUID`         | `PK, DEFAULT gen_random_uuid()` |                                                     |
| `full_name`        | `VARCHAR(120)` | `NOT NULL`                      | Customer name (PII, never public by default)        |
| `phone_e164`       | `VARCHAR(20)`  | `UNIQUE, NOT NULL`              | Normalized e.g. `+6281234568912`                    |
| `phone_last4`      | `CHAR(4)`      | `NOT NULL`                      | Extracted last 4 digits for indexed tracking lookup |
| `instagram_handle` | `VARCHAR(64)`  | `NULL`                          | Optional                                            |
| `shopee_username`  | `VARCHAR(64)`  | `NULL`                          | Optional                                            |
| `notes`            | `TEXT`         | `NULL`                          | Internal admin notes                                |
| `created_at`       | `TIMESTAMPTZ`  | `NOT NULL, DEFAULT now()`       |                                                     |
| `updated_at`       | `TIMESTAMPTZ`  | `NOT NULL, DEFAULT now()`       |                                                     |

_Index:_ `idx_customers_phone_last4` on `(phone_last4)`.

### 3.1.4 `materials`

Catalog of printable materials feeding both `/tentang/material` and order pricing defaults.

| Column              | Type          | Constraints                     | Notes                                                        |
| ------------------- | ------------- | ------------------------------- | ------------------------------------------------------------ |
| `id`                | `UUID`        | `PK, DEFAULT gen_random_uuid()` |                                                              |
| `code`              | `VARCHAR(32)` | `UNIQUE, NOT NULL`              | `PLA`, `PETG`, `TPU`, `PLA_PLUS`, `SILK_PLA`                 |
| `name`              | `VARCHAR(64)` | `NOT NULL`                      | Display name                                                 |
| `rate_per_gram_idr` | `INTEGER`     | `NOT NULL, DEFAULT 128`         | Snapshot copied to pricing inputs (`OQ-05`)                  |
| `specs_confirmed`   | `BOOLEAN`     | `NOT NULL, DEFAULT false`       | `true` for PLA/PETG/TPU; `false` for PLA+/Silk PLA (`OQ-11`) |
| `specs_json`        | `JSONB`       | `NULL`                          | Strength, heat resistance, flexibility, recommended uses     |
| `is_active`         | `BOOLEAN`     | `NOT NULL, DEFAULT true`        |                                                              |
| `sort_order`        | `SMALLINT`    | `NOT NULL, DEFAULT 0`           | Display order                                                |
| `updated_at`        | `TIMESTAMPTZ` | `NOT NULL, DEFAULT now()`       |                                                              |

### 3.1.5 `orders`

Canonical order record driving all four downstream destinations.

| Column                    | Type           | Constraints                       | Notes                                                           |
| ------------------------- | -------------- | --------------------------------- | --------------------------------------------------------------- |
| `id`                      | `UUID`         | `PK, DEFAULT gen_random_uuid()`   |                                                                 |
| `order_code`              | `VARCHAR(24)`  | `UNIQUE, NOT NULL`                | e.g., `ORD-2612-003` (`OQ-01`)                                  |
| `customer_id`             | `UUID`         | `FK -> customers.id, NOT NULL`    |                                                                 |
| `order_name`              | `VARCHAR(160)` | `NOT NULL`                        | Shown in tracking (e.g., "Casing Sensor ESP32")                 |
| `service_type`            | `VARCHAR(16)`  | `NOT NULL, DEFAULT 'FDM'`         | Enum: `FDM`, `CAD`, `CNC`, `COMBINED`                           |
| `source_channel`          | `VARCHAR(24)`  | `NOT NULL, DEFAULT 'WHATSAPP'`    | Enum: `WHATSAPP`, `INSTAGRAM`, `SHOPEE`, `WEB_BUILDER`, `OTHER` |
| `status`                  | `VARCHAR(32)`  | `NOT NULL`                        | Enum (`OQ-02`), default `MENUNGGU_KONFIRMASI`                   |
| `material_id`             | `UUID`         | `FK -> materials.id, NULL`        | Nullable for pure CAD/CNC orders                                |
| `material_color`          | `VARCHAR(48)`  | `NULL`                            | e.g., "Hitam Matte", "Putih"                                    |
| `quantity`                | `INTEGER`      | `NOT NULL, DEFAULT 1`             | Number of parts/units                                           |
| `deadline_at`             | `DATE`         | `NULL`                            | Customer-promised target date                                   |
| `agreed_price_idr`        | `INTEGER`      | `NOT NULL, DEFAULT 0`             | Confirmed customer price in Rp                                  |
| `payment_status`          | `VARCHAR(16)`  | `NOT NULL, DEFAULT 'BELUM_BAYAR'` | Enum: `BELUM_BAYAR`, `DP`, `LUNAS` (`OQ-16`)                    |
| `paid_amount_idr`         | `INTEGER`      | `NOT NULL, DEFAULT 0`             | Amount received so far                                          |
| `operator_admin_id`       | `UUID`         | `FK -> admins.id, NULL`           | Which owner printed/handled the order (`OQ-13`)                 |
| `internal_notes`          | `TEXT`         | `NULL`                            | Strictly private to Admin                                       |
| `customizer_payload_json` | `JSONB`        | `NULL`                            | Reserved for Phase 2 `/buat`                                    |
| `completed_at`            | `TIMESTAMPTZ`  | `NULL`                            | Timestamp when moved to `SELESAI` (drives Recap month)          |
| `created_by_admin_id`     | `UUID`         | `FK -> admins.id, NOT NULL`       |                                                                 |
| `updated_by_admin_id`     | `UUID`         | `FK -> admins.id, NOT NULL`       |                                                                 |
| `created_at`              | `TIMESTAMPTZ`  | `NOT NULL, DEFAULT now()`         |                                                                 |
| `updated_at`              | `TIMESTAMPTZ`  | `NOT NULL, DEFAULT now()`         |                                                                 |

_Indexes:_ `idx_orders_code` (unique), `idx_orders_status`, `idx_orders_completed_at`, `idx_orders_deadline_at`, `idx_orders_customer_id`.

### 3.1.6 `order_pricing_inputs`

1-to-1 cost snapshot per order so historical margins remain intact even if future material rates or operator fees change.

| Column                       | Type           | Constraints                             | Notes                                                    |
| ---------------------------- | -------------- | --------------------------------------- | -------------------------------------------------------- |
| `order_id`                   | `UUID`         | `PK, FK -> orders.id ON DELETE CASCADE` |                                                          |
| `estimated_grams`            | `NUMERIC(8,2)` | `NOT NULL, DEFAULT 0`                   | Pre-print slicer estimate                                |
| `actual_grams`               | `NUMERIC(8,2)` | `NULL`                                  | Post-print actual usage (overrides estimate when set)    |
| `filament_rate_idr`          | `INTEGER`      | `NOT NULL, DEFAULT 128`                 | Snapshotted Rp/g at order time                           |
| `operator_fee_idr`           | `INTEGER`      | `NOT NULL, DEFAULT 10000`               | Snapshotted operator fee (`Rp 10.000`)                   |
| `extra_cost_idr`             | `INTEGER`      | `NOT NULL, DEFAULT 0`                   | Inserts, bolts, packaging, failed-print re-run allowance |
| `channel_fee_idr`            | `INTEGER`      | `NOT NULL, DEFAULT 0`                   | e.g., Shopee platform admin fee (`OQ-15`)                |
| `computed_filament_cost_idr` | `INTEGER`      | `NOT NULL, DEFAULT 0`                   | Cached integer result                                    |
| `computed_direct_cost_idr`   | `INTEGER`      | `NOT NULL, DEFAULT 0`                   | Cached integer result                                    |
| `computed_order_margin_idr`  | `INTEGER`      | `NOT NULL, DEFAULT 0`                   | Cached integer result                                    |
| `updated_at`                 | `TIMESTAMPTZ`  | `NOT NULL, DEFAULT now()`               |                                                          |

### 3.1.7 `order_status_history`

Immutable audit log of every status transition (powers the Customer Tracking timeline).

| Column                | Type           | Constraints                                   | Notes                                                 |
| --------------------- | -------------- | --------------------------------------------- | ----------------------------------------------------- |
| `id`                  | `UUID`         | `PK, DEFAULT gen_random_uuid()`               |                                                       |
| `order_id`            | `UUID`         | `FK -> orders.id ON DELETE CASCADE, NOT NULL` |                                                       |
| `from_status`         | `VARCHAR(32)`  | `NULL`                                        | `NULL` on initial creation                            |
| `to_status`           | `VARCHAR(32)`  | `NOT NULL`                                    | New status code                                       |
| `public_note`         | `VARCHAR(240)` | `NULL`                                        | Optional customer-safe note shown on `/layanan/lacak` |
| `changed_by_admin_id` | `UUID`         | `FK -> admins.id, NOT NULL`                   |                                                       |
| `changed_at`          | `TIMESTAMPTZ`  | `NOT NULL, DEFAULT now()`                     |                                                       |

_Index:_ `idx_status_history_order_time` on `(order_id, changed_at DESC)`.

### 3.1.8 `order_consents`

Explicit, auditable record of customer permission for portfolio publication (`OQ-06`).

| Column                       | Type          | Constraints                             | Notes                                                                                                           |
| ---------------------------- | ------------- | --------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `order_id`                   | `UUID`        | `PK, FK -> orders.id ON DELETE CASCADE` |                                                                                                                 |
| `consent_granted`            | `BOOLEAN`     | `NOT NULL, DEFAULT false`               | Master gate; must be `true` to publish                                                                          |
| `consent_channel`            | `VARCHAR(32)` | `NULL`                                  | e.g., `WHATSAPP`, `INSTAGRAM`, `IN_PERSON`                                                                      |
| `consented_at`               | `TIMESTAMPTZ` | `NULL`                                  | Required when `consent_granted = true`                                                                          |
| `revoked_at`                 | `TIMESTAMPTZ` | `NULL`                                  | Populated if customer later asks to remove                                                                      |
| `allow_photos`               | `BOOLEAN`     | `NOT NULL, DEFAULT false`               | Show uploaded photos                                                                                            |
| `allow_basic_specs`          | `BOOLEAN`     | `NOT NULL, DEFAULT false`               | Show material, color, print method, dimensions/weight                                                           |
| `allow_project_story`        | `BOOLEAN`     | `NOT NULL, DEFAULT false`               | Show public description / use case                                                                              |
| `allow_customer_attribution` | `BOOLEAN`     | `NOT NULL, DEFAULT false`               | Default `false`; only shows `public_attribution_label` if `true`                                                |
| `public_attribution_label`   | `VARCHAR(80)` | `NULL`                                  | e.g., "Mahasiswa Teknik UI" or brand handle (never full private name unless explicitly typed here with consent) |
| `recorded_by_admin_id`       | `UUID`        | `FK -> admins.id, NOT NULL`             |                                                                                                                 |
| `updated_at`                 | `TIMESTAMPTZ` | `NOT NULL, DEFAULT now()`               |                                                                                                                 |

### 3.1.9 `portfolio_items` & `portfolio_media`

Public showcase records strictly linked to an order and its consent record.

**`portfolio_items`**

| Column              | Type           | Constraints                                           | Notes                                                                           |
| ------------------- | -------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------- |
| `id`                | `UUID`         | `PK, DEFAULT gen_random_uuid()`                       |                                                                                 |
| `order_id`          | `UUID`         | `UNIQUE, FK -> orders.id ON DELETE CASCADE, NOT NULL` | 1-to-1 with an order                                                            |
| `slug`              | `VARCHAR(120)` | `UNIQUE, NOT NULL`                                    | URL slug for `/proyek/[slug]`                                                   |
| `public_title`      | `VARCHAR(140)` | `NOT NULL`                                            | Sanitized public title (may differ from internal `order_name`)                  |
| `category`          | `VARCHAR(48)`  | `NOT NULL, DEFAULT 'PROTOTYPE'`                       | e.g., `PROTOTYPE`, `SPARE_PART`, `ENCLOSURE`, `CUSTOM_GIFT`, `CAD_CNC`          |
| `public_summary`    | `TEXT`         | `NULL`                                                | Rendered only if `allow_project_story = true`                                   |
| `public_specs_json` | `JSONB`        | `NULL`                                                | Rendered only if `allow_basic_specs = true`                                     |
| `is_featured`       | `BOOLEAN`      | `NOT NULL, DEFAULT false`                             | Highlighted on Homepage                                                         |
| `is_published`      | `BOOLEAN`      | `NOT NULL, DEFAULT false`                             | Can only be `true` when `order.status = 'SELESAI'` and `consent_granted = true` |
| `published_at`      | `TIMESTAMPTZ`  | `NULL`                                                |                                                                                 |
| `updated_at`        | `TIMESTAMPTZ`  | `NOT NULL, DEFAULT now()`                             |                                                                                 |

**`portfolio_media`**

| Column               | Type           | Constraints                                   | Notes                                                         |
| -------------------- | -------------- | --------------------------------------------- | ------------------------------------------------------------- |
| `id`                 | `UUID`         | `PK, DEFAULT gen_random_uuid()`               |                                                               |
| `order_id`           | `UUID`         | `FK -> orders.id ON DELETE CASCADE, NOT NULL` |                                                               |
| `blob_url`           | `TEXT`         | `NOT NULL`                                    | Vercel Blob URL                                               |
| `blob_pathname`      | `TEXT`         | `NOT NULL`                                    | For clean deletion via `@vercel/blob` `del()`                 |
| `alt_text`           | `VARCHAR(180)` | `NULL`                                        | Accessibility & SEO                                           |
| `is_cover`           | `BOOLEAN`      | `NOT NULL, DEFAULT false`                     | Primary thumbnail on `/proyek`                                |
| `is_public_approved` | `BOOLEAN`      | `NOT NULL, DEFAULT false`                     | Per-photo toggle so admin can keep internal QC photos private |
| `sort_order`         | `SMALLINT`     | `NOT NULL, DEFAULT 0`                         |                                                               |
| `created_at`         | `TIMESTAMPTZ`  | `NOT NULL, DEFAULT now()`                     |                                                               |

### 3.1.10 `expenses`

Replaces the Google Sheet Expenses tab for monthly Recap calculations.

| Column                | Type           | Constraints                        | Notes                                                                             |
| --------------------- | -------------- | ---------------------------------- | --------------------------------------------------------------------------------- |
| `id`                  | `UUID`         | `PK, DEFAULT gen_random_uuid()`    |                                                                                   |
| `expense_date`        | `DATE`         | `NOT NULL`                         | Determines Recap month                                                            |
| `category`            | `VARCHAR(48)`  | `NOT NULL`                         | `FILAMENT_PURCHASE`, `MAINTENANCE`, `PACKAGING`, `OVERHEAD`, `MARKETING`, `OTHER` |
| `description`         | `VARCHAR(200)` | `NOT NULL`                         |                                                                                   |
| `amount_idr`          | `INTEGER`      | `NOT NULL, CHECK (amount_idr > 0)` |                                                                                   |
| `paid_by`             | `VARCHAR(24)`  | `NOT NULL, DEFAULT 'STORE_CASH'`   | `STORE_CASH`, `REZA`, `BORIS`                                                     |
| `created_by_admin_id` | `UUID`         | `FK -> admins.id, NOT NULL`        |                                                                                   |
| `created_at`          | `TIMESTAMPTZ`  | `NOT NULL, DEFAULT now()`          |                                                                                   |

## 3.2 Pricing & Cost Calculation Formulas

All formulas are implemented in `src/lib/pricing.ts` using integer Rupiah arithmetic (`Math.round` only at the final step of multiplication/percentage). Where business rules are unconfirmed (`OQ-03`, `OQ-04`, `OQ-05`, `OQ-13`), the **recommended default** is encoded below and parameterized via config constants so adjustments require zero schema changes.

### Order-Level Cost & Contribution

Let:

- $W_g$ = effective filament weight in grams (`actual_grams ?? estimated_grams`)

- $R_{\text{mat}}$ = filament cost rate per gram in IDR (default $R_{\text{mat}} = 128$, per-material overrides subject to `OQ-05`)

- $F_{\text{op}}$ = fixed operator fee per order (default $F_{\text{op}} = 10{,}000$)

- $C_{\text{extra}}$ = optional order-specific extras (inserts, packaging, etc., default $0$)

- $F_{\text{channel}}$ = optional channel commission (e.g., Shopee fee, default $0$; see `OQ-15`)

- $P_{\text{agreed}}$ = confirmed price charged to the customer

$$
C_{\text{filament}} = \operatorname{round}(W_g \times R_{\text{mat}})
$$

$$
C_{\text{direct}} = C_{\text{filament}} + F_{\text{op}} + C_{\text{extra}}
$$

$$
M_{\text{order}} = P_{\text{agreed}} - C_{\text{direct}} - F_{\text{channel}}
$$

_(Note:_ $M_{\text{order}}$ _is the order's gross contribution before monthly fixed overhead. Because monthly electricity & space overhead is a fixed_ $\text{Rp } 150{,}000/\text{month}$ _regardless of order count, the recommended default `OQ-04` deducts overhead at the monthly Recap level rather than guessing an arbitrary per-order amortization that shifts retroactively as more orders arrive during the month.)_

### Monthly Recap, 25% Store Cash, and 50/50 Owner Split

For all completed orders $i \in \{1, \dots, N\}$ within a calendar month (based on `completed_at` in `Asia/Jakarta` timezone):

- $O_{\text{monthly}} = 150{,}000$ (fixed electricity and space overhead)

- $E_{\text{other}}$ = sum of operating `expenses` in that month (excluding filament restocks if filament is already expensed per-gram via $C_{\text{filament}}$, to avoid double-counting; flag clearly in UI)

$$
\text{Revenue}_{\text{month}} = \sum_{i=1}^{N} P_{\text{agreed}, i}
$$

$$
\Pi_{\text{net}} = \left(\sum_{i=1}^{N} M_{\text{order}, i}\right) - O_{\text{monthly}} - E_{\text{other}}
$$

Recommended default (`OQ-03`) — **25% store cash calculated on positive monthly net profit** $\Pi_{\text{net}}$:

$$
S_{\text{cash}} = \operatorname{round}\!\left(0.25 \times \max(0, \Pi_{\text{net}})\right)
$$

$$
\Pi_{\text{distributable}} = \max(0, \Pi_{\text{net}}) - S_{\text{cash}}
$$

$$
D_{\text{Reza}} = \left\lfloor \frac{\Pi_{\text{distributable}}}{2} \right\rfloor, \qquad D_{\text{Boris}} = \Pi_{\text{distributable}} - D_{\text{Reza}}
$$

_(If `OQ-03` confirms that 25% store cash is taken from gross revenue or order-level margin instead, `src/lib/pricing.ts` switches cleanly via a single strategy constant `STORE_CASH_BASIS`.)_

## 3.3 Route & API Endpoint Specification

### Public API Endpoints

| Method | Endpoint     | Auth                  | Request Body / Params                                   | Success Response                                                                                                                                                          | Error Codes                                                   |
| ------ | ------------ | --------------------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| `POST` | `/api/track` | Public (Rate-limited) | `{ "orderCode": "ORD-2612-003", "phoneLast4": "8912" }` | `200 OK`: `{ orderCode, orderName, status, statusLabel, deadlineAt, materialName, quantity, agreedPriceIdr?, history: [{ status, statusLabel, publicNote, changedAt }] }` | `400` Validation, `404` Generic not found, `429` Rate limited |

### Admin Auth Endpoints

| Method | Endpoint                 | Auth                  | Request Body                                | Success Response                                   | Error Codes         |
| ------ | ------------------------ | --------------------- | ------------------------------------------- | -------------------------------------------------- | ------------------- |
| `POST` | `/api/admin/auth/login`  | Public (Rate-limited) | `{ "username": "reza", "password": "..." }` | `200 OK` + `Set-Cookie: __Host-3dbore_session=...` | `400`, `401`, `429` |
| `POST` | `/api/admin/auth/logout` | Admin                 | None                                        | `200 OK` + clears cookie & deletes DB session      | `401`               |

### Admin Operational API Endpoints (All Require Valid Admin Session + CSRF Origin Check)

| Method   | Endpoint                                 | Purpose                                                          | Key Payload / Query                                           | Response                                                     |
| -------- | ---------------------------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------- | ------------------------------------------------------------ |
| `GET`    | `/api/admin/dashboard`                   | KPI counts, urgent deadlines, month snapshot                     | `?month=2026-12`                                              | `200 OK` JSON summary                                        |
| `GET`    | `/api/admin/customers`                   | Autocomplete search for repeat customers                         | `?q=budi`                                                     | `200 OK` array of `{ id, fullName, phoneE164, phoneLast4 }`  |
| `GET`    | `/api/admin/orders`                      | Paginated, filterable order list                                 | `?status=&q=&month=&page=1`                                   | `200 OK` `{ items, total, page }`                            |
| `POST`   | `/api/admin/orders`                      | Create new order (+ customer upsert + pricing + initial history) | Order + customer + pricing JSON                               | `201 Created` `{ id, orderCode }`                            |
| `GET`    | `/api/admin/orders/[id]`                 | Full order detail (pricing, history, consent, portfolio, media)  | Path `id` (UUID)                                              | `200 OK` full order aggregate                                |
| `PATCH`  | `/api/admin/orders/[id]`                 | Update order fields, pricing inputs, and/or status               | Partial update JSON + optional `publicStatusNote`             | `200 OK` updated aggregate                                   |
| `PUT`    | `/api/admin/orders/[id]/portfolio`       | Update consent flags, portfolio metadata, and publish state      | `{ consent: {...}, portfolio: {...} }`                        | `200 OK` or `400` if publishing without consent / completion |
| `POST`   | `/api/admin/orders/[id]/media`           | Upload & process image to Vercel Blob                            | `multipart/form-data` (`file`, `altText`, `isPublicApproved`) | `201 Created` media record                                   |
| `DELETE` | `/api/admin/orders/[id]/media/[mediaId]` | Delete photo from Vercel Blob and DB                             | Path params                                                   | `204 No Content`                                             |
| `GET`    | `/api/admin/recap`                       | Monthly or date-range financial recap                            | `?month=2026-12`                                              | `200 OK` full formula breakdown + order list + expenses      |
| `POST`   | `/api/admin/expenses`                    | Add an operating expense                                         | `{ expenseDate, category, description, amountIdr, paidBy }`   | `201 Created`                                                |
| `DELETE` | `/api/admin/expenses/[id]`               | Delete an expense entry                                          | Path `id`                                                     | `204 No Content`                                             |
| `GET`    | `/api/admin/materials`                   | List materials & per-gram rates                                  | None                                                          | `200 OK`                                                     |

## 3.4 Authentication & Session Handling

1. **Two Seeded Admin Accounts:** Reza and Boris each have an individual row in `admins` seeded via a CLI script (`scripts/seed-admins.ts`) with separate strong passwords. There is no public signup route.

2. **Password Hashing:** Uses Node's `crypto.scrypt` ($N = 16384, r = 8, p = 1$, 64-byte key, 16-byte random salt per user) and `crypto.timingSafeEqual` during verification.

3. **Opaque Session Tokens:** On login, generate 32 cryptographically random bytes (`crypto.randomBytes(32).toString('base64url')`). Store only `SHA-256(token)` in `admin_sessions.token_hash`.

4. **Cookie Flags:**

   - Name: `__Host-3dbore_session` (in production HTTPS; fallback `3dbore_session` on `localhost` dev)

   - Attributes: `HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=1209600` (14 days)

5. **Middleware (`src/middleware.ts`):**

   - Intercepts all `/admin/*` (except `/admin/login`) and `/api/admin/*` (except `/api/admin/auth/login`).

   - Validates session cookie against `admin_sessions` (`expires_at > now()`) and attaches `context.locals.admin`.

   - Unauthenticated requests to `/admin/*` receive `302` to `/admin/login`; requests to `/api/admin/*` receive `401 Unauthorized`.

6. **CSRF Protection:** All state-changing requests (`POST`, `PATCH`, `PUT`, `DELETE`) verify that the `Origin` (or `Referer`) header matches `PUBLIC_SITE_URL`.

7. **Brute-Force Protection:** `/api/admin/auth/login` enforces rate limiting (max 5 failed attempts per IP/username per 15 minutes) and returns identical `401` messages (`"Username atau password salah"`).

8. **Password Rotation:** Handled via a local/CI CLI script (`pnpm tsx scripts/reset-admin-password.ts --user reza`) connecting to Neon with admin credentials—appropriate and zero-maintenance for a 2-owner team.

## 3.5 Input Validation & State Machine Rules

All API inputs are validated with **Zod** before touching the database.

### Key Validation Rules

- **Indonesian Phone Normalization:** Strip spaces, dashes, and parentheses; convert leading `08...` to `+628...` and leading `62...` to `+62...`; validate length ($10$ to $15$ digits after `+`). Automatically compute `phone_last4 = normalized.slice(-4)`.

- **Order Code Format (`OQ-01`):** Recommended default `ORD-YYMM-NNN` (e.g., `ORD-2612-003`), generated atomically inside a Postgres transaction using `SELECT COUNT(*) / MAX(seq)` locked per `YYMM` prefix so concurrent entries never collide.

- **Image Uploads:** Accept only `image/jpeg`, `image/png`, `image/webp` verified by **file magic bytes** (not just file extension). Max upload size: `10 MB`. Processed server-side via `sharp` to strip EXIF/GPS metadata, auto-rotate, resize max width to `1600px`, and save as WebP (`quality: 82`).

- **Numeric Guards:** `agreed_price_idr >= 0`, `estimated_grams >= 0`, `actual_grams >= 0`, `quantity >= 1`.

### Recommended Default Order Status State Machine (`OQ-02`)

| Enum Code             | Indonesian Label       | Meaning                                             | Customer Tracking Step |
| --------------------- | ---------------------- | --------------------------------------------------- | ---------------------- |
| `MENUNGGU_KONFIRMASI` | Menunggu Konfirmasi    | Lead received; price/file being reviewed            | 1 — Konfirmasi         |
| `ANTRIAN`             | Masuk Antrian          | Price confirmed; queued for Bambu Lab A1            | 2 — Antrian            |
| `PROSES_CETAK`        | Proses Cetak           | Actively printing (matches existing Sheet)          | 3 — Cetak              |
| `FINISHING`           | Finishing & QC         | Support removal, assembly, quality check            | 4 — Finishing          |
| `SIAP_DIAMBIL`        | Siap Diambil / Dikirim | Ready for Sunter pickup or courier dispatch         | 5 — Siap Kirim         |
| `SELESAI`             | Selesai                | Delivered & closed (eligible for Recap & Portfolio) | 6 — Selesai            |
| `DIBATALKAN`          | Dibatalkan             | Cancelled (excluded from Recap & Portfolio)         | Cancelled badge        |

_Transition Rule:_ Admins can move forward or backward (for real-world reprints/corrections) except that moving _away_ from `SELESAI` automatically sets `portfolio_items.is_published = false` to prevent unfinished or cancelled orders from appearing publicly.

## 3.6 Security & Customer Data Privacy

Because 3D Bore operates in Indonesia and stores customer names, phone numbers, and project photos, V2 applies privacy-by-design practices aligned with **Indonesia's UU PDP (Law No. 27 of 2022)**:

1. **Zero PII Exposure on Tracking:** `/api/track` returns a strict allowlist DTO. It **never** exposes `customers.full_name`, `phone_e164`, `instagram_handle`, `internal_notes`, or any `order_pricing_inputs` cost/margin fields.

2. **Anti-Enumeration on Tracking:**

   - Requires both exact `orderCode` and `phoneLast4`.

   - Returns identical `404` payloads and uniform response timing whether the Order ID does not exist or the last 4 digits do not match.

   - Rate-limited per IP (recommended: 15 attempts per 5 minutes; implemented via lightweight Postgres sliding-window table `rate_limits` or Vercel Edge/Upstash if needed—Postgres table avoids adding a Redis vendor at V2 scale).

3. **Consent-Gated Portfolio Projection:**

   - Every public `/proyek` query includes `WHERE p.is_published = true AND c.consent_granted = true AND o.status = 'SELESAI'`.

   - `serializePublicPortfolioItem(item, consent, media)` strips `media` unless `consent.allow_photos === true` (and `m.is_public_approved === true`), strips specs unless `consent.allow_basic_specs === true`, strips summary unless `consent.allow_project_story === true`, and strips attribution unless `consent.allow_customer_attribution === true`.

   - EXIF metadata (camera model, GPS coordinates of the Sunter workshop or customer prototypes) is stripped before storage in Vercel Blob.

4. **HTTP Security Headers (via `vercel.json` / Astro middleware):**

   - `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`

   - `X-Content-Type-Options: nosniff`

   - `X-Frame-Options: DENY`

   - `Referrer-Policy: strict-origin-when-cross-origin`

   - `Cache-Control: private, no-store` on all `/admin/*` and `/api/admin/*` routes.

## 3.7 Google Sheet One-Time Import & Retirement Plan

To retire the Google Sheet cleanly without data loss, execute a controlled one-time ETL migration via `scripts/import-sheets.ts`:

1. **Export Source Data:** Export the Google Sheet tabs (`Orders`, `Expenses`) as UTF-8 `.csv` files immediately after a brief write freeze agreed by Reza and Boris (`OQ-12`).

2. **Column Mapping & Sanitization:**

   - Map Sheet Order IDs verbatim into `orders.order_code` (preserving historical IDs like `ORD-2612-003`).

   - Normalize customer phone numbers to `phone_e164` and `phone_last4`; deduplicate repeat customers by normalized phone.

   - Map Indonesian status strings (e.g., `"Proses Cetak"` -> `PROSES_CETAK`) via an explicit lookup dictionary; fail loudly on any unmapped status string.

   - Populate `order_pricing_inputs` using historical grams, `Rp 128/g` (or Sheet's recorded rate), and `Rp 10.000` operator fee.

   - Set `order_consents.consent_granted = false` for all imported orders by default (admins can retroactively enable consent only for orders where permission was actually given).

3. **Dry-Run & Reconciliation:**

   - Run `pnpm tsx scripts/import-sheets.ts --dry-run` to output row counts, validation warnings, and calculated monthly totals.

   - Run against a **Neon preview branch** first. Compare `/admin/recap` totals for every historical month against the Google Sheet Dashboard tab. Resolve any discrepancy before production import.

4. **Idempotent Production Import:**

   - Run `pnpm tsx scripts/import-sheets.ts --apply` using `ON CONFLICT (order_code) DO NOTHING` wrapped in a transaction.

5. **Sheet Retirement:**

   - Change the Google Sheet permissions to **View-Only / Archived** and rename it `[ARCHIVED 2026-XX-XX] 3D Bore Ledger`. Retain as a read-only historical backup for 90 days.

## 3.8 Environment Variables & Configuration

| Variable                    | Scope                           | Sensitive | Description                                                                             |
| --------------------------- | ------------------------------- | --------- | --------------------------------------------------------------------------------------- |
| `DATABASE_URL`              | Server (Prod / Preview / Local) | Yes       | Neon Postgres pooled connection string (`sslmode=require`)                              |
| `DATABASE_URL_UNPOOLED`     | CLI Migrations / Import         | Yes       | Neon direct connection string for `drizzle-kit migrate`                                 |
| `BLOB_READ_WRITE_TOKEN`     | Server (Prod / Preview / Local) | Yes       | Vercel Blob storage token for photo uploads/deletions                                   |
| `PUBLIC_SITE_URL`           | Client & Server                 | No        | `https://3dbore.web.id` (used for canonical URLs, tracking links, CSRF `Origin` checks) |
| `PUBLIC_WHATSAPP_NUMBER`    | Client & Server                 | No        | 3D Bore WhatsApp number in `628...` format                                              |
| `APP_TIMEZONE`              | Server                          | No        | `Asia/Jakarta` (for monthly Recap boundaries and Order ID `YYMM`)                       |
| `DEFAULT_FILAMENT_RATE_IDR` | Server                          | No        | `128`                                                                                   |
| `DEFAULT_OPERATOR_FEE_IDR`  | Server                          | No        | `10000`                                                                                 |
| `MONTHLY_OVERHEAD_IDR`      | Server                          | No        | `150000`                                                                                |
| `STORE_CASH_PERCENT`        | Server                          | No        | `25`                                                                                    |

## 3.9 Hosting Architecture & Cost Estimate

| Service                      | Tier                             | Est. Monthly Cost                   | Justification & Upgrade Triggers                                                                                                                                                                                                                                               |
| ---------------------------- | -------------------------------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Vercel**                   | **Pro** (1 seat)                 | **\~\$20 / month**                  | Required for commercial business use (Hobby is strictly non-commercial), provides generous Serverless Function invocations, Edge CDN bandwidth, Preview Deployments, and includes base Vercel Blob allowance.                                                                  |
| **Neon Postgres**            | **Free Tier**                    | **\$0 / month**                     | Includes 0.5 GB storage and 190+ compute hours/month—more than enough for thousands of orders, status logs, and monthly recaps. **Upgrade trigger:** Move to Neon Launch (\~\$19/mo or usage-based) if monthly compute hours exceed 80% of free quota or DB size nears 400 MB. |
| **Vercel Blob**              | Included in Vercel Pro + overage | **\$0–$1 / month**                  | At \~150–300 KB per WebP photo, 1,000 portfolio photos consume \~0.25 GB—well within Pro's included storage/bandwidth tier.                                                                                                                                                    |
| **Domain (`3dbore.web.id`)** | Existing registrar               | **\~\$1 / month** (billed annually) | Existing `.web.id` domain renewal (PANDI registrar).                                                                                                                                                                                                                           |
| **Total Estimated Baseline** |                                  | **\~\$20–$21 / month**              | Scales cleanly with near-zero operational overhead for a 2-person workshop.                                                                                                                                                                                                    |

_(Note: Verify exact current Vercel Pro Blob quota and Neon Free Tier compute limits on billing dashboards before launch.)_

## 3.10 Testing Strategy

| Layer                              | Tooling                           | Scope & Must-Pass Cases                                                                                                                                                                                                                                                                                                                     |
| ---------------------------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Unit Tests**                     | Vitest                            | `src/lib/pricing.ts` (zero-order month, negative profit month where store cash = 0, odd Rupiah 50/50 split rounding, actual vs estimated grams); phone normalizer (`08...`, `+62...`, `62...`, spaces); status state machine; `serializePublicPortfolioItem` consent allowlist filter.                                                      |
| **Integration Tests**              | Vitest + Neon Branch DB           | Auth login/logout/session expiry; CSRF rejection on mismatched Origin; `/api/track` valid match vs wrong last-4 vs non-existent ID; `/api/admin/orders/[id]/portfolio` rejects publishing when `consent_granted = false` or `status != 'SELESAI'`; sequential `order_code` uniqueness under parallel inserts.                               |
| **End-to-End (E2E) Tests**         | Playwright                        | Full lifecycle test: Admin logs in -> creates order -> customer tracks order on `/layanan/lacak` -> admin completes order, uploads photo, grants partial consent, publishes -> `/proyek` shows only allowed fields -> admin revokes consent -> `/proyek` hides item immediately -> `/admin/recap` reflects updated revenue and 50/50 split. |
| **Manual UAT (with Reza & Boris)** | Real mobile devices (Android/iOS) | Verify one-handed order entry speed ($< 90\text{s}$), camera upload from phone, Indonesian copy clarity, and exact rupiah reconciliation against imported Google Sheet months.                                                                                                                                                              |

## 3.11 Deployment & Domain Cutover Plan

### Environments & CI/CD

- **Git Branching:** `main` -> Vercel Production; Pull Requests -> Vercel Preview Deployments connected to isolated **Neon database branches**.

- **Database Migrations:** Run `drizzle-kit migrate` automatically in CI/build step (or controlled pre-deploy GitHub Action) against `DATABASE_URL_UNPOOLED` before promoting production traffic.

### Domain Cutover Runbook (`https://3dbore.web.id`)

1. **T-48h (Staging Verification):** Deploy V2 to a Vercel preview/staging domain (e.g., `v2.3dbore.web.id` or `*.vercel.app`). Seed Reza & Boris accounts. Complete UAT.

2. **T-2h (Sheet Freeze):** Reza and Boris stop editing the Google Sheet (`OQ-12` — recommend a Sunday evening WIB low-traffic window).

3. **T-1h (Production Import & Reconciliation):** Run `scripts/import-sheets.ts --apply` against Production Neon DB. Verify order count and monthly Recap figures match the frozen Sheet.

4. **T-0 (Vercel Cutover):**

   - If V2 lives in the same Vercel project as V1: merge the `v2` branch into `main` to trigger production deployment.

   - If V2 is a new Vercel project: reassign `3dbore.web.id` (and `www.3dbore.web.id` redirect) from the V1 project to the V2 project in Vercel Domains (instant, zero DNS propagation delay because both are on Vercel).

   - Add 301 redirects in `vercel.json` for any legacy V1 URLs that changed paths (including BORE Slicer if applicable, `OQ-08`).

5. **T+15m (Smoke Checks):** Verify HTTPS certificate, static pages, `/layanan/lacak` with a real imported order, `/proyek`, and `/admin/login`.

6. **Rollback Plan:** If a critical defect appears within the first 24 hours, roll back instantly to the previous V1 Vercel deployment via Vercel's one-click **Instant Rollback** and temporarily unfreeze the Google Sheet until resolved.

# Consolidated Open Questions

| ID        | Question                                                                                                                                                                                                                             | Affected Part(s)                          | Recommended Default                                                                                                                                                                                                                                                                                      | Status |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| **OQ-01** | **Order ID format:** Confirm exact format (`ORD-YYMM-NNN`, e.g., `ORD-2612-003`), whether the sequence resets monthly to `001`, and zero-padding width (3 vs 4 digits).                                                              | PRD (1.5, 1.6), TSD (3.1, 3.5)            | `ORD-YYMM-NNN` (Asia/Jakarta month, 3-digit zero-padded sequence resetting monthly at `001`, expanding naturally to 4 digits if $>999$/month).                                                                                                                                                           | Open   |
| **OQ-02** | **Full order status list:** Confirm the complete set of Indonesian statuses beyond `"Proses Cetak"` and which exact status counts as "completed" for Recap and Portfolio eligibility.                                                | PRD (1.5, 1.6), PDD (2.5), TSD (3.1, 3.5) | 7-status enum: `Menunggu Konfirmasi`, `Masuk Antrian`, `Proses Cetak`, `Finishing & QC`, `Siap Diambil / Dikirim`, `Selesai`, `Dibatalkan`. Only `Selesai` counts as completed.                                                                                                                          | Open   |
| **OQ-03** | **25% store cash basis:** Is the 25% store cash calculated from (a) monthly net profit after filament, operator fees, Rp 150k overhead, and expenses, (b) order-level gross margin, or (c) gross revenue?                            | PRD (1.5), TSD (3.2)                      | Calculated as 25% of positive **monthly net profit** ($\Pi_{\text{net}}$) after all direct costs, operator fees, Rp 150.000 overhead, and monthly expenses; remaining 75% split 50/50.                                                                                                                   | Open   |
| **OQ-04** | **Monthly overhead allocation:** Should the Rp 150.000/month electricity & space cost be deducted once at the monthly Recap level, or amortized into each individual order?                                                          | PRD (1.5), TSD (3.2)                      | Deducted once as a fixed line item at the **monthly Recap level** (keeps individual order margins stable and avoids retroactive shifts as monthly order volume grows).                                                                                                                                   | Open   |
| **OQ-05** | **Per-filament cost rates:** Does Rp 128/g apply uniformly to PLA, PETG, TPU, PLA+, and Silk PLA, or do specialty filaments have separate Rp/g rates?                                                                                | PRD (1.5), TSD (3.1, 3.2)                 | Default all materials to `Rp 128/g` in `materials.rate_per_gram_idr`, editable per material in the database and snapshotted onto each order.                                                                                                                                                             | Open   |
| **OQ-06** | **Allowed portfolio fields & customer name:** Which exact fields can be shown on `/proyek`, and may a customer's name/brand/handle ever be displayed if they consent?                                                                | PRD (1.5, 1.6), PDD (2.5), TSD (3.1, 3.6) | Opt-in booleans per field: Photos, Basic Specs (material/color/method), Project Story, and Optional Attribution Label. Customer real name & phone are **never** shown automatically; attribution only displays an explicit approved label (e.g., handle/brand) when `allow_customer_attribution = true`. | Open   |
| **OQ-07** | **Price visibility on Order Tracking:** Should `/layanan/lacak` display the confirmed order price, or hide pricing from the tracking page?                                                                                           | PRD (1.5, 1.6), TSD (3.3)                 | **Show** the agreed total price (`agreed_price_idr`) once price is confirmed (never show internal cost/margin). Make toggleable via a single env/config flag if owners prefer hiding it.                                                                                                                 | Open   |
| **OQ-08** | **BORE Slicer:** What is the current status and intended fate of "BORE Slicer" (keep as a static tool/page, deprecate and redirect to `/layanan`, or fold into Phase 2 `/buat`)?                                                     | PRD (1.4, 1.5), PDD (2.4), TSD (3.11)     | Do not rebuild in V2 Phase 1; if a V1 route exists, 301-redirect it to `/layanan` (or `/buat` placeholder) until owners decide its Phase 2 role.                                                                                                                                                         | Open   |
| **OQ-09** | **Visual design direction:** Should V2 preserve the existing V1 visual identity (logo, colors, typography, light/dark theme) or introduce a redesign?                                                                                | PRD (1.5), PDD (2.3)                      | Preserve 3D Bore's existing V1 brand colors, logo, and tone while standardizing spacing, responsive layouts, and accessible form components in Tailwind CSS.                                                                                                                                             | Open   |
| **OQ-10** | **Legal pages:** Do Reza and Boris want dedicated Indonesian Privacy Policy (`/privasi`) and Terms of Service (`/syarat-ketentuan`) pages at V2 launch (recommended for UU PDP compliance given phone numbers and portfolio photos)? | PRD (1.4, 1.5), PDD (2.4), TSD (3.6)      | Ship concise, plain-Indonesian `/privasi` (covering tracking lookup data and portfolio consent/revocation) and `/syarat-ketentuan` pages at launch or Phase 1.5.                                                                                                                                         | Open   |
| **OQ-11** | **PLA+ and Silk PLA specifications:** What are the confirmed mechanical, thermal, color, and pricing specs for PLA+ and Silk PLA?                                                                                                    | PRD (1.5, 1.6), TSD (3.1)                 | Display PLA+ and Silk PLA on `/tentang/material` with `specs_confirmed = false` showing a `"Tersedia berdasarkan permintaan — detail spesifikasi menyusul"` notice until confirmed.                                                                                                                      | Open   |
| **OQ-12** | **Cutover timing:** What target date and maintenance window will be used to freeze the Google Sheet, run the one-time import, and switch `3dbore.web.id` to V2?                                                                      | PRD (1.9), TSD (3.7, 3.11)                | Schedule a 2-hour Sunday evening window (20:00–22:00 WIB) following successful staging UAT and financial reconciliation.                                                                                                                                                                                 | Open   |
| **OQ-13** | **Operator fee attribution:** When Reza or Boris prints an order, is the Rp 10.000 operator fee paid directly to the owner who operated the print (tracked per owner in Recap), or pooled?                                           | PRD (1.5), TSD (3.1, 3.2)                 | Track `operator_admin_id` on every order and display a separate "Total Operator Fee per Owner" payout summary alongside the 50/50 profit split in `/admin/recap`.                                                                                                                                        | Open   |
| **OQ-14** | **Multi-material / multi-part orders:** Can a single Order ID require two different filaments (e.g., PLA body + TPU gasket) with separate gram weights?                                                                              | TSD (3.1, 3.2)                            | V2 models 1 primary material per order to keep mobile entry fast; record secondary material notes in `internal_notes` and extra cost in `extra_cost_idr` (upgradeable to an `order_line_items` table if $>15\%$ of orders are multi-material).                                                           | Open   |
| **OQ-15** | **Shopee & channel fees:** How should Shopee platform/admin deductions be recorded so Recap net profit matches actual bank settlements?                                                                                              | TSD (3.1, 3.2)                            | Include an optional `channel_fee_idr` field (default `0`) on `order_pricing_inputs`, deducted from order contribution $M_{\text{order}}$.                                                                                                                                                                | Open   |
| **OQ-16** | **Payment / DP tracking:** Does 3D Bore require Down Payment (DP) tracking and should Recap count orders by completion date or full payment (`LUNAS`) date?                                                                          | TSD (3.1, 3.2)                            | Track `payment_status` (`BELUM_BAYAR`, `DP`, `LUNAS`) and `paid_amount_idr`; default Recap to include orders with `status = 'SELESAI'` in the selected month, flagging any completed-but-unpaid orders prominently.                                                                                      | Open   |
