import { and, count, desc, eq, gte, ilike, like, lt, or, sql } from "drizzle-orm";
import type { PricingInput } from "../pricing.ts";
import { priceOrder } from "../pricing.ts";
import { ORDER_PAGE_SIZE, likePattern, pageOffset, publishDecision, slugify } from "../orders-rules.ts";
import { orderCodeAt } from "../order-code.ts";
import { requiredRow } from "../rows.ts";
import { isCompletedStatus, transitionOrder, type OrderStatus } from "../status.ts";
import type { AppDatabase } from "./accounts.ts";
import {
  customers,
  expenses,
  materials,
  orderConsents,
  orderPricingInputs,
  orderStatusHistory,
  orders,
  portfolioItems,
  portfolioMedia,
} from "./schema.ts";

interface NewCustomer {
  readonly fullName: string;
  readonly phoneE164: string;
  readonly phoneLast4: string;
  readonly instagramHandle: string | null;
  readonly shopeeUsername: string | null;
  readonly notes: string | null;
}

export interface NewOrderInput {
  readonly adminId: string;
  readonly now: Date;
  readonly timeZone: string;
  readonly customer: NewCustomer;
  readonly orderName: string;
  readonly serviceType: string;
  readonly sourceChannel: string;
  readonly materialCode: string | null;
  readonly materialColor: string | null;
  readonly quantity: number;
  readonly deadlineAt: string | null;
  readonly agreedPriceIdr: number;
  readonly paymentStatus: string;
  readonly paidAmountIdr: number;
  readonly pricing: PricingInput;
  readonly internalNotes: string | null;
}

const sequencesFor = (codes: readonly { readonly orderCode: string }[], prefix: string): number[] =>
  codes.flatMap((row) => {
    const suffix = row.orderCode.slice(prefix.length);
    return /^\d+$/.test(suffix) ? [Number(suffix)] : [];
  });

