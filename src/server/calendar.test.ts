import { expect, it } from "vitest";
import { currentMonth, deadlineUrgency, monthWindow } from "./calendar.ts";

it("bounds a Jakarta month and names the current month", () => {
  const december = monthWindow("2026-12", "Asia/Jakarta");
  expect(december?.start.toISOString()).toBe("2026-11-30T17:00:00.000Z");
  expect(december?.end.toISOString()).toBe("2026-12-31T17:00:00.000Z");
  expect(december?.startDate).toBe("2026-12-01");
  expect(december?.endDate).toBe("2027-01-01");
  expect(monthWindow("2026-13", "Asia/Jakarta")).toBeNull();
  expect(monthWindow("2612", "Asia/Jakarta")).toBeNull();
  expect(monthWindow("2026-01", "Asia/Jakarta")?.end.toISOString()).toBe("2026-01-31T17:00:00.000Z");
  expect(currentMonth(new Date("2026-11-30T17:00:00.000Z"), "Asia/Jakarta")).toBe("2026-12");
});

it("marks deadlines overdue, due within 48 hours, or neither", () => {
  const now = new Date("2026-12-12T03:00:00.000Z");
  expect(deadlineUrgency(null, now, "Asia/Jakarta")).toBe("none");
  expect(deadlineUrgency("12-12-2026", now, "Asia/Jakarta")).toBe("none");
  expect(deadlineUrgency("2026-12-10", now, "Asia/Jakarta")).toBe("overdue");
  expect(deadlineUrgency("2026-12-12", now, "Asia/Jakarta")).toBe("soon");
  expect(deadlineUrgency("2026-12-20", now, "Asia/Jakarta")).toBe("none");
});
