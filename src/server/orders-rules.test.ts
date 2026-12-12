import { expect, it } from "vitest";
import { ORDER_PAGE_SIZE, likePattern, pageOffset, publishDecision, slugify } from "./orders-rules.ts";

it("escapes like wildcards and builds a page offset", () => {
  expect(likePattern("100%_a\\b")).toBe("%100\\%\\_a\\\\b%");
  expect(likePattern("budi")).toBe("%budi%");
  expect(pageOffset(1)).toBe(0);
  expect(pageOffset(3)).toBe(ORDER_PAGE_SIZE * 2);
});

it("slugifies a public title", () => {
  expect(slugify("Casing Sensor ESP32")).toBe("casing-sensor-esp32");
  expect(slugify("  ---  ")).toBe("proyek");
  expect(slugify("Café")).toBe("cafe");
});

it("allows publish only for a consented completed order and hides on revoke", () => {
  expect(publishDecision("SELESAI", true, true)).toEqual({ ok: true, isPublished: true });
  expect(publishDecision("SELESAI", false, true)).toEqual({ ok: false });
  expect(publishDecision("ANTRIAN", true, true)).toEqual({ ok: false });
  expect(publishDecision("SELESAI", true, false)).toEqual({ ok: true, isPublished: false });
  expect(publishDecision("SELESAI", false, false)).toEqual({ ok: true, isPublished: false });
});
