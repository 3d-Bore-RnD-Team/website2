import type { APIRoute } from "astro";
import { listMaterials } from "../../../server/db/admin.ts";
import { json, openAdminDb } from "../../../server/http.ts";

export const prerender = false;

export const GET: APIRoute = async ({ locals }) => {
  if (locals.admin === null) return json({ error: "unauthorized" }, 401);
  const opened = openAdminDb(process.env);
  if (opened === null) return json({ error: "unavailable" }, 503);
  return json(await listMaterials(opened.db), 200);
};