export const createOrder = async (db: AppDatabase, input: NewOrderInput) => {
  return db.transaction(async (tx) => {
    const prefix = orderCodeAt(input.now, [], input.timeZone).slice(0, 9);
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${prefix}))`);
    const existingCodes = await tx
      .select({ orderCode: orders.orderCode })
      .from(orders)
      .where(like(orders.orderCode, `${prefix}%`));
    const orderCode = orderCodeAt(input.now, sequencesFor(existingCodes, prefix), input.timeZone);
    const material =
      input.materialCode === null
        ? null
        : (
            await tx
              .select({ id: materials.id })
              .from(materials)
              .where(eq(materials.code, input.materialCode))
              .limit(1)
          )[0];
    if (input.materialCode !== null && material === undefined) return { error: "material" as const };
    const foundCustomer = (
      await tx
        .select({ id: customers.id })
        .from(customers)
        .where(eq(customers.phoneE164, input.customer.phoneE164))
        .limit(1)
    )[0];
    const now = input.now.toISOString();
    const customerId =
      foundCustomer === undefined
        ? requiredRow(
            await tx
              .insert(customers)
              .values({ ...input.customer, updatedAt: now })
              .returning({ id: customers.id }),
          ).id
        : foundCustomer.id;
    if (foundCustomer !== undefined) {
      await tx
        .update(customers)
        .set({
          fullName: input.customer.fullName,
          phoneLast4: input.customer.phoneLast4,
          instagramHandle: input.customer.instagramHandle,
          shopeeUsername: input.customer.shopeeUsername,
          notes: input.customer.notes,
          updatedAt: now,
        })
        .where(eq(customers.id, customerId));
    }
    const priced = priceOrder(input.pricing);
    const created = requiredRow(
      await tx
        .insert(orders)
        .values({
          orderCode,
          customerId,
          orderName: input.orderName,
          serviceType: input.serviceType,
          sourceChannel: input.sourceChannel,
          materialId: material === null || material === undefined ? null : material.id,
          materialColor: input.materialColor,
          quantity: input.quantity,
          deadlineAt: input.deadlineAt,
          agreedPriceIdr: input.agreedPriceIdr,
          paymentStatus: input.paymentStatus,
          paidAmountIdr: input.paidAmountIdr,
          internalNotes: input.internalNotes,
          createdByAdminId: input.adminId,
          updatedByAdminId: input.adminId,
          updatedAt: now,
        })
        .returning({ id: orders.id }),
    );
    await tx.insert(orderPricingInputs).values({
      orderId: created.id,
      estimatedGrams: input.pricing.estimatedGrams,
      actualGrams: input.pricing.actualGrams,
      filamentRateIdr: input.pricing.filamentRateIdr,
      operatorFeeIdr: input.pricing.operatorFeeIdr,
      extraCostIdr: input.pricing.extraCostIdr,
      channelFeeIdr: input.pricing.channelFeeIdr,
      computedFilamentCostIdr: priced.filamentCostIdr,
      computedDirectCostIdr: priced.directCostIdr,
      computedOrderMarginIdr: priced.orderMarginIdr,
      updatedAt: now,
    });
    await tx.insert(orderStatusHistory).values({
      orderId: created.id,
      fromStatus: null,
      toStatus: "MENUNGGU_KONFIRMASI",
      changedByAdminId: input.adminId,
      changedAt: now,
    });
    return { id: created.id, orderCode };
  });
};

export interface OrderListQuery {
  readonly status: string | null;
  readonly pattern: string | null;
  readonly start: string | null;
  readonly end: string | null;
  readonly page: number;
}

const orderFilters = (query: OrderListQuery) => {
  const filters = [];
  if (query.status !== null) filters.push(eq(orders.status, query.status));
  if (query.start !== null && query.end !== null) {
    filters.push(and(gte(orders.createdAt, query.start), lt(orders.createdAt, query.end)));
  }
  if (query.pattern !== null) {
    const pattern = likePattern(query.pattern);
    filters.push(
      or(
        ilike(orders.orderCode, pattern),
        ilike(orders.orderName, pattern),
        ilike(customers.fullName, pattern),
      ),
    );
  }
  return filters;
};

export const listOrders = async (db: AppDatabase, query: OrderListQuery) => {
  const filters = orderFilters(query);
  const where = filters.length === 0 ? undefined : and(...filters);
  const rows = await db
    .select({
      id: orders.id,
      orderCode: orders.orderCode,
      orderName: orders.orderName,
      status: orders.status,
      deadlineAt: orders.deadlineAt,
      agreedPriceIdr: orders.agreedPriceIdr,
      customerName: customers.fullName,
      createdAt: orders.createdAt,
    })
    .from(orders)
    .innerJoin(customers, eq(orders.customerId, customers.id))
    .where(where)
    .orderBy(desc(orders.createdAt))
    .limit(ORDER_PAGE_SIZE)
    .offset(pageOffset(query.page));
  const total = requiredRow(
    await db
      .select({ total: count() })
      .from(orders)
      .innerJoin(customers, eq(orders.customerId, customers.id))
      .where(where),
  ).total;
  return { items: rows, total, page: query.page };
};

export const searchCustomers = async (db: AppDatabase, query: string) => {
  if (query.trim() === "") return [];
  const pattern = likePattern(query.trim());
  return db
    .select({
      id: customers.id,
      fullName: customers.fullName,
      phoneE164: customers.phoneE164,
      phoneLast4: customers.phoneLast4,
    })
    .from(customers)
    .where(or(ilike(customers.fullName, pattern), ilike(customers.phoneE164, pattern)))
    .limit(20);
};

export const listMaterials = async (db: AppDatabase) =>
  db
    .select({
      id: materials.id,
      code: materials.code,
      name: materials.name,
      ratePerGramIdr: materials.ratePerGramIdr,
      specsConfirmed: materials.specsConfirmed,
      isActive: materials.isActive,
      sortOrder: materials.sortOrder,
    })
    .from(materials)
    .orderBy(materials.sortOrder);

export const getOrder = async (db: AppDatabase, id: string) => {
  const order = (
    await db
      .select()
      .from(orders)
      .innerJoin(customers, eq(orders.customerId, customers.id))
      .where(eq(orders.id, id))
      .limit(1)
  )[0];
  if (order === undefined) return null;
  const pricing =
    (await db.select().from(orderPricingInputs).where(eq(orderPricingInputs.orderId, id)).limit(1))[0] ??
    null;
  const history = await db
    .select()
    .from(orderStatusHistory)
    .where(eq(orderStatusHistory.orderId, id))
    .orderBy(desc(orderStatusHistory.changedAt));
  const consent =
    (await db.select().from(orderConsents).where(eq(orderConsents.orderId, id)).limit(1))[0] ?? null;
  const portfolio =
    (await db.select().from(portfolioItems).where(eq(portfolioItems.orderId, id)).limit(1))[0] ?? null;
  const media = await db
    .select()
    .from(portfolioMedia)
    .where(eq(portfolioMedia.orderId, id))
    .orderBy(portfolioMedia.sortOrder);
  const material =
    order.orders.materialId === null
      ? null
      : requiredRow(
          await db.select().from(materials).where(eq(materials.id, order.orders.materialId)).limit(1),
        );
  return {
    order: order.orders,
    customer: order.customers,
    pricing,
    history,
    consent,
    portfolio,
    media,
    material,
  };
};

export interface OrderPatch {
  readonly adminId: string;
  readonly now: Date;
  readonly orderName?: string | undefined;
  readonly materialColor?: string | null | undefined;
  readonly quantity?: number | undefined;
  readonly deadlineAt?: string | null | undefined;
  readonly agreedPriceIdr?: number | undefined;
  readonly paymentStatus?: string | undefined;
  readonly paidAmountIdr?: number | undefined;
  readonly operatorAdminId?: string | null | undefined;
  readonly internalNotes?: string | null | undefined;
  readonly status?: OrderStatus | undefined;
  readonly publicStatusNote?: string | null | undefined;
  readonly pricing?:
    | {
        readonly estimatedGrams?: number | undefined;
        readonly actualGrams?: number | null | undefined;
        readonly filamentRateIdr?: number | undefined;
        readonly operatorFeeIdr?: number | undefined;
        readonly extraCostIdr?: number | undefined;
        readonly channelFeeIdr?: number | undefined;
      }
    | undefined;
}

export const patchOrder = async (db: AppDatabase, id: string, patch: OrderPatch) => {
  const current = (await db.select().from(orders).where(eq(orders.id, id)).limit(1))[0];
  if (current === undefined) return null;
  const now = patch.now.toISOString();
  const nextStatus = patch.status ?? (current.status as OrderStatus);
  const transition =
    patch.status === undefined || patch.status === current.status
      ? null
      : transitionOrder(current.status as OrderStatus, patch.status);
  let completedAt = current.completedAt;
  if (nextStatus === "SELESAI" && current.status !== "SELESAI") completedAt = now;
  if (nextStatus !== "SELESAI" && current.status === "SELESAI") completedAt = null;
  await db
    .update(orders)
    .set({
      orderName: patch.orderName ?? current.orderName,
      materialColor: patch.materialColor === undefined ? current.materialColor : patch.materialColor,
      quantity: patch.quantity ?? current.quantity,
      deadlineAt: patch.deadlineAt === undefined ? current.deadlineAt : patch.deadlineAt,
      agreedPriceIdr: patch.agreedPriceIdr ?? current.agreedPriceIdr,
      paymentStatus: patch.paymentStatus ?? current.paymentStatus,
      paidAmountIdr: patch.paidAmountIdr ?? current.paidAmountIdr,
      operatorAdminId: patch.operatorAdminId === undefined ? current.operatorAdminId : patch.operatorAdminId,
      internalNotes: patch.internalNotes === undefined ? current.internalNotes : patch.internalNotes,
      status: nextStatus,
      completedAt,
      updatedByAdminId: patch.adminId,
      updatedAt: now,
    })
    .where(eq(orders.id, id));
  if (transition !== null) {
    await db.insert(orderStatusHistory).values({
      orderId: id,
      fromStatus: transition.from,
      toStatus: transition.to,
      publicNote: patch.publicStatusNote ?? null,
      changedByAdminId: patch.adminId,
      changedAt: now,
    });
    if (transition.unpublishPortfolio) {
      await db
        .update(portfolioItems)
        .set({ isPublished: false, updatedAt: now })
        .where(eq(portfolioItems.orderId, id));
    }
  }
  if (patch.pricing !== undefined) {
    const currentPricing = (
      await db.select().from(orderPricingInputs).where(eq(orderPricingInputs.orderId, id)).limit(1)
    )[0];
    if (currentPricing !== undefined) {
      const pricing: PricingInput = {
        estimatedGrams: patch.pricing.estimatedGrams ?? currentPricing.estimatedGrams,
        actualGrams:
          patch.pricing.actualGrams === undefined ? currentPricing.actualGrams : patch.pricing.actualGrams,
        filamentRateIdr: patch.pricing.filamentRateIdr ?? currentPricing.filamentRateIdr,
        operatorFeeIdr: patch.pricing.operatorFeeIdr ?? currentPricing.operatorFeeIdr,
        extraCostIdr: patch.pricing.extraCostIdr ?? currentPricing.extraCostIdr,
        channelFeeIdr: patch.pricing.channelFeeIdr ?? currentPricing.channelFeeIdr,
        agreedPriceIdr: patch.agreedPriceIdr ?? current.agreedPriceIdr,
      };
      const priced = priceOrder(pricing);
      await db
        .update(orderPricingInputs)
        .set({
          ...pricing,
          computedFilamentCostIdr: priced.filamentCostIdr,
          computedDirectCostIdr: priced.directCostIdr,
          computedOrderMarginIdr: priced.orderMarginIdr,
          updatedAt: now,
        })
        .where(eq(orderPricingInputs.orderId, id));
    }
  }
  return { id, completed: isCompletedStatus(nextStatus) };
};

export interface PortfolioUpdate {
  readonly adminId: string;
  readonly now: Date;
  readonly consentGranted: boolean;
  readonly consentChannel: string | null;
  readonly allowPhotos: boolean;
  readonly allowBasicSpecs: boolean;
  readonly allowProjectStory: boolean;
  readonly allowCustomerAttribution: boolean;
  readonly publicAttributionLabel: string | null;
  readonly publicTitle: string;
  readonly category: string;
  readonly publicSummary: string | null;
  readonly publicSpecs: Readonly<Record<string, unknown>> | null;
  readonly isFeatured: boolean;
  readonly isPublished: boolean;
}

export const savePortfolio = async (db: AppDatabase, orderId: string, input: PortfolioUpdate) => {
  const order = (await db.select().from(orders).where(eq(orders.id, orderId)).limit(1))[0];
  if (order === undefined) return null;
  const existingPortfolio = (
    await db
      .select({ id: portfolioItems.id, isPublished: portfolioItems.isPublished })
      .from(portfolioItems)
      .where(eq(portfolioItems.orderId, orderId))
      .limit(1)
  )[0];
  const decision = publishDecision(
    order.status as OrderStatus,
    input.consentGranted,
    input.isPublished,
    existingPortfolio?.isPublished === true,
  );
  if (!decision.ok) return { error: "publish" as const };
  const now = input.now.toISOString();
  const existingConsent = (
    await db.select().from(orderConsents).where(eq(orderConsents.orderId, orderId)).limit(1)
  )[0];
  const consentValues = {
    consentGranted: input.consentGranted,
    consentChannel: input.consentChannel,
    consentedAt: input.consentGranted ? (existingConsent?.consentedAt ?? now) : null,
    revokedAt: input.consentGranted ? null : now,
    allowPhotos: input.allowPhotos,
    allowBasicSpecs: input.allowBasicSpecs,
    allowProjectStory: input.allowProjectStory,
    allowCustomerAttribution: input.allowCustomerAttribution,
    publicAttributionLabel: input.publicAttributionLabel,
    recordedByAdminId: input.adminId,
    updatedAt: now,
  };
  if (existingConsent === undefined) {
    await db.insert(orderConsents).values({ orderId, ...consentValues });
  } else {
    await db.update(orderConsents).set(consentValues).where(eq(orderConsents.orderId, orderId));
  }
  const base = slugify(input.publicTitle);
  const taken = (
    await db
      .select({ orderId: portfolioItems.orderId })
      .from(portfolioItems)
      .where(eq(portfolioItems.slug, base))
      .limit(1)
  )[0];
  const slug = taken === undefined || taken.orderId === orderId ? base : `${base}-${orderId.slice(0, 8)}`;
  const portfolioValues = {
    slug,
    publicTitle: input.publicTitle,
    category: input.category,
    publicSummary: input.publicSummary,
    publicSpecsJson: input.publicSpecs,
    isFeatured: input.isFeatured,
    isPublished: decision.isPublished,
    publishedAt: decision.isPublished ? now : null,
    updatedAt: now,
  };
  if (existingPortfolio === undefined) {
    await db.insert(portfolioItems).values({ orderId, ...portfolioValues });
  } else {
    await db.update(portfolioItems).set(portfolioValues).where(eq(portfolioItems.orderId, orderId));
  }
  return { isPublished: decision.isPublished, slug };
};

export const insertMedia = async (
  db: AppDatabase,
  input: {
    readonly id: string;
    readonly orderId: string;
    readonly blobUrl: string;
    readonly blobPathname: string;
    readonly altText: string | null;
    readonly isPublicApproved: boolean;
  },
) => {
  const order = (
    await db.select({ id: orders.id }).from(orders).where(eq(orders.id, input.orderId)).limit(1)
  )[0];
  if (order === undefined) return null;
  const cover = (
    await db
      .select({ id: portfolioMedia.id })
      .from(portfolioMedia)
      .where(eq(portfolioMedia.orderId, input.orderId))
      .limit(1)
  )[0];
  await db.insert(portfolioMedia).values({
    id: input.id,
    orderId: input.orderId,
    blobUrl: input.blobUrl,
    blobPathname: input.blobPathname,
    altText: input.altText,
    isCover: cover === undefined,
    isPublicApproved: input.isPublicApproved,
  });
  return { id: input.id };
};

export const removeMedia = async (db: AppDatabase, orderId: string, mediaId: string) => {
  const row = (
    await db
      .select({ pathname: portfolioMedia.blobPathname })
      .from(portfolioMedia)
      .where(and(eq(portfolioMedia.id, mediaId), eq(portfolioMedia.orderId, orderId)))
      .limit(1)
  )[0];
  if (row === undefined) return null;
  await db.delete(portfolioMedia).where(eq(portfolioMedia.id, mediaId));
  return { pathname: row.pathname };
};

export interface NewExpense {
  readonly adminId: string;
  readonly expenseDate: string;
  readonly category: string;
  readonly description: string;
  readonly amountIdr: number;
  readonly paidBy: string;
}

export const createExpense = async (db: AppDatabase, input: NewExpense) =>
  requiredRow(
    await db
      .insert(expenses)
      .values({
        expenseDate: input.expenseDate,
        category: input.category,
        description: input.description,
        amountIdr: input.amountIdr,
        paidBy: input.paidBy,
        createdByAdminId: input.adminId,
      })
      .returning({ id: expenses.id }),
  );

export const deleteExpense = async (db: AppDatabase, id: string) => {
  const deleted = await db.delete(expenses).where(eq(expenses.id, id)).returning({ id: expenses.id });
  return deleted.length > 0;
};

export const listActiveDeadlines = async (db: AppDatabase) =>
  db
    .select({
      id: orders.id,
      orderCode: orders.orderCode,
      orderName: orders.orderName,
      deadlineAt: orders.deadlineAt,
      status: orders.status,
    })
    .from(orders)
    .where(
      and(sql`${orders.deadlineAt} is not null`, sql`${orders.status} not in ('SELESAI', 'DIBATALKAN')`),
    );

export const statusCountRows = async (db: AppDatabase) =>
  db.select({ status: orders.status, total: count() }).from(orders).groupBy(orders.status);

export const recapRows = async (
  db: AppDatabase,
  start: string,
  end: string,
  startDate: string,
  endDate: string,
) => {
  const completed = await db
    .select({
      agreedPriceIdr: orders.agreedPriceIdr,
      orderMarginIdr: orderPricingInputs.computedOrderMarginIdr,
      operatorFeeIdr: orderPricingInputs.operatorFeeIdr,
      operatorAdminId: orders.operatorAdminId,
      status: orders.status,
      orderCode: orders.orderCode,
      orderName: orders.orderName,
    })
    .from(orders)
    .innerJoin(orderPricingInputs, eq(orderPricingInputs.orderId, orders.id))
    .where(and(eq(orders.status, "SELESAI"), gte(orders.completedAt, start), lt(orders.completedAt, end)));
  const expenseRows = await db
    .select()
    .from(expenses)
    .where(and(gte(expenses.expenseDate, startDate), lt(expenses.expenseDate, endDate)));
  return { completed, expenses: expenseRows };
};
