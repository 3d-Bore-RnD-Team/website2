import type { APIRoute } from "astro";
import {
  TRACK_ATTEMPT_LIMIT,
  TRACK_NOT_FOUND_MESSAGE,
  TRACK_WINDOW_MS,
  clientIp,
  csrfAccepted,
  trackRateKey,
} from "../../server/access.ts";
import { systemClock } from "../../server/clock.ts";
import { loadConfig } from "../../server/config.ts";
import { accountStore } from "../../server/db/accounts.ts";
import { createDb } from "../../server/db/client.ts";
import { loadTrackingOrder } from "../../server/db/tracking.ts";
import { revealTracking } from "../../server/track.ts";
import { trackRequestSchema } from "../../server/validation.ts";

export const prerender = false;

const json = (body: unknown, status: number): Response =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

export const POST: APIRoute = async ({ request }) => {
  const config = loadConfig(process.env);
  if (
    !csrfAccepted(
      request.method,
      request.headers.get("origin"),
      request.headers.get("referer"),
      config.publicSiteUrl,
    )
  ) {
    return json({ error: "csrf" }, 403);
  }
  if (config.databaseUrl === "") return json({ error: "unavailable" }, 503);
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return json({ error: "invalid" }, 400);
  }
  const parsed = trackRequestSchema.safeParse(payload);
  if (!parsed.success) return json({ error: "invalid" }, 400);
  const db = createDb(config.databaseUrl);
  const store = accountStore(db);
  const now = systemClock.now();
  const bucket = trackRateKey(clientIp(request.headers.get("x-forwarded-for")));
  const since = new Date(now.getTime() - TRACK_WINDOW_MS).toISOString();
  const attempts = await store.recentAttempts(bucket, since);
  if (attempts.length >= TRACK_ATTEMPT_LIMIT) return json({ error: TRACK_NOT_FOUND_MESSAGE }, 429);
  await store.recordAttempt(bucket, now.toISOString());
  const row = await loadTrackingOrder(db, parsed.data.orderCode);
  const revealed = revealTracking(row, parsed.data.phoneLast4, config.showAgreedPrice);
  if (revealed === null) return json({ error: TRACK_NOT_FOUND_MESSAGE }, 404);
  return json(revealed, 200);
};
