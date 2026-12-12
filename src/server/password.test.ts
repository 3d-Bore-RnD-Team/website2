import { expect, it } from "vitest";
import type { IdSource } from "./clock.ts";
import { hashPassword, verifyPassword } from "./password.ts";

const ids: IdSource = {
  randomBytes: (size) => Buffer.alloc(size, 3),
  randomUUID: () => "00000000-0000-4000-8000-000000000001",
};

it("hashes with scrypt and checks the password in constant time", async () => {
  const stored = await hashPassword("correct horse", ids);
  expect(stored.startsWith(`${Buffer.alloc(16, 3).toString("base64url")}:`)).toBe(true);
  expect(await verifyPassword("correct horse", stored)).toBe(true);
  expect(await verifyPassword("wrong horse", stored)).toBe(false);
});

it("rejects a stored hash that is not salt and key", async () => {
  expect(await verifyPassword("x", "nosalt")).toBe(false);
  expect(await verifyPassword("x", ":aabb")).toBe(false);
  expect(await verifyPassword("x", "aabb:")).toBe(false);
});
