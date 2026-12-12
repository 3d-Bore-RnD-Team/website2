import { expect, it } from "vitest";
import type { Clock } from "./clock.ts";
import { formatOrderCode, nextOrderSequence, orderCodeAt, orderCodeNow } from "./order-code.ts";

it("formats ORD-YYMM-NNN and widens past 999", () => {
  expect(formatOrderCode(2026, 12, 3)).toBe("ORD-2612-003");
  expect(formatOrderCode(2026, 1, 12)).toBe("ORD-2601-012");
  expect(formatOrderCode(2000, 12, 1)).toBe("ORD-0012-001");
  expect(formatOrderCode(2026, 12, 1000)).toBe("ORD-2612-1000");
});

it("takes the next sequence from the max in that month", () => {
  expect(nextOrderSequence([])).toBe(1);
  expect(nextOrderSequence([1, 3])).toBe(4);
  expect(nextOrderSequence([2])).toBe(3);
});

it("uses the Asia/Jakarta month from an injected clock", () => {
  expect(orderCodeAt(new Date("2026-11-30T16:59:59.000Z"), [], "Asia/Jakarta")).toBe("ORD-2611-001");
  expect(orderCodeAt(new Date("2026-11-30T17:00:00.000Z"), [1, 2], "Asia/Jakarta")).toBe("ORD-2612-003");
  expect(orderCodeAt(new Date("2026-12-31T16:59:59.000Z"), [], "Asia/Jakarta")).toBe("ORD-2612-001");
  expect(orderCodeAt(new Date("2026-12-31T17:00:00.000Z"), [], "Asia/Jakarta")).toBe("ORD-2701-001");
  const clock: Clock = { now: () => new Date("2026-12-11T17:00:00.000Z") };
  expect(orderCodeNow(clock, [], "Asia/Jakarta")).toBe("ORD-2612-001");
});
