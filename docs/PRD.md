# PART 1: Product Requirements Document (PRD)

## 1.1 Problem Statement & Business Context

3D Bore is an FDM 3D printing and rapid-prototyping service in Sunter, North Jakarta, founded in 2026 by Reza and Boris (operating on a 50/50 profit split after costs). Production currently runs on one Bambu Lab A1 printer using PLA, PETG, and TPU (with PLA+ and Silk PLA listed pending spec confirmation), alongside CNC and CAD work on request. Orders come in primarily via WhatsApp—with prices confirmed before printing—as well as Instagram and Shopee.

Currently, operations and web presence are split across two disconnected tools:

1. **The public site (`https://3dbore.web.id`)** is a static Indonesian Astro site hosted on Vercel with several stub pages and no live operational data.

2. **The operational system of record** is a Google Sheet containing an order ledger (e.g., `ORD-2612-003`, statuses like `"Proses Cetak"`), a dashboard, and an expenses tracker.

This creates four concrete bottlenecks:

- **Duplicate manual work:** Order details live in a spreadsheet, customer status updates require manual WhatsApp replies, and showcasing completed prints on the website requires manual code/content edits.

- **No self-service tracking:** Customers must message WhatsApp to ask whether their print is queued, printing, or ready for pickup/delivery.

- **Portfolio friction & privacy risk:** Publishing finished customer projects to the website is slow and lacks a structured record of what each customer consented to share publicly.

- **Fragile financial tracking:** Spreadsheet formulas for filament cost (Rp 128/g), operator fees (Rp 10.000/order), monthly fixed overhead (Rp 150.000/month), 25% store cash, and the 50/50 owner split are error-prone when edited on mobile between print jobs.

## 1.2 Product Goals

1. **Unify operations into one order funnel:** Enter and update each order once (pre-order, production, post-completion) to drive the database, pricing/cost calculation, customer order tracking, and the public portfolio.

2. **Retire the Google Sheet cleanly:** Import historical orders and expenses once into PostgreSQL and make V2 the sole system of record.

3. **Reduce repetitive WhatsApp status inquiries:** Give customers fast, privacy-safe self-service tracking using their Order ID and the last 4 digits of their phone number.

4. **Build trust through consent-safe social proof:** Automatically surface finished projects on `/proyek` _only_ when explicit customer consent is recorded and _only_ with the customer-approved fields.

5. **Complete the Indonesian marketing site:** Replace all V1 stubs with accurate service, educational, and material information while reserving clean space for the future "Build Your Own" (`/buat`) web customizer.

## 1.3 Users & Personas

| Persona                                         | Profile                                                                                                                          | Primary Goals                                                                                                                                                                                                                          | Pain Points                                                                                                                              | Primary Channels / Devices                                                       |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| **Customer: Maker / Student / Engineer (Budi)** | Engineering student, hobbyist, or SME product designer in Jabodetabek needing functional prototypes, enclosures, or spare parts. | Understand material options (PLA vs PETG vs TPU), confirm price quickly via WhatsApp, check print progress without chasing the seller, and verify print quality via past work.                                                         | Unsure which material fits heat/strength needs; anxious about deadlines; does not want proprietary prototypes published without consent. | Mobile browser (Android/iOS), WhatsApp, Instagram, Shopee.                       |
| **Admin: Co-Founder / Operator (Reza & Boris)** | Runs quoting, slicing, printing on the Bambu Lab A1, finishing, shipping, and bookkeeping for 3D Bore.                           | Log incoming leads fast on phone or laptop, see instant margin/cost checks before quoting, update print status in two taps, record consent & upload finished photos, and view accurate monthly 25% store cash and 50/50 profit splits. | Switching between Google Sheets, WhatsApp, and git deploys; spreadsheet formula breakage on mobile; manually compiling monthly recaps.   | Mobile browser (at the printer desk) and desktop browser (during slicing/recap). |

## 1.4 Scope by Phase

