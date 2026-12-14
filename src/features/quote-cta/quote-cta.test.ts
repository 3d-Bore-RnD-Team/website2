import { expect, test } from "vitest";
import { quoteCtaLabel } from "./index.ts";

test("quoteCtaLabel returns the Indonesian quote request label", () => {
  expect(quoteCtaLabel()).toBe("Minta penawaran");
});
