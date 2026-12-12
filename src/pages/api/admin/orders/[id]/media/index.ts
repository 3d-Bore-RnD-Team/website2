import type { APIRoute } from "astro";
import { put } from "@vercel/blob";
import { systemIdSource } from "../../../../../../server/clock.ts";
import { insertMedia } from "../../../../../../server/db/admin.ts";
import { preparePortfolioImage } from "../../../../../../server/media.ts";
import { uuidSchema } from "../../../../../../server/validation.ts";
import { json, openAdminDb } from "../../../../../../server/http.ts";

export const prerender = false;

export const POST: APIRoute = async ({ params, request, locals }) => {
  if (locals.admin === null) return json({ error: "unauthorized" }, 401);
  const orderId = params["id"];
  if (orderId === undefined || !uuidSchema.safeParse(orderId).success) return json({ error: "invalid" }, 400);
  const opened = openAdminDb(process.env);
  if (opened === null || opened.config.blobReadWriteToken === "") return json({ error: "unavailable" }, 503);
  const form = await request.formData();
  const file = form.get("file");
  if (file === null || typeof file === "string") return json({ error: "invalid" }, 400);
  const altText = form.get("altText");
  if (typeof altText === "string" && altText.length > 180) return json({ error: "invalid" }, 400);
  const prepared = await preparePortfolioImage(new Uint8Array(await file.arrayBuffer()));
  if ("error" in prepared) return json({ error: prepared.error }, 400);
  const id = systemIdSource.randomUUID();
  const pathname = `orders/${orderId}/${id}.webp`;
  const stored = await put(pathname, prepared.body, {
    access: "public",
    contentType: "image/webp",
    token: opened.config.blobReadWriteToken,
  });
  const created = await insertMedia(opened.db, {
    id,
    orderId,
    blobUrl: stored.url,
    blobPathname: stored.pathname,
    altText: typeof altText === "string" && altText !== "" ? altText : null,
    isPublicApproved: form.get("isPublicApproved") === "true",
  });
  if (created === null) return json({ error: "not_found" }, 404);
  return json(created, 201);
};
