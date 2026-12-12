import { expect, it } from "vitest";
import { POST } from "../pages/api/track.ts";
import { SESSION_TTL_MS, TRACK_NOT_FOUND_MESSAGE, hashSessionToken } from "./access.ts";
import type { IdSource } from "./clock.ts";
import { accountStore, type AppDatabase } from "./db/accounts.ts";
import { createOrder, getOrder, patchOrder, savePortfolio } from "./db/admin.ts";
import { admins } from "./db/schema.ts";
import { loadTrackingOrder } from "./db/tracking.ts";
import { openTestDb } from "./db/test-db.ts";
import { authenticate, currentAdmin, endSession } from "./login.ts";
import { hashPassword } from "./password.ts";
import { serializePublicPortfolioItem } from "./portfolio.ts";
import { revealTracking } from "./track.ts";

const now = new Date("2026-12-12T03:00:00.000Z");

const ids: IdSource = {
  randomBytes: (size) => Buffer.alloc(size, 3),
  randomUUID: () => "00000000-0000-4000-8000-000000000001",
};

const pricing = {
  estimatedGrams: 10,
  actualGrams: null,
  filamentRateIdr: 128,
  operatorFeeIdr: 10_000,
  extraCostIdr: 0,
  channelFeeIdr: 0,
  agreedPriceIdr: 50_000,
};

const orderInput = (adminId: string, phoneE164: string, phoneLast4: string, orderName: string) => ({
  adminId,
  now,
  timeZone: "Asia/Jakarta",
  customer: {
    fullName: "Budi Santoso",
    phoneE164,
    phoneLast4,
    instagramHandle: null,
    shopeeUsername: null,
    notes: null,
  },
  orderName,
  serviceType: "FDM",
  sourceChannel: "WHATSAPP",
  materialCode: null,
  materialColor: null,
  quantity: 1,
  deadlineAt: null,
  agreedPriceIdr: 50_000,
  paymentStatus: "BELUM_BAYAR",
  paidAmountIdr: 0,
  pricing,
  internalNotes: "biaya internal",
});

const portfolioInput = (adminId: string, consentGranted: boolean, isPublished: boolean) => ({
  adminId,
  now,
  consentGranted,
  consentChannel: consentGranted ? "WHATSAPP" : null,
  allowPhotos: true,
  allowBasicSpecs: true,
  allowProjectStory: false,
  allowCustomerAttribution: false,
  publicAttributionLabel: null,
  publicTitle: "Casing Sensor",
  category: "ENCLOSURE",
  publicSummary: "cerita",
  publicSpecs: { material: "PLA" },
  isFeatured: false,
  isPublished,
});

it("logs in, expires the session, and logs out", async () => {
  const { db, close } = await openTestDb();
  const app = db as unknown as AppDatabase;
  try {
    const passwordHash = await hashPassword("secret", ids);
    await db.insert(admins).values({ username: "reza", displayName: "Reza", passwordHash });
    const store = accountStore(app);
    const loggedIn = await authenticate({
      username: "reza",
      password: "secret",
      ip: "127.0.0.1",
      userAgent: null,
      now,
      ids,
      store,
    });
    expect(loggedIn.ok).toBe(true);
    if (!loggedIn.ok) return;
    const tokenHash = hashSessionToken(loggedIn.token);
    expect((await currentAdmin(tokenHash, now, store))?.username).toBe("reza");
    expect(await currentAdmin(tokenHash, new Date(now.getTime() + SESSION_TTL_MS), store)).toBeNull();
    await endSession(tokenHash, store);
    expect(await currentAdmin(tokenHash, now, store)).toBeNull();
  } finally {
    await close();
  }
});

it("rejects a mismatched origin on the track route before opening a database", async () => {
  const previousDatabase = process.env["DATABASE_URL"];
  const previousSite = process.env["PUBLIC_SITE_URL"];
  process.env["DATABASE_URL"] = "";
  process.env["PUBLIC_SITE_URL"] = "https://3dbore.web.id";
  try {
    const denied = await POST({
      request: new Request("https://3dbore.web.id/api/track", {
        method: "POST",
        headers: { origin: "https://evil.example" },
      }),
    } as Parameters<typeof POST>[0]);
    expect(denied.status).toBe(403);
    expect(await denied.json()).toEqual({ error: "csrf" });
    const allowed = await POST({
      request: new Request("https://3dbore.web.id/api/track", {
        method: "POST",
        headers: { origin: "https://3dbore.web.id" },
      }),
    } as Parameters<typeof POST>[0]);
    expect(allowed.status).toBe(503);
  } finally {
    if (previousDatabase === undefined) delete process.env["DATABASE_URL"];
    else process.env["DATABASE_URL"] = previousDatabase;
    if (previousSite === undefined) delete process.env["PUBLIC_SITE_URL"];
    else process.env["PUBLIC_SITE_URL"] = previousSite;
  }
});

