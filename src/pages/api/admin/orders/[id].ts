import type { APIRoute } from "astro";
import { systemClock } from "../../../../server/clock.ts";
import { getOrder, patchOrder } from "../../../../server/db/admin.ts";
import { patchOrderSchema, uuidSchema } from "../../../../server/validation.ts";
import { json, openAdminDb, readJson } from "../../../../server/http.ts";

export const prerender = false;

const orderId = (params: Record<string, string | undefined>): string | null => {
  const id = params["id"];
  if (id === undefined || !uuidSchema.safeParse(id).success) return null;
  return id;
};

export const GET: APIRoute = async ({ params, locals }) => {
  if (locals.admin === null) return json({ error: "unauthorized" }, 401);
  const id = orderId(params);
  if (id === null) return json({ error: "invalid" }, 400);
  const opened = openAdminDb(process.env);
  if (opened === null) return json({ error: "unavailable" }, 503);
  const detail = await getOrder(opened.db, id);
  if (detail === null) return json({ error: "not_found" }, 404);
  return json(detail, 200);
};

export const PATCH: APIRoute = async ({ params, request, locals }) => {
  if (locals.admin === null) return json({ error: "unauthorized" }, 401);
  const id = orderId(params);
  if (id === null) return json({ error: "invalid" }, 400);
  const opened = openAdminDb(process.env);
  if (opened === null) return json({ error: "unavailable" }, 503);
  const parsed = patchOrderSchema.safeParse(await readJson(request));
  if (!parsed.success) return json({ error: "invalid" }, 400);
  const updated = await patchOrder(opened.db, id, {
    ...parsed.data,
    adminId: locals.admin.id,
    now: systemClock.now(),
  });
  if (updated === null) return json({ error: "not_found" }, 404);
  if ("error" in updated) return json({ error: updated.error }, 400);
  const detail = await getOrder(opened.db, id);
  return json(detail, 200);
};
