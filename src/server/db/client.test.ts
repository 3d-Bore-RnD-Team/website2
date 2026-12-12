import { expect, it } from "vitest";
import { createDb } from "./client.ts";

it("requires a database url and builds a client without querying", async () => {
  expect(() => createDb("")).toThrow(/DATABASE_URL/);
  expect(() => createDb("   ")).toThrow(/DATABASE_URL/);
  const db = createDb("postgres://user:pass@127.0.0.1:1/db");
  expect(db).toBeDefined();
  await db.$client.end();
});
