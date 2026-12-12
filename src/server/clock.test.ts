import { expect, it } from "vitest";
import { systemClock, systemIdSource, type Clock, type IdSource } from "./clock.ts";

it("reads wall time and random ids from injected sources", () => {
  const clock: Clock = { now: () => new Date("2026-12-12T00:00:00.000Z") };
  const ids: IdSource = {
    randomBytes: (size) => Buffer.alloc(size, 7),
    randomUUID: () => "00000000-0000-4000-8000-000000000001",
  };
  expect(clock.now().toISOString()).toBe("2026-12-12T00:00:00.000Z");
  expect(ids.randomUUID()).toBe("00000000-0000-4000-8000-000000000001");
  expect(ids.randomBytes(2)).toEqual(Buffer.from([7, 7]));
});

it("exposes the system clock and id source", () => {
  expect(systemClock.now().getTime()).toBeGreaterThan(0);
  expect(systemIdSource.randomUUID()).toMatch(/^[0-9a-f-]{36}$/i);
  expect(systemIdSource.randomBytes(4)).toHaveLength(4);
});
