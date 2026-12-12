import type { APIRoute } from "astro";
import { LOGIN_FAILURE_MESSAGE, clientIp, serializeSessionCookie } from "../../../../server/access.ts";
import { systemClock, systemIdSource } from "../../../../server/clock.ts";
import { loadConfig } from "../../../../server/config.ts";
import { accountStore } from "../../../../server/db/accounts.ts";
import { createDb } from "../../../../server/db/client.ts";
import { authenticate } from "../../../../server/login.ts";
import { loginRequestSchema } from "../../../../server/validation.ts";

export const prerender = false;

const json = (body: unknown, status: number, cookie?: string): Response => {
  const headers = new Headers({ "content-type": "application/json" });
  if (cookie !== undefined) headers.set("set-cookie", cookie);
  return new Response(JSON.stringify(body), { status, headers });
};

export const POST: APIRoute = async ({ request, url }) => {
  const config = loadConfig(process.env);
  if (config.databaseUrl === "") return json({ error: "unavailable" }, 503);
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return json({ error: "invalid" }, 400);
  }
  const parsed = loginRequestSchema.safeParse(payload);
  if (!parsed.success) return json({ error: "invalid" }, 400);
  const result = await authenticate({
    username: parsed.data.username,
    password: parsed.data.password,
    ip: clientIp(request.headers.get("x-forwarded-for")),
    userAgent: request.headers.get("user-agent"),
    now: systemClock.now(),
    ids: systemIdSource,
    store: accountStore(createDb(config.databaseUrl)),
  });
  if (!result.ok) return json({ error: LOGIN_FAILURE_MESSAGE }, result.status);
  return json(
    { username: result.admin.username, displayName: result.admin.displayName },
    200,
    serializeSessionCookie(result.token, url.protocol === "https:"),
  );
};
