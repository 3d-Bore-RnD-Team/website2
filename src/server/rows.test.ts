import { expect, it } from "vitest";
import { requiredRow } from "./rows.ts";

it("returns the first row and rejects an empty list", () => {
  expect(requiredRow([{ id: "a" }])).toEqual({ id: "a" });
  expect(() => requiredRow([])).toThrow(/expected a row/);
});
