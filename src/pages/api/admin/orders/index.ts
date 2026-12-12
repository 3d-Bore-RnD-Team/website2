import type { APIRoute } from "astro";
import { monthWindow } from "../../../../server/calendar.ts";
import { systemClock } from "../../../../server/clock.ts";
import { createOrder, listOrders } from "../../../../server/db/admin.ts";
import { defaultPricingInput } from "../../../../server/pricing.ts";
import { isOrderStatus } from "../../../../server/status.ts";
import { createOrderSchema, monthQuerySchema, parsePhone } from "../../../../server/validation.ts";
import { json, openAdminDb, readJson } from "../../../../server/http.ts";

export const prerender = false;

const pageOf = (value: string | null): number | null => {
  if (value === null || value === "") return 1;
  if (!/^\d+$/.test(value)) return null;
  const page = Number(value);
  return page >= 1 ? page : null;
};

export const GET: APIRoute = async ({ url, locals }) => {
  if (locals.admin === null) return json({ error: "unauthorized" }, 401);
  const opened = openAdminDb(process.env);
  if (opened === null) return json({ error: "unavailable" }, 503);
  const page = pageOf(url.searchParams.get("page"));
  if (page === null) return json({ error: "invalid" }, 400);
  const statusText = url.searchParams.get("status");
  const status = statusText === null || statusText === "" ? null : statusText;
  if (status !== null && !isOrderStatus(status)) return json({ error: "invalid" }, 400);
  const monthText = url.searchParams.get("month");
  let start: string | null = null;
  let end: string | null = null;
  if (monthText !== null && monthText !== "") {
    if (!monthQuerySchema.safeParse(monthText).success) return json({ error: "invalid" }, 400);
    const window = monthWindow(monthText, opened.config.appTimezone);
    if (window === null) return json({ error: "invalid" }, 400);
    start = window.start.toISOString();
    end = window.end.toISOString();
  }
  const patternText = url.searchParams.get("q");
  const pattern = patternText === null || patternText.trim() === "" ? null : patternText.trim();
  return json(await listOrders(opened.db, { status, pattern, start, end, page }), 200);
};

export const POST: APIRoute = async ({ request, locals }) => {
  if (locals.admin === null) return json({ error: "unauthorized" }, 401);
  const opened = openAdminDb(process.env);
  if (opened === null) return json({ error: "unavailable" }, 503);
  const parsed = createOrderSchema.safeParse(await readJson(request));
  if (!parsed.success) return json({ error: "invalid" }, 400);
  let phone;
  try {
    phone = parsePhone(parsed.data.customer.phone);
  } catch {
    return json({ error: "invalid" }, 400);
  }
  const body = parsed.data;
  const pricing = defaultPricingInput(opened.config, {
    estimatedGrams: body.estimatedGrams ?? 0,
    actualGrams: body.actualGrams === undefined ? null : body.actualGrams,
    filamentRateIdr: body.filamentRateIdr ?? opened.config.defaultFilamentRateIdr,
    operatorFeeIdr: body.operatorFeeIdr ?? opened.config.defaultOperatorFeeIdr,
    extraCostIdr: body.extraCostIdr ?? 0,
    channelFeeIdr: body.channelFeeIdr ?? opened.config.channelFeeDefaultIdr,
    agreedPriceIdr: body.agreedPriceIdr ?? 0,
  });
  const created = await createOrder(opened.db, {
    adminId: locals.admin.id,
    now: systemClock.now(),
    timeZone: opened.config.appTimezone,
    customer: {
      fullName: body.customer.fullName,
      phoneE164: phone.phoneE164,
      phoneLast4: phone.phoneLast4,
      instagramHandle: body.customer.instagramHandle ?? null,
      shopeeUsername: body.customer.shopeeUsername ?? null,
      notes: body.customer.notes ?? null,
    },
    orderName: body.orderName,
    serviceType: body.serviceType ?? "FDM",
    sourceChannel: body.sourceChannel ?? "WHATSAPP",
    materialCode: body.materialCode ?? null,
    materialColor: body.materialColor ?? null,
    quantity: body.quantity ?? 1,
    deadlineAt: body.deadlineAt ?? null,
    agreedPriceIdr: body.agreedPriceIdr ?? 0,
    paymentStatus: body.paymentStatus ?? "BELUM_BAYAR",
    paidAmountIdr: body.paidAmountIdr ?? 0,
    pricing,
    internalNotes: body.internalNotes ?? null,
  });
  if ("error" in created) return json({ error: created.error }, 400);
  return json(created, 201);
};
