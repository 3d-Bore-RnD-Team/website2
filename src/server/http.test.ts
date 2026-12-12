import { expect, it } from "vitest";
import { json, openAdminDb, readJson } from "./http.ts";

it("builds json responses and opens a database only when configured", async () => {
  const response = json({ ok: true }, 201);
  expect(response.status).toBe(201);
  expect(await response.json()).toEqual({ ok: true });
  expect(openAdminDb({})).toBeNull();
  expect(openAdminDb({ DATABASE_URL: "  " })).toBeNull();
  const opened = openAdminDb({ DATABASE_URL: "postgres://user:pass@127.0.0.1:1/db" });
  expect(opened?.config.databaseUrl).toBe("postgres://user:pass@127.0.0.1:1/db");
  await opened?.db.$client.end();
  expect(await readJson(new Request("http://local/", { method: "POST", body: '{"a":1}' }))).toEqual({ a: 1 });
  expect(await readJson(new Request("http://local/", { method: "POST", body: "nope" }))).toBeNull();
});
