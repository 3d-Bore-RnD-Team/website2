import type { APIRoute } from "astro";
import { deleteExpense } from "../../../../server/db/admin.ts";
import { uuidSchema } from "../../../../server/validation.ts";
import { json, openAdminDb } from "../../../../server/http.ts";

export const prerender = false;

export const DELETE: APIRoute = async ({ params, locals }) => {
  if (locals.admin === null) return json({ error: "unauthorized" }, 401);
  const id = params["id"];
  if (id === undefined || !uuidSchema.safeParse(id).success) return json({ error: "invalid" }, 400);
  const opened = openAdminDb(process.env);
  if (opened === null) return json({ error: "unavailable" }, 503);
  const deleted = await deleteExpense(opened.db, id);
  if (!deleted) return json({ error: "not_found" }, 404);
  return new Response(null, { status: 204 });
};