| Phase                                  | Scope Summary                                                                                                                                                                  | Key Deliverables                                                                                                                                                                                           |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Phase 1: V2 Launch (Core Platform)** | Replace V1 stubs, launch Neon-backed Admin Order Funnel, self-service Order Tracking, consent-gated Portfolio (`/proyek`), and Financial Recap. Migrate & retire Google Sheet. | All User-side pages (Indonesian), Admin Dashboard, Order Input/Edit funnel, Recap, Auth for Reza & Boris, one-time Sheet import, reserved `/buat` placeholder.                                             |
| **Phase 1.5: Post-Launch Hardening**   | Fast follow-ups based on 30 days of live usage and resolved Open Questions.                                                                                                    | Confirmed PLA+/Silk PLA specs (`OQ-11`), legal pages (`OQ-10`), BORE Slicer disposition (`OQ-08`), CSV export from Recap, WhatsApp quick-reply message templates with pre-filled tracking links.           |
| **Phase 2: Build Your Own (`/buat`)**  | Browser-based 3D customization and direct ordering workflow.                                                                                                                   | Interactive 3D configurator at `/buat`, live instant pricing using shared pricing engine, draft-to-order intake feeding directly into the Admin Order Funnel. _(Not designed in detail in this document.)_ |

## 1.5 Feature Requirements by Page

All public-facing copy and UI labels remain in **Bahasa Indonesia**. Admin UI labels default to Bahasa Indonesia with clear operational terms (matching existing sheet statuses like `"Proses Cetak"`).

### User-Side Pages

| Page                          | Route                        | Purpose & Functional Requirements                                                                                                                                                                                                                                                                                                                                                                        |
| ----------------------------- | ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Homepage**                  | `/`                          | Hero value proposition (3D printing & rapid prototyping in Sunter, North Jakarta), primary WhatsApp CTA, quick link to Order Tracking, service highlights (FDM, CAD/CNC on request), featured published projects pulled from Portfolio (or curated static/cached subset), and links to Instagram/Shopee.                                                                                                 |
| **About**                     | `/tentang`                   | Story of 3D Bore (founded 2026 by Reza & Boris), workshop location (Sunter, North Jakarta), equipment overview (Bambu Lab A1), ordering workflow (WhatsApp-first, price confirmed before printing), and contact links.                                                                                                                                                                                   |
| **Learn**                     | `/tentang/belajar`           | Beginner-friendly Indonesian guides covering how FDM works, file formats (`.STL`, `.STEP`, `.3MF`), design tips (wall thickness, overhangs, tolerances), and how to request a quote.                                                                                                                                                                                                                     |
| **Material**                  | `/tentang/material`          | Structured comparison of supported materials: **PLA, PETG, TPU** (full confirmed specs: strength, flexibility, heat resistance, recommended use cases). **PLA+ and Silk PLA** displayed with a `"Tersedia — spesifikasi detail menyusul"` / `"Hubungi kami untuk detail"` badge until confirmed (`OQ-11`).                                                                                               |
| **Our Services**              | `/layanan`                   | Detailed breakdown of core FDM 3D printing (Bambu Lab A1 build volume/capabilities), on-request CAD modeling and CNC machining, how pricing works (weight/material/complexity confirmed via WhatsApp before print), turnaround expectations, and direct WhatsApp quote CTA.                                                                                                                              |
| **Order Tracking**            | `/layanan/lacak`             | Lookup form requiring **Order ID** (e.g., `ORD-2612-003`) + **last 4 digits of customer phone number**. On valid match, displays: Order ID, Order Name, Current Status + status timeline/progress bar, Target Deadline, Material/Quantity summary, and Agreed Price _(subject to `OQ-07`; default: shown once confirmed)_. Never displays internal costs, margins, phone numbers, or other customer PII. |
| **Portfolio**                 | `/proyek` & `/proyek/[slug]` | Filterable gallery (by material/category) of completed orders where `consent_granted = true` and `is_published = true`. Detail view renders **only** fields explicitly allowed by the customer's consent record (e.g., photos, project title, material, print summary, optional anonymized/approved attribution; see `OQ-06`).                                                                           |
| **Build Your Own (Reserved)** | `/buat`                      | Phase 2 reserved route. In V2 launch, displays a clean Indonesian `"Segera Hadir"` (Coming Soon) page explaining the upcoming browser customizer with a CTA to WhatsApp for custom CAD/3D orders today.                                                                                                                                                                                                  |

### Admin-Side Pages (Reza & Boris Only)

