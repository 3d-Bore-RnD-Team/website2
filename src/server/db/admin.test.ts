import { expect, it } from "vitest";
import type { AppDatabase } from "./accounts.ts";
import {
  createExpense,
  createOrder,
  deleteExpense,
  getOrder,
  insertMedia,
  listActiveDeadlines,
  listMaterials,
  listOrders,
  patchOrder,
  recapRows,
  removeMedia,
  savePortfolio,
  searchCustomers,
  statusCountRows,
} from "./admin.ts";
import { admins, customers, materials, orders } from "./schema.ts";
import { eq } from "drizzle-orm";
import { openTestDb } from "./test-db.ts";
import { monthWindow } from "../calendar.ts";
import { statusCounts } from "../status.ts";
import { monthlyRecap } from "../pricing.ts";
import { loadConfig } from "../config.ts";

const now = new Date("2026-12-12T03:00:00.000Z");

const pricing = {
  estimatedGrams: 10,
  actualGrams: null,
  filamentRateIdr: 128,
  operatorFeeIdr: 10_000,
  extraCostIdr: 0,
  channelFeeIdr: 0,
  agreedPriceIdr: 50_000,
};

it("runs the admin order, portfolio, media, expense and recap records", async () => {
  const { db, close } = await openTestDb();
  const app = db as unknown as AppDatabase;
  try {
    const admin = (
      await db.insert(admins).values({ username: "reza", displayName: "Reza", passwordHash: "x" }).returning()
    )[0];
    if (admin === undefined) throw new Error("admin");
    await db.insert(materials).values({ code: "PLA", name: "PLA", specsConfirmed: true, sortOrder: 1 });
    await db.insert(customers).values({ fullName: "Ada", phoneE164: "+6280000000001", phoneLast4: "0001" });
    const ada = (await db.select().from(customers))[0];
    if (ada === undefined) throw new Error("customer");
    await db.insert(orders).values({
      orderCode: "ORD-2612-abc",
      customerId: ada.id,
      orderName: "Abaikan",
      createdByAdminId: admin.id,
      updatedByAdminId: admin.id,
    });
    await db.insert(orders).values({
      orderCode: "ORD-2612-004",
      customerId: ada.id,
      orderName: "Lompat",
      createdByAdminId: admin.id,
      updatedByAdminId: admin.id,
    });

    const missingMaterial = await createOrder(app, {
      adminId: admin.id,
      now,
      timeZone: "Asia/Jakarta",
      customer: {
        fullName: "Budi Santoso",
        phoneE164: "+6281234567890",
        phoneLast4: "7890",
        instagramHandle: null,
        shopeeUsername: null,
        notes: null,
      },
      orderName: "Salah bahan",
      serviceType: "FDM",
      sourceChannel: "WHATSAPP",
      materialCode: "ABS",
      materialColor: null,
      quantity: 1,
      deadlineAt: null,
      agreedPriceIdr: 50_000,
      paymentStatus: "BELUM_BAYAR",
      paidAmountIdr: 0,
      pricing,
      internalNotes: null,
    });
    expect(missingMaterial).toEqual({ error: "material" });

    const created = await createOrder(app, {
      adminId: admin.id,
      now,
      timeZone: "Asia/Jakarta",
      customer: {
        fullName: "Budi Santoso",
        phoneE164: "+6281234567890",
        phoneLast4: "7890",
        instagramHandle: "@budi",
        shopeeUsername: null,
        notes: null,
      },
      orderName: "Casing Sensor",
      serviceType: "FDM",
      sourceChannel: "WHATSAPP",
      materialCode: "PLA",
      materialColor: "Hitam",
      quantity: 1,
      deadlineAt: "2026-12-12",
      agreedPriceIdr: 50_000,
      paymentStatus: "DP",
      paidAmountIdr: 20_000,
      pricing,
      internalNotes: "catatan",
    });
    expect(created).toMatchObject({ orderCode: "ORD-2612-005" });
    if (!("id" in created)) return;
    const again = await createOrder(app, {
      adminId: admin.id,
      now,
      timeZone: "Asia/Jakarta",
      customer: {
        fullName: "Budi Baru",
        phoneE164: "+6281234567890",
        phoneLast4: "7890",
        instagramHandle: null,
        shopeeUsername: "budi",
        notes: "ulang",
      },
      orderName: "Tanpa bahan",
      serviceType: "CAD",
      sourceChannel: "INSTAGRAM",
      materialCode: null,
      materialColor: null,
      quantity: 2,
      deadlineAt: null,
      agreedPriceIdr: 10_000,
      paymentStatus: "BELUM_BAYAR",
      paidAmountIdr: 0,
      pricing: { ...pricing, agreedPriceIdr: 10_000 },
      internalNotes: null,
    });
    expect(again).toMatchObject({ orderCode: "ORD-2612-006" });

    expect(await getOrder(app, "00000000-0000-4000-8000-000000000000")).toBeNull();
    const detail = await getOrder(app, created.id);
    expect(detail?.customer.fullName).toBe("Budi Baru");
    expect(detail?.material?.code).toBe("PLA");
    const junk = (await db.select().from(orders).where(eq(orders.orderCode, "ORD-2612-abc")))[0];
    if (junk === undefined) throw new Error("junk");
    expect((await getOrder(app, junk.id))?.pricing).toBeNull();
    expect(
      await patchOrder(app, junk.id, { adminId: admin.id, now, pricing: { estimatedGrams: 1 } }),
    ).toEqual({
      id: junk.id,
      completed: false,
    });
    await patchOrder(app, created.id, {
      adminId: admin.id,
      now,
      materialColor: "Putih",
      quantity: 4,
      deadlineAt: null,
      paymentStatus: "LUNAS",
      paidAmountIdr: 50_000,
      operatorAdminId: null,
      internalNotes: "selesai",
      pricing: {
        estimatedGrams: 11,
        filamentRateIdr: 128,
        operatorFeeIdr: 10_000,
        extraCostIdr: 100,
        channelFeeIdr: 50,
      },
    });
    expect(detail?.pricing?.computedFilamentCostIdr).toBe(1280);

    const listed = await listOrders(app, { status: null, pattern: null, start: null, end: null, page: 1 });
    expect(listed.total).toBeGreaterThan(0);
    const filtered = await listOrders(app, {
      status: "MENUNGGU_KONFIRMASI",
      pattern: "Casing",
      start: "2026-11-30T17:00:00.000Z",
      end: "2026-12-31T17:00:00.000Z",
      page: 1,
    });
    expect(filtered.items.some((item) => item.id === created.id)).toBe(true);
    expect(await searchCustomers(app, "  ")).toEqual([]);
    expect((await searchCustomers(app, "Budi")).length).toBeGreaterThan(0);
    expect((await listMaterials(app)).some((item) => item.code === "PLA")).toBe(true);

    expect(
      await patchOrder(app, "00000000-0000-4000-8000-000000000000", { adminId: admin.id, now }),
    ).toBeNull();
    await patchOrder(app, created.id, {
      adminId: admin.id,
      now,
      orderName: "Casing Baru",
      status: "MENUNGGU_KONFIRMASI",
    });
    await patchOrder(app, created.id, {
      adminId: admin.id,
      now,
      status: "SELESAI",
      publicStatusNote: "Sudah diambil",
      pricing: { actualGrams: 12 },
      agreedPriceIdr: 50_000,
    });
    const done = await getOrder(app, created.id);
    expect(done?.order.status).toBe("SELESAI");
    expect(done?.order.completedAt).not.toBeNull();
    expect(done?.pricing?.actualGrams).toBe(12);

    const blocked = await savePortfolio(app, created.id, {
      adminId: admin.id,
      now,
      consentGranted: false,
      consentChannel: null,
      allowPhotos: true,
      allowBasicSpecs: true,
      allowProjectStory: true,
      allowCustomerAttribution: false,
      publicAttributionLabel: null,
      publicTitle: "Casing Sensor",
      category: "ENCLOSURE",
      publicSummary: "cerita",
      publicSpecs: { material: "PLA" },
      isFeatured: false,
      isPublished: true,
    });
    expect(blocked).toEqual({ error: "publish" });
    const published = await savePortfolio(app, created.id, {
      adminId: admin.id,
      now,
      consentGranted: true,
      consentChannel: "WHATSAPP",
      allowPhotos: true,
      allowBasicSpecs: true,
      allowProjectStory: false,
      allowCustomerAttribution: false,
      publicAttributionLabel: null,
      publicTitle: "Casing Sensor",
      category: "ENCLOSURE",
      publicSummary: null,
      publicSpecs: null,
      isFeatured: true,
      isPublished: true,
    });
    expect(published).toMatchObject({ isPublished: true, slug: "casing-sensor" });
    await savePortfolio(app, created.id, {
      adminId: admin.id,
      now: new Date("2026-12-13T00:00:00.000Z"),
      consentGranted: false,
      consentChannel: "WHATSAPP",
      allowPhotos: false,
      allowBasicSpecs: false,
      allowProjectStory: false,
      allowCustomerAttribution: false,
      publicAttributionLabel: null,
      publicTitle: "Casing Sensor",
      category: "ENCLOSURE",
      publicSummary: null,
      publicSpecs: null,
      isFeatured: false,
      isPublished: false,
    });
    expect((await getOrder(app, created.id))?.portfolio?.isPublished).toBe(false);
    expect(
      await savePortfolio(app, "00000000-0000-4000-8000-000000000000", {
        adminId: admin.id,
        now,
        consentGranted: true,
        consentChannel: null,
        allowPhotos: false,
        allowBasicSpecs: false,
        allowProjectStory: false,
        allowCustomerAttribution: false,
        publicAttributionLabel: null,
        publicTitle: "Hilang",
        category: "PROTOTYPE",
        publicSummary: null,
        publicSpecs: null,
        isFeatured: false,
        isPublished: false,
      }),
    ).toBeNull();

    if (!("id" in again)) return;
    const collided = await savePortfolio(app, again.id, {
      adminId: admin.id,
      now,
      consentGranted: true,
      consentChannel: null,
      allowPhotos: false,
      allowBasicSpecs: false,
      allowProjectStory: false,
      allowCustomerAttribution: false,
      publicAttributionLabel: null,
      publicTitle: "Casing Sensor",
      category: "PROTOTYPE",
      publicSummary: null,
      publicSpecs: null,
      isFeatured: false,
      isPublished: false,
    });
    expect(collided && "slug" in collided && collided.slug.startsWith("casing-sensor-")).toBe(true);

    expect(
      await insertMedia(app, {
        id: "00000000-0000-4000-8000-000000000010",
        orderId: "00000000-0000-4000-8000-000000000000",
        blobUrl: "https://blob.example/a.webp",
        blobPathname: "orders/missing/a.webp",
        altText: null,
        isPublicApproved: true,
      }),
    ).toBeNull();
    const media = await insertMedia(app, {
      id: "00000000-0000-4000-8000-000000000010",
      orderId: created.id,
      blobUrl: "https://blob.example/a.webp",
      blobPathname: "orders/a.webp",
      altText: "depan",
      isPublicApproved: true,
    });
    expect(media).toEqual({ id: "00000000-0000-4000-8000-000000000010" });
    await insertMedia(app, {
      id: "00000000-0000-4000-8000-000000000011",
      orderId: created.id,
      blobUrl: "https://blob.example/b.webp",
      blobPathname: "orders/b.webp",
      altText: null,
      isPublicApproved: false,
    });
    expect((await getOrder(app, created.id))?.media[0]?.isCover).toBe(true);
    expect(await removeMedia(app, created.id, "00000000-0000-4000-8000-000000000099")).toBeNull();
    expect(await removeMedia(app, created.id, "00000000-0000-4000-8000-000000000010")).toEqual({
      pathname: "orders/a.webp",
    });

    await patchOrder(app, created.id, {
      adminId: admin.id,
      now: new Date("2026-12-14T00:00:00.000Z"),
      status: "FINISHING",
    });
    expect((await getOrder(app, created.id))?.order.completedAt).toBeNull();
    expect((await getOrder(app, created.id))?.portfolio?.isPublished).toBe(false);

    const expense = await createExpense(app, {
      adminId: admin.id,
      expenseDate: "2026-12-05",
      category: "MARKETING",
      description: "Iklan",
      amountIdr: 15_000,
      paidBy: "STORE_CASH",
    });
    expect(await deleteExpense(app, expense.id)).toBe(true);
    expect(await deleteExpense(app, expense.id)).toBe(false);
    const kept = await createExpense(app, {
      adminId: admin.id,
      expenseDate: "2026-12-06",
      category: "FILAMENT_PURCHASE",
      description: "Filament",
      amountIdr: 100_000,
      paidBy: "REZA",
    });
    await patchOrder(app, created.id, {
      adminId: admin.id,
      now: new Date("2026-12-15T03:00:00.000Z"),
      status: "SELESAI",
    });
    const window = monthWindow("2026-12", "Asia/Jakarta");
    if (window === null) throw new Error("month");
    const recap = await recapRows(
      app,
      window.start.toISOString(),
      window.end.toISOString(),
      window.startDate,
      window.endDate,
    );
    expect(recap.expenses.some((item) => item.id === kept.id)).toBe(true);
    const summary = monthlyRecap(
      recap.completed.map((row) => ({
        agreedPriceIdr: row.agreedPriceIdr,
        orderMarginIdr: row.orderMarginIdr,
        operatorFeeIdr: row.operatorFeeIdr,
        operatorAdminId: row.operatorAdminId,
        status: "SELESAI",
      })),
      recap.expenses.map((row) => ({
        amountIdr: row.amountIdr,
        category: row.category === "FILAMENT_PURCHASE" ? "FILAMENT_PURCHASE" : "MARKETING",
      })),
      loadConfig({}),
    );
    expect(summary.completedOrderCount).toBeGreaterThan(0);
    const counts = statusCounts(
      (await statusCountRows(app)).map((row) => ({ status: row.status, total: row.total })),
    );
    expect(counts.SELESAI).toBeGreaterThan(0);
    expect(Array.isArray(await listActiveDeadlines(app))).toBe(true);
  } finally {
    await close();
  }
});
