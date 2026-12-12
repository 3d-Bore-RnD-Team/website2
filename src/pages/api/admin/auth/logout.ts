import type { APIRoute } from "astro";
import {
  clearSessionCookie,
  hashSessionToken,
  readCookie,
  sessionCookieName,
} from "../../../../server/access.ts";
import { loadConfig } from "../../../../server/config.ts";
import { accountStore } from "../../../../server/db/accounts.ts";
import { createDb } from "../../../../server/db/client.ts";
import { endSession } from "../../../../server/login.ts";

export const prerender = false;

export const POST: APIRoute = async ({ request, url, locals }) => {
  if (locals.admin === null) return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401 });
  const secure = url.protocol === "https:";
  const token = readCookie(request.headers.get("cookie"), sessionCookieName(secure));
  const config = loadConfig(process.env);
  if (token !== null && token !== "" && config.databaseUrl !== "") {
    await endSession(hashSessionToken(token), accountStore(createDb(config.databaseUrl)));
  }
  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { "content-type": "application/json", "set-cookie": clearSessionCookie(secure) },
  });
};
