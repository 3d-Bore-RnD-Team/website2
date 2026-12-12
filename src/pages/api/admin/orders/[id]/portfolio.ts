import type { APIRoute } from "astro";
import { systemClock } from "../../../../../server/clock.ts";
import { savePortfolio } from "../../../../../server/db/admin.ts";
import { portfolioSchema, uuidSchema } from "../../../../../server/validation.ts";
import { json, openAdminDb, readJson } from "../../../../../server/http.ts";

export const prerender = false;

export const PUT: APIRoute = async ({ params, request, locals }) => {
  if (locals.admin === null) return json({ error: "unauthorized" }, 401);
  const id = params["id"];
  if (id === undefined || !uuidSchema.safeParse(id).success) return json({ error: "invalid" }, 400);
  const opened = openAdminDb(process.env);
  if (opened === null) return json({ error: "unavailable" }, 503);
  const parsed = portfolioSchema.safeParse(await readJson(request));
  if (!parsed.success) return json({ error: "invalid" }, 400);
  const saved = await savePortfolio(opened.db, id, {
    adminId: locals.admin.id,
    now: systemClock.now(),
    consentGranted: parsed.data.consent.consentGranted,
    consentChannel: parsed.data.consent.consentChannel ?? null,
    allowPhotos: parsed.data.consent.allowPhotos,
    allowBasicSpecs: parsed.data.consent.allowBasicSpecs,
    allowProjectStory: parsed.data.consent.allowProjectStory,
    allowCustomerAttribution: parsed.data.consent.allowCustomerAttribution,
    publicAttributionLabel: parsed.data.consent.publicAttributionLabel ?? null,
    publicTitle: parsed.data.portfolio.publicTitle,
    category: parsed.data.portfolio.category ?? "PROTOTYPE",
    publicSummary: parsed.data.portfolio.publicSummary ?? null,
    publicSpecs: parsed.data.portfolio.publicSpecs ?? null,
    isFeatured: parsed.data.portfolio.isFeatured ?? false,
    isPublished: parsed.data.portfolio.isPublished,
  });
  if (saved === null) return json({ error: "not_found" }, 404);
  if ("error" in saved) return json({ error: saved.error }, 400);
  return json(saved, 200);
};
