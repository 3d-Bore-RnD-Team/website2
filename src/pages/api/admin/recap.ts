import type { APIRoute } from "astro";
import { currentMonth, monthWindow } from "../../../server/calendar.ts";
import { systemClock } from "../../../server/clock.ts";
import { recapRows } from "../../../server/db/admin.ts";
import { monthlyRecap } from "../../../server/pricing.ts";
import type { ExpenseCategory } from "../../../server/constants.ts";
import { EXPENSE_CATEGORIES } from "../../../server/constants.ts";
import { monthQuerySchema } from "../../../server/validation.ts";
import { json, openAdminDb } from "../../../server/http.ts";

export const prerender = false;

const categoryOf = (value: string): ExpenseCategory =>
  EXPENSE_CATEGORIES.find((category) => category === value) ?? "OTHER";

export const GET: APIRoute = async ({ url, locals }) => {
  if (locals.admin === null) return json({ error: "unauthorized" }, 401);
  const opened = openAdminDb(process.env);
  if (opened === null) return json({ error: "unavailable" }, 503);
  const monthText =
    url.searchParams.get("month") ?? currentMonth(systemClock.now(), opened.config.appTimezone);
  if (!monthQuerySchema.safeParse(monthText).success) return json({ error: "invalid" }, 400);
  const window = monthWindow(monthText, opened.config.appTimezone);
  if (window === null) return json({ error: "invalid" }, 400);
  const rows = await recapRows(
    opened.db,
    window.start.toISOString(),
    window.end.toISOString(),
    window.startDate,
    window.endDate,
  );
  const recap = monthlyRecap(
    rows.completed.map((row) => ({
      agreedPriceIdr: row.agreedPriceIdr,
      orderMarginIdr: row.orderMarginIdr,
      operatorFeeIdr: row.operatorFeeIdr,
      operatorAdminId: row.operatorAdminId,
      status: "SELESAI",
    })),
    rows.expenses.map((row) => ({ amountIdr: row.amountIdr, category: categoryOf(row.category) })),
    opened.config,
  );
  return json({ month: monthText, recap, orders: rows.completed, expenses: rows.expenses }, 200);
};
