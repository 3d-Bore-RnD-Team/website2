import { expect, it } from "vitest";
import type { IdSource } from "./clock.ts";
import {
  authenticate,
  currentAdmin,
  endSession,
  type AdminRecord,
  type LoginStore,
  type SessionRecord,
} from "./login.ts";
import { hashPassword } from "./password.ts";

const ids: IdSource = {
  randomBytes: (size) => Buffer.alloc(size, 4),
  randomUUID: () => "00000000-0000-4000-8000-000000000003",
};

const now = new Date("2026-12-12T00:00:00.000Z");

const memoryStore = (
  admin: AdminRecord | null,
  attempts: string[] = [],
): LoginStore & { sessions: string[] } => {
  const sessions: string[] = [];
  let current: SessionRecord | null = null;
  return {
    sessions,
    recentAttempts: () => Promise.resolve(attempts),
    recordAttempt: (bucket, at) => {
      attempts.push(`${bucket}:${at}`);
      return Promise.resolve();
    },
    findAdmin: () => Promise.resolve(admin),
    insertSession: (input) => {
      sessions.push(input.tokenHash);
      current = {
        adminId: input.adminId,
        username: admin?.username ?? "",
        displayName: admin?.displayName ?? "",
        expiresAt: input.expiresAt,
        isActive: true,
      };
      return Promise.resolve();
    },
    deleteSession: (tokenHash) => {
      const index = sessions.indexOf(tokenHash);
      if (index >= 0) sessions.splice(index, 1);
      current = null;
      return Promise.resolve();
    },
    findSession: () => Promise.resolve(current),
  };
};

it("signs in an active admin and rejects the same message for every failure", async () => {
  const passwordHash = await hashPassword("secret", ids);
  const admin: AdminRecord = {
    id: "admin-1",
    username: "reza",
    displayName: "Reza",
    passwordHash,
    isActive: true,
  };
  const store = memoryStore(admin);
  const signedIn = await authenticate({
    username: "reza",
    password: "secret",
    ip: "203.0.113.5",
    userAgent: "test",
    now,
    ids,
    store,
  });
  expect(signedIn.ok).toBe(true);
  if (!signedIn.ok) return;
  expect(signedIn.admin).toEqual({ id: "admin-1", username: "reza", displayName: "Reza" });
  expect(store.sessions).toHaveLength(1);
  const tokenHash = store.sessions[0] ?? "";
  expect(await currentAdmin(tokenHash, now, store)).toEqual(signedIn.admin);
  await endSession(tokenHash, store);
  expect(store.sessions).toEqual([]);
  expect(await currentAdmin(null, now, store)).toBeNull();
  expect(await currentAdmin("", now, store)).toBeNull();

  const missing = memoryStore(null);
  const unknown = await authenticate({
    username: "reza",
    password: "secret",
    ip: "203.0.113.5",
    userAgent: null,
    now,
    ids,
    store: missing,
  });
  expect(unknown).toEqual({ ok: false, status: 401, message: "Username atau password salah" });

  const inactive = memoryStore({ ...admin, isActive: false });
  const disabled = await authenticate({
    username: "reza",
    password: "secret",
    ip: "203.0.113.5",
    userAgent: null,
    now,
    ids,
    store: inactive,
  });
  expect(disabled).toEqual(unknown);

  const wrong = memoryStore(admin);
  const denied = await authenticate({
    username: "reza",
    password: "nope",
    ip: "203.0.113.5",
    userAgent: null,
    now,
    ids,
    store: wrong,
  });
  expect(denied).toEqual(unknown);
});

it("stops login attempts after five failures in fifteen minutes", async () => {
  const attempts = Array.from({ length: 5 }, () => "2026-12-12T00:00:00.000Z");
  const store = memoryStore(null, attempts);
  const limited = await authenticate({
    username: "reza",
    password: "secret",
    ip: "203.0.113.5",
    userAgent: null,
    now: new Date("2026-12-12T00:10:00.000Z"),
    ids,
    store,
  });
  expect(limited).toEqual({ ok: false, status: 429, message: "Username atau password salah" });
  expect(attempts).toHaveLength(5);
});

it("ignores an expired or inactive session", async () => {
  const store = memoryStore(null);
  store.findSession = () =>
    Promise.resolve({
      adminId: "admin-1",
      username: "reza",
      displayName: "Reza",
      expiresAt: "2026-12-11T00:00:00.000Z",
      isActive: true,
    });
  expect(await currentAdmin("hash", now, store)).toBeNull();
  store.findSession = () =>
    Promise.resolve({
      adminId: "admin-1",
      username: "reza",
      displayName: "Reza",
      expiresAt: "2026-12-13T00:00:00.000Z",
      isActive: false,
    });
  expect(await currentAdmin("hash", now, store)).toBeNull();
  store.findSession = () => Promise.resolve(null);
  expect(await currentAdmin("hash", now, store)).toBeNull();
});
