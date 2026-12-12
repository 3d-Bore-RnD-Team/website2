import { sql } from "drizzle-orm";
import {
  boolean,
  char,
  check,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

const timestamptz = (name: string) => timestamp(name, { withTimezone: true, mode: "string" });

export const admins = pgTable("admins", {
  id: uuid("id").primaryKey().defaultRandom(),
  username: varchar("username", { length: 32 }).notNull().unique(),
  displayName: varchar("display_name", { length: 64 }).notNull(),
  passwordHash: text("password_hash").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
  updatedAt: timestamptz("updated_at").notNull().defaultNow(),
});

export const adminSessions = pgTable(
  "admin_sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    adminId: uuid("admin_id")
      .notNull()
      .references(() => admins.id, { onDelete: "cascade" }),
    tokenHash: char("token_hash", { length: 64 }).notNull(),
    expiresAt: timestamptz("expires_at").notNull(),
    ipAddress: varchar("ip_address", { length: 45 }),
    userAgent: text("user_agent"),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("idx_admin_sessions_token_hash").on(table.tokenHash),
    index("idx_admin_sessions_expires_at").on(table.expiresAt),
  ],
);

export const customers = pgTable(
  "customers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    fullName: varchar("full_name", { length: 120 }).notNull(),
    phoneE164: varchar("phone_e164", { length: 20 }).notNull().unique(),
    phoneLast4: char("phone_last4", { length: 4 }).notNull(),
    instagramHandle: varchar("instagram_handle", { length: 64 }),
    shopeeUsername: varchar("shopee_username", { length: 64 }),
    notes: text("notes"),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
    updatedAt: timestamptz("updated_at").notNull().defaultNow(),
  },
  (table) => [index("idx_customers_phone_last4").on(table.phoneLast4)],
);

export const materials = pgTable("materials", {
  id: uuid("id").primaryKey().defaultRandom(),
  code: varchar("code", { length: 32 }).notNull().unique(),
  name: varchar("name", { length: 64 }).notNull(),
  ratePerGramIdr: integer("rate_per_gram_idr").notNull().default(128),
  specsConfirmed: boolean("specs_confirmed").notNull().default(false),
  specsJson: jsonb("specs_json").$type<Readonly<Record<string, unknown>>>(),
  isActive: boolean("is_active").notNull().default(true),
  sortOrder: smallint("sort_order").notNull().default(0),
  updatedAt: timestamptz("updated_at").notNull().defaultNow(),
});

export const orders = pgTable(
  "orders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderCode: varchar("order_code", { length: 24 }).notNull(),
    customerId: uuid("customer_id")
      .notNull()
      .references(() => customers.id),
    orderName: varchar("order_name", { length: 160 }).notNull(),
    serviceType: varchar("service_type", { length: 16 }).notNull().default("FDM"),
    sourceChannel: varchar("source_channel", { length: 24 }).notNull().default("WHATSAPP"),
    status: varchar("status", { length: 32 }).notNull().default("MENUNGGU_KONFIRMASI"),
    materialId: uuid("material_id").references(() => materials.id),
    materialColor: varchar("material_color", { length: 48 }),
    quantity: integer("quantity").notNull().default(1),
    deadlineAt: date("deadline_at", { mode: "string" }),
    agreedPriceIdr: integer("agreed_price_idr").notNull().default(0),
    paymentStatus: varchar("payment_status", { length: 16 }).notNull().default("BELUM_BAYAR"),
    paidAmountIdr: integer("paid_amount_idr").notNull().default(0),
    operatorAdminId: uuid("operator_admin_id").references(() => admins.id),
    internalNotes: text("internal_notes"),
    customizerPayloadJson: jsonb("customizer_payload_json").$type<Readonly<Record<string, unknown>>>(),
    completedAt: timestamptz("completed_at"),
    createdByAdminId: uuid("created_by_admin_id")
      .notNull()
      .references(() => admins.id),
    updatedByAdminId: uuid("updated_by_admin_id")
      .notNull()
      .references(() => admins.id),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
    updatedAt: timestamptz("updated_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("idx_orders_code").on(table.orderCode),
    index("idx_orders_status").on(table.status),
    index("idx_orders_completed_at").on(table.completedAt),
    index("idx_orders_deadline_at").on(table.deadlineAt),
    index("idx_orders_customer_id").on(table.customerId),
  ],
);

