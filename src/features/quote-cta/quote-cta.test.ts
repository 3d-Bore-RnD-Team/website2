import { expect, it } from "vitest";
import { quoteCta, quoteCtaLabel } from "./index.ts";

it("returns the Indonesian quote request label", () => {
  expect(quoteCtaLabel).toBe("Minta penawaran");
  expect(quoteCta()).toBe(quoteCtaLabel);
});
