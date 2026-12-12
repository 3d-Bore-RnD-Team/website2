import type { APIRoute } from "astro";
import { currentMonth, deadlineUrgency, monthWindow } from "../../../server/calendar.ts";
import { systemClock } from "../../../server/clock.ts";
import { listActiveDeadlines, recapRows, statusCountRows } from "../../../server/db/admin.ts";
import { monthlyRecap } from "../../../server/pricing.ts";
import { statusCounts } from "../../../server/status.ts";
import { monthQuerySchema } from "../../../server/validation.ts";
import { json, openAdminDb } from "../../../server/http.ts";

export const prerender = false;

export const GET: APIRoute = async ({ url, locals }) => {
  if (locals.admin === null) return json({ error: "unauthorized" }, 401);
  const opened = openAdminDb(process.env);
  if (opened === null) return json({ error: "unavailable" }, 503);
  const monthText =
    url.searchParams.get("month") ?? currentMonth(systemClock.now(), opened.config.appTimezone);
  if (!monthQuerySchema.safeParse(monthText).success) return json({ error: "invalid" }, 400);
  const window = monthWindow(monthText, opened.config.appTimezone);
  if (window === null) return json({ error: "invalid" }, 400);
  const now = systemClock.now();
  const deadlines = await listActiveDeadlines(opened.db);
  const overdue = deadlines.filter(
    (row) => deadlineUrgency(row.deadlineAt, now, opened.config.appTimezone) === "overdue",
  );
  const dueSoon = deadlines.filter(
    (row) => deadlineUrgency(row.deadlineAt, now, opened.config.appTimezone) === "soon",
  );
  const counts = statusCounts(
    (await statusCountRows(opened.db)).map((row) => ({ status: row.status, total: row.total })),
  );
  const recapSource = await recapRows(
    opened.db,
    window.start.toISOString(),
    window.end.toISOString(),
    window.startDate,
    window.endDate,
  );
  const recap = monthlyRecap(
    recapSource.completed.map((row) => ({
      agreedPriceIdr: row.agreedPriceIdr,
      orderMarginIdr: row.orderMarginIdr,
      operatorFeeIdr: row.operatorFeeIdr,
      operatorAdminId: row.operatorAdminId,
      status: "SELESAI",
    })),
    recapSource.expenses.map((row) => ({
      amountIdr: row.amountIdr,
      category: row.category === "FILAMENT_PURCHASE" ? "FILAMENT_PURCHASE" : "OTHER",
    })),
    opened.config,
  );
  return json({ month: monthText, counts, overdue, dueSoon, recap }, 200);
};
