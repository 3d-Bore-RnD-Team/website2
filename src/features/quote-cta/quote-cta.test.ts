import { expect, it } from "vitest";
import { quoteCtaLabel } from "./index.ts";

it("returns the Indonesian quote request CTA label", () => {
  expect(quoteCtaLabel()).toBe("Minta Penawaran");
});