| Page                              | Route                                                      | Purpose & Functional Requirements                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| --------------------------------- | ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Admin Login**                   | `/admin/login`                                             | Username/email + password form for Reza and Boris. No self-registration, no password-reset email flow needed (handled via CLI/DB reset by owners). Redirects authenticated sessions to `/admin`.                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| **Dashboard**                     | `/admin`                                                   | Operational at-a-glance hub: active order counts by status, upcoming deadlines (overdue / due within 48h), quick "+ Pesanan Baru" button, current month revenue/estimated net profit snapshot, and quick search/jump to any order by ID or customer name.                                                                                                                                                                                                                                                                                                                                                                                                  |
| **Order Data Input & Management** | `/admin/orders`, `/admin/orders/new`, `/admin/orders/[id]` | Filterable order list + unified single-order lifecycle editor. Supports creating and updating one record across three stages: **(1) Pre-Order/Quote** (customer info, channel, order name, deadline, material, estimated weight, pricing inputs, quoted price), **(2) Production** (status updates with automatic history log, actual filament weight, operator attribution, notes), **(3) Post-Completion & Portfolio** (final payment/completion date, photo upload to Vercel Blob, structured customer consent checkboxes, field-level visibility toggles, publish/unpublish toggle to `/proyek`). Live cost & margin preview updates as inputs change. |
| **Recap**                         | `/admin/recap`                                             | Monthly and custom-period financial ledger: total completed orders, total revenue, total filament weight & cost, total operator fees, fixed monthly overhead (Rp 150.000/month), ad-hoc logged expenses (migrated from Sheet's Expenses tab), net profit calculation, 25% store cash allocation (`OQ-03`), and 50/50 split between Reza and Boris. Includes expense entry/edit modal and period selector.                                                                                                                                                                                                                                                  |

## 1.6 User Stories & Acceptance Criteria

### Epic A: Public Discovery & Quoting

- **US-A1 (Material Comparison):** As a customer, I want to compare PLA, PETG, and TPU on `/tentang/material` so I can choose the right filament before messaging WhatsApp.

  - _AC:_ Page statically renders specs for PLA, PETG, and TPU in Indonesian; PLA+ and Silk PLA are clearly marked as unconfirmed/on-inquiry (`OQ-11`); includes a WhatsApp CTA button.

- **US-A2 (Service Inquiry):** As a customer, I want to understand FDM, CAD, and CNC services on `/layanan` and open WhatsApp with a pre-filled inquiry message.

  - _AC:_ Page lists FDM capabilities and notes CAD/CNC are "berdasarkan permintaan" (on request); CTA links to `https://wa.me/...` with an encoded Indonesian starter message.

### Epic B: Self-Service Order Tracking

- **US-B1 (Order Lookup):** As a customer, I want to check my order status on `/layanan/lacak` using my Order ID and the last 4 digits of my phone number.

  - _AC:_ Submitting a valid `(order_code, phone_last4)` pair returns the order name, current status, status history timestamps, deadline, and confirmed price (`OQ-07`). Submitting a mismatched pair returns a generic Indonesian error (`"Pesanan tidak ditemukan. Periksa kembali ID Pesanan dan 4 digit terakhir nomor HP Anda."`) without revealing whether the Order ID exists.

- **US-B2 (Deep-Link Support):** As an admin, I want to send a customer a link like `/layanan/lacak?id=ORD-2612-003` so they only need to type the last 4 digits of their phone number.

  - _AC:_ Query param `id` pre-fills the Order ID input; lookup still requires submitting the last 4 phone digits (never auto-reveals order data from URL alone).

### Epic C: Unified Admin Order Funnel

- **US-C1 (Create Quote / Order):** As Reza or Boris, I want to enter a new order once before printing begins and immediately see the estimated filament cost, operator fee, and profit margin.

  - _AC:_ Saving generates the next sequential Order ID (default `ORD-YYMM-NNN`, `OQ-01`), persists customer + order + pricing inputs in Postgres, and immediately enables lookup on `/layanan/lacak`.

- **US-C2 (Update Production Status):** As an admin, I want to advance an order's status (e.g., to `"Proses Cetak"`) and enter actual filament grams used after slicing/printing.

  - _AC:_ Changing status appends a timestamped row with `changed_by_admin_id` to `order_status_history`; updating actual grams recalculates order cost and margin immediately and reflects on both Dashboard and Recap.

### Epic D: Consent-Gated Portfolio Publishing

- **US-D1 (Record Customer Consent):** As an admin, I want to record whether the customer consented to showcase their finished order and specify exactly which fields are permitted.

  - _AC:_ The "Publish to Portfolio" toggle is **disabled** (and rejected server-side with `400 Bad Request`) unless (a) the order status is completed (`Selesai`), and (b) `consent_granted` is explicitly `true` with consent timestamp/channel recorded.

- **US-D2 (Field-Level Projection):** As a customer who allowed photos and material specs but not my name or price, I want my project on `/proyek` to show only what I approved.

  - _AC:_ Public `/proyek` queries and API responses strictly filter fields based on the order's `order_consents` flags; disallowed fields are stripped on the server before HTML/JSON rendering. Revoking consent immediately hides the item from `/proyek`.

### Epic E: Financial Recap & Sheet Retirement

- **US-E1 (Monthly Financial Recap):** As Reza or Boris, I want to view the monthly financial breakdown—including the Rp 150.000 fixed overhead, ad-hoc expenses, 25% store cash, and 50/50 split—on `/admin/recap`.

  - _AC:_ Selecting a month (e.g., `2026-12`) aggregates all completed/paid orders in that period, lists expenses, displays the exact formula breakdown, and matches the historical Google Sheet totals for imported months within $\text{Rp } 1$ rounding tolerance.

## 1.7 Non-Goals

To keep V2 focused and shippable, the following are explicitly **out of scope** for V2:

- **No online payment gateway / checkout** (Midtrans, Xendit, Shopee API integration). Ordering remains WhatsApp-first with manual payment verification.

- **No customer accounts or customer logins.** Tracking uses stateless Order ID + last 4 phone digits.

- **No third-party CMS** (Sanity, Strapi, Contentful) and **no third-party auth provider** (Clerk, Auth0, Supabase Auth).

- **No automated 3D file slicing / server-side STL parsing** or live Bambu Lab A1 printer telemetry/MQTT integration.

- **No multi-language (English/Indonesian) toggle** on the public site; V2 stays Indonesian.

- **No detailed design or build of `/buat` (Build Your Own)** in Phase 1.

## 1.8 Success Metrics

| Metric                        | Measurement Method                                                  | Target (60 Days Post-Launch)                                                |
| ----------------------------- | ------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| **Google Sheet Retirement**   | 100% of new orders & expenses logged exclusively in V2 Admin        | 0 new rows added to Google Sheet after cutover + 7 days                     |
| **Admin Order Entry Time**    | Timed logging from WhatsApp confirmation to saved order             | $< 90\text{ seconds}$ per order on mobile                                   |
| **Tracking Adoption**         | Ratio of unique order tracking lookups to total active orders       | $\ge 60\%$ of orders checked at least once via `/layanan/lacak`             |
| **Portfolio Growth**          | Count of consented completed orders published to `/proyek`          | $\ge 40\%$ of consented completed orders published within 48h of completion |
| **Consent Compliance**        | Audit of published `/proyek` items against `order_consents` records | $100\%$ compliance (zero unconsented items or leaked fields)                |
| **Site Performance (Public)** | Lighthouse Mobile Performance score on static marketing pages       | $\ge 90$ on `/`, `/layanan`, `/tentang/material`, `/proyek`                 |

## 1.9 Phased Roadmap

| Milestone                                 | Duration (Est.) | Focus                                                                                                                                                 |
| ----------------------------------------- | --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| **M0: Discovery & Decision Lock**         | 3–5 days        | Resolve critical Open Questions (`OQ-01` to `OQ-07`, `OQ-12`), inspect existing Google Sheet export & V1 Astro repo.                                  |
| **M1: Foundation & Schema**               | Week 1          | Astro hybrid setup on Vercel, Neon Postgres + Drizzle schema & migrations, Admin Auth (Reza & Boris), Tailwind layout shell (Tailwind v4 + shadcn/ui React islands on Astro; not Next.js). |
| **M2: Admin Order Funnel & Recap**        | Weeks 2–3       | Order CRUD, live pricing calculator, status history, Vercel Blob photo uploads, consent editor, Expenses & Monthly Recap.                             |
| **M3: Public Site, Tracking & Portfolio** | Week 4          | Complete all Indonesian static pages, build SSR `/layanan/lacak` and consent-filtered `/proyek`, add `/buat` placeholder.                             |
| **M4: Sheet Import, QA & Cutover**        | Week 5          | Dry-run Google Sheet ETL, reconcile figures with Reza & Boris, Playwright E2E + security checks, production cutover of `3dbore.web.id`, retire Sheet. |
| **M5: Phase 1.5 Polish & Phase 2 Prep**   | Post-Launch     | Finalize PLA+/Silk PLA specs (`OQ-11`), legal pages (`OQ-10`), and begin `/buat` technical discovery.                                                 |