it("returns one not-found payload for a wrong last-4 and a missing order", async () => {
  const { db, close } = await openTestDb();
  const app = db as unknown as AppDatabase;
  try {
    const admin = (
      await db.insert(admins).values({ username: "reza", displayName: "Reza", passwordHash: "x" }).returning()
    )[0];
    if (admin === undefined) throw new Error("admin");
    const created = await createOrder(app, orderInput(admin.id, "+6281234567890", "7890", "Casing Sensor"));
    if (!("orderCode" in created)) throw new Error("order");
    const lookup = async (orderCode: string, phoneLast4: string) => {
      const revealed = revealTracking(await loadTrackingOrder(app, orderCode), phoneLast4, true);
      if (revealed === null) return { status: 404, error: TRACK_NOT_FOUND_MESSAGE };
      return { status: 200, body: revealed };
    };
    const missing = await lookup("ORD-0000-000", "7890");
    const wrong = await lookup(created.orderCode, "0000");
    expect(missing).toEqual(wrong);
    expect(missing).toEqual({ status: 404, error: TRACK_NOT_FOUND_MESSAGE });
    const found = await lookup(created.orderCode, "7890");
    expect(found.status).toBe(200);
    if (found.status !== 200) return;
    const encoded = JSON.stringify(found.body);
    expect(encoded).not.toContain("Budi Santoso");
    expect(encoded).not.toContain("+6281234567890");
    expect(encoded).not.toContain("biaya internal");
    expect(found.body).not.toHaveProperty("phoneLast4");
  } finally {
    await close();
  }
});

it("rejects publish without consent or completion and hides immediately when consent is revoked", async () => {
  const { db, close } = await openTestDb();
  const app = db as unknown as AppDatabase;
  try {
    const admin = (
      await db.insert(admins).values({ username: "reza", displayName: "Reza", passwordHash: "x" }).returning()
    )[0];
    if (admin === undefined) throw new Error("admin");
    const created = await createOrder(app, orderInput(admin.id, "+6281234567890", "7890", "Casing Sensor"));
    if (!("id" in created)) throw new Error("order");
    await patchOrder(app, created.id, { adminId: admin.id, now, status: "SELESAI" });
    expect(await savePortfolio(app, created.id, portfolioInput(admin.id, false, true))).toEqual({
      error: "publish",
    });
    expect((await getOrder(app, created.id))?.portfolio).toBeNull();
    const published = await savePortfolio(app, created.id, portfolioInput(admin.id, true, true));
    expect(published).toMatchObject({ isPublished: true });
    const visible = serializePublicPortfolioItem(
      {
        slug: "casing-sensor",
        publicTitle: "Casing Sensor",
        category: "ENCLOSURE",
        publicSummary: "cerita",
        publicSpecs: { material: "PLA" },
        isFeatured: false,
        isPublished: true,
        publishedAt: now.toISOString(),
        orderStatus: "SELESAI",
      },
      {
        consentGranted: true,
        allowPhotos: true,
        allowBasicSpecs: true,
        allowProjectStory: false,
        allowCustomerAttribution: false,
        publicAttributionLabel: null,
      },
      [],
    );
    expect(visible?.publicTitle).toBe("Casing Sensor");
    const revoked = await savePortfolio(app, created.id, portfolioInput(admin.id, false, true));
    expect(revoked).toMatchObject({ isPublished: false });
    const stored = await getOrder(app, created.id);
    expect(stored?.portfolio?.isPublished).toBe(false);
    expect(stored?.consent?.consentGranted).toBe(false);
    expect(stored?.consent?.revokedAt).not.toBeNull();
    expect(
      serializePublicPortfolioItem(
        {
          slug: "casing-sensor",
          publicTitle: "Casing Sensor",
          category: "ENCLOSURE",
          publicSummary: "cerita",
          publicSpecs: { material: "PLA" },
          isFeatured: false,
          isPublished: false,
          publishedAt: null,
          orderStatus: "SELESAI",
        },
        {
          consentGranted: false,
          allowPhotos: false,
          allowBasicSpecs: false,
          allowProjectStory: false,
          allowCustomerAttribution: false,
          publicAttributionLabel: null,
        },
        [],
      ),
    ).toBeNull();
    expect(await savePortfolio(app, created.id, portfolioInput(admin.id, false, false))).toMatchObject({
      isPublished: false,
    });
    const queued = await createOrder(app, orderInput(admin.id, "+6281111111111", "1111", "Masih antri"));
    if (!("id" in queued)) throw new Error("queued");
    expect(await savePortfolio(app, queued.id, portfolioInput(admin.id, true, true))).toEqual({
      error: "publish",
    });
  } finally {
    await close();
  }
});

it("keeps order codes unique when two orders are inserted together", async () => {
  const { db, close } = await openTestDb();
  const app = db as unknown as AppDatabase;
  try {
    const admin = (
      await db.insert(admins).values({ username: "reza", displayName: "Reza", passwordHash: "x" }).returning()
    )[0];
    if (admin === undefined) throw new Error("admin");
    const [first, second] = await Promise.all([
      createOrder(app, orderInput(admin.id, "+6281111111111", "1111", "Satu")),
      createOrder(app, orderInput(admin.id, "+6282222222222", "2222", "Dua")),
    ]);
    if (!("orderCode" in first) || !("orderCode" in second)) throw new Error("order");
    expect(first.orderCode).not.toBe(second.orderCode);
    expect(first.orderCode).toMatch(/^ORD-2612-\d{3}$/);
    expect(second.orderCode).toMatch(/^ORD-2612-\d{3}$/);
  } finally {
    await close();
  }
});
