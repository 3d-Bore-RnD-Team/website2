import type { APIRoute } from "astro";
import { searchCustomers } from "../../../server/db/admin.ts";
import { json, openAdminDb } from "../../../server/http.ts";

export const prerender = false;

export const GET: APIRoute = async ({ url, locals }) => {
  if (locals.admin === null) return json({ error: "unauthorized" }, 401);
  const opened = openAdminDb(process.env);
  if (opened === null) return json({ error: "unavailable" }, 503);
  const query = url.searchParams.get("q") ?? "";
  return json(await searchCustomers(opened.db, query), 200);
};
