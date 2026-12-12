import { DEADLINE_SOON_MS } from "./constants.ts";

const zonedMidnight = (year: number, month: number, day: number, timeZone: string): Date => {
  const utcGuess = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  const parts: Record<string, string> = {};
  for (const part of new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(utcGuess)) {
    if (part.type !== "literal") parts[part.type] = part.value;
  }
  const asIfUtc = Date.UTC(
    Number(parts["year"]),
    Number(parts["month"]) - 1,
    Number(parts["day"]),
    Number(parts["hour"]) % 24,
    Number(parts["minute"]),
    Number(parts["second"]),
  );
  return new Date(Date.UTC(year, month - 1, day, 0, 0, 0) - (asIfUtc - utcGuess.getTime()));
};

const dateText = (instant: Date, timeZone: string): string =>
  new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(
    instant,
  );

export interface MonthWindow {
  readonly start: Date;
  readonly end: Date;
  readonly startDate: string;
  readonly endDate: string;
}

export const monthWindow = (month: string, timeZone: string): MonthWindow | null => {
  const match = /^(\d{4})-(\d{2})$/.exec(month);
  if (match === null) return null;
  const year = Number(match[1]);
  const monthNumber = Number(match[2]);
  if (monthNumber < 1 || monthNumber > 12) return null;
  const next = monthNumber === 12 ? { year: year + 1, month: 1 } : { year, month: monthNumber + 1 };
  const start = zonedMidnight(year, monthNumber, 1, timeZone);
  const end = zonedMidnight(next.year, next.month, 1, timeZone);
  return { start, end, startDate: dateText(start, timeZone), endDate: dateText(end, timeZone) };
};

export const currentMonth = (now: Date, timeZone: string): string => dateText(now, timeZone).slice(0, 7);

export const deadlineUrgency = (
  deadlineAt: string | null,
  now: Date,
  timeZone: string,
): "none" | "overdue" | "soon" => {
  if (deadlineAt === null) return "none";
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(deadlineAt);
  if (match === null) return "none";
  const end = zonedMidnight(Number(match[1]), Number(match[2]), Number(match[3]), timeZone);
  end.setUTCDate(end.getUTCDate() + 1);
  if (end.getTime() <= now.getTime()) return "overdue";
  if (end.getTime() - now.getTime() <= DEADLINE_SOON_MS) return "soon";
  return "none";
};
