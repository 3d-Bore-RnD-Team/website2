import type { APIRoute } from "astro";
import { del } from "@vercel/blob";
import { removeMedia } from "../../../../../../server/db/admin.ts";
import { uuidSchema } from "../../../../../../server/validation.ts";
import { json, openAdminDb } from "../../../../../../server/http.ts";

export const prerender = false;

const pathId = (params: Record<string, string | undefined>, name: string): string | null => {
  const value = params[name];
  if (value === undefined || !uuidSchema.safeParse(value).success) return null;
  return value;
};

export const DELETE: APIRoute = async ({ params, locals }) => {
  if (locals.admin === null) return json({ error: "unauthorized" }, 401);
  const orderId = pathId(params, "id");
  const mediaId = pathId(params, "mediaId");
  if (orderId === null || mediaId === null) return json({ error: "invalid" }, 400);
  const opened = openAdminDb(process.env);
  if (opened === null) return json({ error: "unavailable" }, 503);
  const removed = await removeMedia(opened.db, orderId, mediaId);
  if (removed === null) return json({ error: "not_found" }, 404);
  if (opened.config.blobReadWriteToken !== "") {
    await del(removed.pathname, { token: opened.config.blobReadWriteToken });
  }
  return new Response(null, { status: 204 });
};
