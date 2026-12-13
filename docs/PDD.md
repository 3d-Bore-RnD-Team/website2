# PART 2: Product / System Design Document (PDD)

## 2.1 System Architecture Overview

V2 uses a **single monolithic Astro application** deployed to **Vercel** (`@astrojs/vercel`), combining statically prerendered marketing pages with server-rendered (SSR) routes and JSON API endpoints backed by **Neon Postgres** and **Vercel Blob**.

### Architectural Refinements & Justifications

The following refinements build directly on the proposed technical direction:

1. **Astro Static-by-Default with Per-Route SSR (instead of legacy `output: 'hybrid'`):** In Astro 5+, the legacy `output: 'hybrid'` flag was merged into `output: 'static'`—pages are static by default, and dynamic routes opt into SSR with `export const prerender = false`. This achieves the exact requested hybrid behavior without deprecated config.

2. **Drizzle ORM over Neon Serverless Driver (`@neondatabase/serverless`):** Adding Drizzle ORM provides strict TypeScript types across the schema, pricing engine, and API responses, plus version-controlled SQL migrations (`drizzle-kit`) and fast HTTP/pooled queries suited to Vercel Serverless Functions without heavy runtime overhead (unlike Prisma's binary engine).

3. **Node built-in `crypto.scrypt` + DB-backed opaque sessions:** Instead of native C++ password hashing packages (like `bcrypt` or `argon2`) that occasionally break across serverless runtimes, Node's built-in `crypto.scrypt` provides memory-hard password hashing with zero native dependencies. Storing SHA-256 hashed session tokens in Neon Postgres allows instant session revocation with no third-party auth service.

4. **Portfolio Rendering Strategy (`SSR + HTTP Cache-Control` or On-Demand Revalidation):** `/proyek` and `/proyek/[slug]` should be SSR with short CDN caching (`s-maxage=60, stale-while-revalidate=300`) or direct SSR so that **revoking customer consent hides a project within seconds** rather than waiting for a full static rebuild.

## 2.2 Architecture Diagram

```
flowchart TB
    subgraph Clients["Clients (Mobile & Desktop Browsers)"]
        Cust["Customer Browser\n(Indonesian Public UI)"]
        Admin["Admin Browser\n(Reza & Boris)"]
    end

    subgraph Vercel["Vercel Platform (Pro Plan)"]
        CDN["Vercel Edge CDN\n(Static Assets & Prerendered HTML)"]
        subgraph AstroApp["Hybrid Astro App (TypeScript + Tailwind v4 + React islands / shadcn/ui)"]
            StaticPages["Static Prerendered Pages\n/, /tentang/*, /layanan, /buat"]
            PublicSSR["Public SSR & API\n/layanan/lacak, /proyek/*,\nPOST /api/track"]
            AdminSSR["Admin SSR & API (Auth Middleware)\n/admin/*, /api/admin/*"]
            Domain["Domain Services\n- Pricing Engine\n- Order State Machine\n- Portfolio Consent Filter\n- Session Auth"]
        end
        Blob["Vercel Blob Storage\n(Finished Order & Portfolio Photos)"]
    end

    subgraph Data["Neon Postgres (Free Tier)"]
        DB[("PostgreSQL Database\norders, customers, consents,\nportfolio_items, materials,\npricing_inputs, status_history,\nexpenses, admins, sessions")]
    end

    subgraph External["External Channels (Manual / Links)"]
        WA["WhatsApp / Instagram / Shopee"]
    end

    Cust --> CDN
    CDN --> StaticPages
    Cust --> PublicSSR
    Cust -. "WhatsApp CTA" .-> WA
    Admin --> AdminSSR

    PublicSSR --> Domain
    AdminSSR --> Domain
    Domain --> DB
    AdminSSR --> Blob
    PublicSSR -. "Public Image URLs\n(Consented Only)" .-> Blob

```

## 2.3 Components & Modules

| Module                    | Directory (`src/...`)                                                                   | Responsibility                                                                                                                                                                    |
| ------------------------- | --------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Marketing UI**          | `src/pages/`, `src/components/public/`, `src/content/`                                  | Static Indonesian pages, navigation, footer, material cards, WhatsApp CTA helpers.                                                                                                |
| **Tracking Module**       | `src/pages/layanan/lacak.astro`, `src/pages/api/track.ts`                               | Rate-limited Order ID + phone last-4 lookup, timeline UI, strict DTO projection excluding PII & costs.                                                                            |
| **Portfolio Module**      | `src/pages/proyek/index.astro`, `src/pages/proyek/[slug].astro`, `src/lib/portfolio.ts` | Consent-enforced query layer, field allowlist serializer, category/material filters, image gallery.                                                                               |
| **Admin Portal UI**       | `src/pages/admin/**`, `src/components/admin/`                                           | Dashboard widgets, unified multi-stage Order Form (interactive client islands via React + shadcn/ui + Tailwind v4 on Astro), Recap tables, Expense drawer.                        |
| **Shared UI system**      | `src/ui/components`, `src/ui/lib`, `src/ui/global.css`, `components.json`               | shadcn/ui primitives on React islands, `cn` helper, Tailwind v4 theme variables merged with `design/tokens.json`. Marketing stays static; `client:*` only when interactive.     |
| **Pricing Engine**        | `src/lib/pricing.ts`                                                                    | Pure, unit-tested TypeScript functions computing filament cost, operator fee, order contribution, monthly overhead, 25% store cash, and 50/50 split. Reusable by Phase 2 `/buat`. |
| **Order Funnel Service**  | `src/lib/orders.ts`                                                                     | Atomic DB transactions for creating/updating orders, generating sequential Order IDs, enforcing status transitions, and writing `order_status_history`.                           |
| **Auth & Session Module** | `src/lib/auth.ts`, `src/middleware.ts`                                                  | Protects `/admin/*` and `/api/admin/*`, validates `HttpOnly` session cookies, checks CSRF `Origin` headers, and handles `scrypt` verification.                                    |
| **Media Upload Service**  | `src/lib/media.ts`, `src/pages/api/admin/uploads.ts`                                    | Validates image MIME/size, strips EXIF metadata (via `sharp`), converts to WebP, uploads to Vercel Blob, and deletes blobs on removal.                                            |
| **Sheet Importer (CLI)**  | `scripts/import-sheets.ts`                                                              | Standalone one-time TypeScript ETL script for migrating CSV/XLSX exports from Google Sheets into Neon.                                                                            |

## 2.4 Page Map (User Side & Admin Side)

### User-Side Page Map

| Section             | Page Name (EN / ID)              | URL Route                       | Rendering Mode                                                 | Auth                                 |
| ------------------- | -------------------------------- | ------------------------------- | -------------------------------------------------------------- | ------------------------------------ |
| **Home**            | Homepage / Beranda               | `/`                             | Static (or ISR for featured projects)                          | Public                               |
| **About**           | About / Tentang Kami             | `/tentang`                      | Static                                                         | Public                               |
| **About**           | Learn / Belajar                  | `/tentang/belajar`              | Static                                                         | Public                               |
| **About**           | Material / Material              | `/tentang/material`             | Static (reads material specs from DB at build or typed config) | Public                               |
| **Service**         | Our Services / Layanan Kami      | `/layanan`                      | Static                                                         | Public                               |
| **Service**         | Order Tracking / Lacak Pesanan   | `/layanan/lacak`                | SSR (`prerender = false`)                                      | Public + `(Order ID + Phone Last 4)` |
| **Portfolio**       | Portfolio Index / Proyek         | `/proyek`                       | SSR (`prerender = false`, CDN cached)                          | Public (consented items only)        |
| **Portfolio**       | Portfolio Detail / Detail Proyek | `/proyek/[slug]`                | SSR (`prerender = false`, CDN cached)                          | Public (consented fields only)       |
| **Future**          | Build Your Own / Buat Sendiri    | `/buat`                         | Static (Phase 1 placeholder)                                   | Public                               |
| **Legal** _(OQ-10)_ | Privacy & Terms                  | `/privasi`, `/syarat-ketentuan` | Static                                                         | Public                               |

### Admin-Side Page Map

| Page Name                        | URL Route            | Rendering Mode            | Auth                            |
| -------------------------------- | -------------------- | ------------------------- | ------------------------------- |
| **Login**                        | `/admin/login`       | SSR (`prerender = false`) | Public (redirects if logged in) |
| **Dashboard**                    | `/admin`             | SSR (`prerender = false`) | Admin Session (Reza / Boris)    |
| **Order List**                   | `/admin/orders`      | SSR (`prerender = false`) | Admin Session                   |
| **New Order**                    | `/admin/orders/new`  | SSR (`prerender = false`) | Admin Session                   |
| **Order Detail / Funnel Editor** | `/admin/orders/[id]` | SSR (`prerender = false`) | Admin Session                   |
| **Financial Recap & Expenses**   | `/admin/recap`       | SSR (`prerender = false`) | Admin Session                   |

## 2.5 Core Data Flows

### 2.5.1 Admin Order Funnel Flow (Single Record -> Four Destinations)

```
flowchart LR
    Input["Admin Order Form\n(Single Record Edited Across Lifecycle)"]

    subgraph Stages["Order Lifecycle Updates"]
        S1["1. Pre-Order / Quote\nCustomer, Order Name, Material,\nEst. Grams, Quoted Price, Deadline"]
        S2["2. Production\nStatus Updates, Actual Grams,\nOperator, Internal Notes"]
        S3["3. Post-Completion\nFinal Price, Completion Date,\nPhotos, Consent Flags"]
    end

    Input --> S1 --> S2 --> S3
    S3 --> DB[("1. Neon Postgres\nCanonical Order Record")]

    DB --> Dest2["2. Pricing & Recap Engine\nFilament Cost, Operator Fee,\nMonthly Overhead, 25% Cash, 50/50 Split"]
    DB --> Dest3["3. Customer Tracking\n/layanan/lacak\n(Order ID, Name, Status, Deadline, Price)"]
    DB --> Gate{"Status == Selesai\nAND Consent == True\nAND Published == True?"}
    Gate -- "Yes (Filtered Fields Only)" --> Dest4["4. Public Portfolio\n/proyek & /proyek/[slug]"]
    Gate -- "No" --> Hidden["Remains Private\n(Admin Only)"]

```

### 2.5.2 Consent & Portfolio Publishing Flow

```
sequenceDiagram
    actor Admin as Admin (Reza / Boris)
    participant UI as Order Detail Form (/admin/orders/[id])
    participant API as Admin API (/api/admin/orders/[id]/portfolio)
    participant Media as Media Service (EXIF Strip + WebP)
    participant Blob as Vercel Blob
    participant DB as Neon Postgres
    participant Public as Public /proyek

    Admin->>UI: Upload finished print photos
    UI->>API: POST /api/admin/uploads (multipart/form-data)
    API->>Media: Validate MIME/size, strip EXIF, convert WebP
    Media->>Blob: Put object (orders/{orderId}/{uuid}.webp)
    Blob-->>API: Blob URL
    API->>DB: Insert portfolio_media row
    API-->>UI: Return photo preview

    Admin->>UI: Check "Customer Consented", select allowed fields\n(e.g., Photos, Material, Specs; hide Name), toggle Publish
    UI->>API: PUT /api/admin/orders/[id]/portfolio
    API->>DB: Verify order.status == 'SELESAI' & consent_granted == true
    alt Valid Consent & Completed
        API->>DB: Upsert order_consents & portfolio_items (is_published=true)
        API-->>UI: 200 OK (Live at /proyek/{slug})
    else Missing Consent or Not Completed
        API-->>UI: 400 Bad Request (Cannot publish without consent)
    end

    Public->>DB: SELECT portfolio_items JOIN order_consents WHERE is_published = true
    DB-->>Public: Only rows with consent_granted = true
    Note over Public: Server serializer strips any field\nwhere allow_* flag is false

```

### 2.5.3 Customer Order Tracking Flow

```
sequenceDiagram
    actor Customer
    participant Page as /layanan/lacak
    participant API as POST /api/track
    participant RL as Rate Limiter
    participant DB as Neon Postgres

    Customer->>Page: Enters Order ID (ORD-2612-003) + Phone Last 4 (8912)
    Page->>API: POST /api/track { orderCode, phoneLast4 }
    API->>RL: Check IP rate limit (e.g., 15 req / 5 min)
    alt Rate Limit Exceeded
        RL-->>API: 429 Too Many Requests
        API-->>Page: Show cooldown message
    else Within Limit
        API->>DB: Query orders JOIN customers\nWHERE upper(order_code) = $1 AND customers.phone_last4 = $2
        alt Match Found
            DB-->>API: Order + Status History
            Note over API: Build safe public DTO:\norderCode, orderName, status, deadline,\nmaterialSummary, price (if OQ-07=show), history.\nOmit phone, address, costs, internal notes.
            API-->>Page: 200 OK (Tracking DTO)
            Page-->>Customer: Render status stepper & details
        else No Match
            API-->>Page: 404 Not Found (Generic message)
            Page-->>Customer: "Pesanan tidak ditemukan..."
        end
    end

```

## 2.6 Admin UX & Form Design Notes

Because Reza and Boris operate a physical Bambu Lab A1 workshop, the admin interface must work smoothly **one-handed on a smartphone** as well as on desktop:

1. **Progressive Tabbed/Accordion Order Form (3 Stages, 1 URL):**

   - **Section 1 — Info Pesanan & Pelanggan:** Customer search-or-create combobox (autocomplete existing repeat customers by name/phone), Order Name, Channel (`WhatsApp`, `Instagram`, `Shopee`, `Lainnya`), Service Type (`FDM`, `CAD`, `CNC`), Deadline date picker.

   - **Section 2 — Produksi & Harga:** Material selector (pre-fills Rp/g rate), Estimated Grams vs. Actual Grams, Operator selector (`Reza`, `Boris`), Quoted/Agreed Price, Extra Costs (e.g., hardware/inserts/packaging), and a **sticky live Profit Preview card** showing Filament Cost, Operator Fee, and Estimated Margin in real time.

   - **Section 3 — Status, Foto & Portofolio:** One-tap status stepper buttons (`OQ-02`), internal notes, drag-and-drop / mobile camera upload for photos, and a clearly separated **Consent & Portfolio** card with explicit checkboxes and a `"Pratinjau Kartu Portofolio"` preview showing _exactly_ what the public will see before toggling Publish.

2. **Guardrails Against Mistakes:**

   - Editing an already-completed order's pricing fields shows a subtle warning (`"Perubahan ini akan memperbarui angka Recap bulan terkait"`).

   - Quick-copy button `"Salin Link Lacak"` on every order copies `https://3dbore.web.id/layanan/lacak?id=ORD-2612-003` + a ready-to-paste Indonesian WhatsApp message.

   - Touch targets $\ge 44\text{px}$ height on mobile; numeric inputs use `inputmode="numeric"` / `inputmode="decimal"`.

## 2.7 Architectural Readiness for Phase 2 (`/buat`)

Phase 2 ("Build Your Own") will allow customers to customize a 3D model in the browser and place an order directly through the website. To avoid rework when Phase 2 starts, V2 establishes four clean architectural seams:

1. **Reserved Route & Layout Isolation:** `/buat` is reserved in routing from day one. Because Astro supports Islands Architecture, Phase 2 can mount a heavy client-only WebGL/Three.js or OpenSCAD-WASM island (`client:only="react"`) exclusively on `/buat` with zero JavaScript bundle impact on the rest of the site.

2. **Pure, Framework-Agnostic Pricing Engine (`src/lib/pricing.ts`):** All filament, weight, and fee formulas live in pure TypeScript modules independent of Admin UI components, allowing `/buat` to call the exact same server-side quotation endpoint (`/api/quote` in Phase 2) using estimated volume/weight from the browser geometry.

3. **Extensible Order Intake Schema:** The `orders` table includes `source_channel` (including `'WEB_BUILDER'` in the enum) and a nullable `customizer_payload_json` (`JSONB`) column to store parametric configuration state and generated `.STL`/`.3MF` Blob URLs in Phase 2 without breaking Phase 1 orders.

4. **Blob Namespace Separation:** Vercel Blob paths are prefixed by domain (`portfolio/...` for V2, leaving `customizer-models/...` cleanly isolated for Phase 2 uploads with separate lifecycle/retention rules).
