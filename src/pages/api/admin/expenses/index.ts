import type { APIRoute } from "astro";
import { createExpense } from "../../../../server/db/admin.ts";
import { expenseSchema } from "../../../../server/validation.ts";
import { json, openAdminDb, readJson } from "../../../../server/http.ts";

export const prerender = false;

export const POST: APIRoute = async ({ request, locals }) => {
  if (locals.admin === null) return json({ error: "unauthorized" }, 401);
  const opened = openAdminDb(process.env);
  if (opened === null) return json({ error: "unavailable" }, 503);
  const parsed = expenseSchema.safeParse(await readJson(request));
  if (!parsed.success) return json({ error: "invalid" }, 400);
  const created = await createExpense(opened.db, { ...parsed.data, adminId: locals.admin.id });
  return json(created, 201);
};