export const orderPricingInputs = pgTable("order_pricing_inputs", {
  orderId: uuid("order_id")
    .primaryKey()
    .references(() => orders.id, { onDelete: "cascade" }),
  estimatedGrams: numeric("estimated_grams", { precision: 8, scale: 2, mode: "number" }).notNull().default(0),
  actualGrams: numeric("actual_grams", { precision: 8, scale: 2, mode: "number" }),
  filamentRateIdr: integer("filament_rate_idr").notNull().default(128),
  operatorFeeIdr: integer("operator_fee_idr").notNull().default(10_000),
  extraCostIdr: integer("extra_cost_idr").notNull().default(0),
  channelFeeIdr: integer("channel_fee_idr").notNull().default(0),
  computedFilamentCostIdr: integer("computed_filament_cost_idr").notNull().default(0),
  computedDirectCostIdr: integer("computed_direct_cost_idr").notNull().default(0),
  computedOrderMarginIdr: integer("computed_order_margin_idr").notNull().default(0),
  updatedAt: timestamptz("updated_at").notNull().defaultNow(),
});

export const orderStatusHistory = pgTable(
  "order_status_history",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    fromStatus: varchar("from_status", { length: 32 }),
    toStatus: varchar("to_status", { length: 32 }).notNull(),
    publicNote: varchar("public_note", { length: 240 }),
    changedByAdminId: uuid("changed_by_admin_id")
      .notNull()
      .references(() => admins.id),
    changedAt: timestamptz("changed_at").notNull().defaultNow(),
  },
  (table) => [index("idx_status_history_order_time").on(table.orderId, table.changedAt.desc())],
);

export const orderConsents = pgTable("order_consents", {
  orderId: uuid("order_id")
    .primaryKey()
    .references(() => orders.id, { onDelete: "cascade" }),
  consentGranted: boolean("consent_granted").notNull().default(false),
  consentChannel: varchar("consent_channel", { length: 32 }),
  consentedAt: timestamptz("consented_at"),
  revokedAt: timestamptz("revoked_at"),
  allowPhotos: boolean("allow_photos").notNull().default(false),
  allowBasicSpecs: boolean("allow_basic_specs").notNull().default(false),
  allowProjectStory: boolean("allow_project_story").notNull().default(false),
  allowCustomerAttribution: boolean("allow_customer_attribution").notNull().default(false),
  publicAttributionLabel: varchar("public_attribution_label", { length: 80 }),
  recordedByAdminId: uuid("recorded_by_admin_id")
    .notNull()
    .references(() => admins.id),
  updatedAt: timestamptz("updated_at").notNull().defaultNow(),
});

export const portfolioItems = pgTable("portfolio_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  orderId: uuid("order_id")
    .notNull()
    .unique()
    .references(() => orders.id, { onDelete: "cascade" }),
  slug: varchar("slug", { length: 120 }).notNull().unique(),
  publicTitle: varchar("public_title", { length: 140 }).notNull(),
  category: varchar("category", { length: 48 }).notNull().default("PROTOTYPE"),
  publicSummary: text("public_summary"),
  publicSpecsJson: jsonb("public_specs_json").$type<Readonly<Record<string, unknown>>>(),
  isFeatured: boolean("is_featured").notNull().default(false),
  isPublished: boolean("is_published").notNull().default(false),
  publishedAt: timestamptz("published_at"),
  updatedAt: timestamptz("updated_at").notNull().defaultNow(),
});

export const portfolioMedia = pgTable("portfolio_media", {
  id: uuid("id").primaryKey().defaultRandom(),
  orderId: uuid("order_id")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  blobUrl: text("blob_url").notNull(),
  blobPathname: text("blob_pathname").notNull(),
  altText: varchar("alt_text", { length: 180 }),
  isCover: boolean("is_cover").notNull().default(false),
  isPublicApproved: boolean("is_public_approved").notNull().default(false),
  sortOrder: smallint("sort_order").notNull().default(0),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
});

export const rateLimits = pgTable(
  "rate_limits",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    bucket: varchar("bucket", { length: 160 }).notNull(),
    attemptedAt: timestamptz("attempted_at").notNull(),
  },
  (table) => [index("idx_rate_limits_bucket_time").on(table.bucket, table.attemptedAt)],
);

export const expenses = pgTable(
  "expenses",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    expenseDate: date("expense_date", { mode: "string" }).notNull(),
    category: varchar("category", { length: 48 }).notNull(),
    description: varchar("description", { length: 200 }).notNull(),
    amountIdr: integer("amount_idr").notNull(),
    paidBy: varchar("paid_by", { length: 24 }).notNull().default("STORE_CASH"),
    createdByAdminId: uuid("created_by_admin_id")
      .notNull()
      .references(() => admins.id),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
  },
  (table) => [check("expenses_amount_idr_positive", sql`${table.amountIdr} > 0`)],
);
