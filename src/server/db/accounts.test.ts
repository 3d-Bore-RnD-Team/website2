import { expect, it } from "vitest";
import type { IdSource } from "../clock.ts";
import { hashSessionToken } from "../access.ts";
import { authenticate, currentAdmin, endSession } from "../login.ts";
import { hashPassword } from "../password.ts";
import { createDb } from "./client.ts";
import { accountStore } from "./accounts.ts";
import { admins } from "./schema.ts";
import { openTestDb } from "./test-db.ts";

const ids: IdSource = {
  randomBytes: (size) => Buffer.alloc(size, 5),
  randomUUID: () => "00000000-0000-4000-8000-000000000004",
};

it("stores admins, failures and sessions in postgres", async () => {
  const { db, close } = await openTestDb();
  try {
    const passwordHash = await hashPassword("secret", ids);
    await db.insert(admins).values({ username: "reza", displayName: "Reza", passwordHash });
    const store = accountStore(db as unknown as ReturnType<typeof createDb>);
    expect(await store.findAdmin("missing")).toBeNull();
    const now = new Date("2026-12-12T00:00:00.000Z");
    const denied = await authenticate({
      username: "reza",
      password: "nope",
      ip: "203.0.113.8",
      userAgent: null,
      now,
      ids,
      store,
    });
    expect(denied.ok).toBe(false);
    const signedIn = await authenticate({
      username: "reza",
      password: "secret",
      ip: "203.0.113.8",
      userAgent: "vitest",
      now,
      ids,
      store,
    });
    expect(signedIn.ok).toBe(true);
    if (!signedIn.ok) return;
    const hashed = hashSessionToken(signedIn.token);
    const admin = await currentAdmin(hashed, now, store);
    expect(admin?.username).toBe("reza");
    expect(admin?.displayName).toBe("Reza");
    expect(typeof admin?.id).toBe("string");
    expect(await store.findSession("missing")).toBeNull();
    await endSession(hashed, store);
    expect(await currentAdmin(hashed, now, store)).toBeNull();
  } finally {
    await close();
  }
});
