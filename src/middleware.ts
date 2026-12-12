import { defineMiddleware } from "astro/middleware";
import { csrfAccepted, hashSessionToken, readCookie, sessionCookieName } from "./server/access.ts";
import { systemClock } from "./server/clock.ts";
import { loadConfig } from "./server/config.ts";
import { accountStore } from "./server/db/accounts.ts";
import { createDb } from "./server/db/client.ts";
import { currentAdmin } from "./server/login.ts";

const SECURITY_HEADERS: Readonly<Record<string, string>> = {
  "strict-transport-security": "max-age=63072000; includeSubDomains; preload",
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
  "referrer-policy": "strict-origin-when-cross-origin",
};

const withHeaders = (response: Response, pathname: string): Response => {
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) response.headers.set(name, value);
  if (pathname.startsWith("/admin") || pathname.startsWith("/api/admin")) {
    response.headers.set("cache-control", "private, no-store");
  }
  return response;
};

export const onRequest = defineMiddleware(async (context, next) => {
  const { pathname } = context.url;
  const adminPage = pathname === "/admin" || pathname.startsWith("/admin/");
  const adminApi = pathname === "/api/admin" || pathname.startsWith("/api/admin/");
  if (!adminPage && !adminApi) return withHeaders(await next(), pathname);

  const config = loadConfig(process.env);
  const method = context.request.method.toUpperCase();
  if (
    !csrfAccepted(
      method,
      context.request.headers.get("origin"),
      context.request.headers.get("referer"),
      config.publicSiteUrl,
    )
  ) {
    return withHeaders(new Response(JSON.stringify({ error: "csrf" }), { status: 403 }), pathname);
  }

  const loginPage = pathname === "/admin/login";
  const loginApi = pathname === "/api/admin/auth/login";
  if (loginPage || loginApi) return withHeaders(await next(), pathname);

  const secure = context.url.protocol === "https:";
  const token = readCookie(context.request.headers.get("cookie"), sessionCookieName(secure));
  const databaseUrl = config.databaseUrl;
  if (databaseUrl === "") {
    return withHeaders(new Response(JSON.stringify({ error: "unavailable" }), { status: 503 }), pathname);
  }
  const store = accountStore(createDb(databaseUrl));
  const admin = await currentAdmin(token === null ? null : hashSessionToken(token), systemClock.now(), store);
  if (admin === null) {
    if (adminApi) {
      return withHeaders(new Response(JSON.stringify({ error: "unauthorized" }), { status: 401 }), pathname);
    }
    return withHeaders(context.redirect("/admin/login"), pathname);
  }
  context.locals.admin = admin;
  return withHeaders(await next(), pathname);
});
