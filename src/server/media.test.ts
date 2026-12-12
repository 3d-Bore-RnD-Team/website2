import { expect, it } from "vitest";
import { MAX_IMAGE_BYTES, imageKind, preparePortfolioImage } from "./media.ts";

const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

it("recognizes jpeg, png and webp magic bytes", () => {
  expect(imageKind(Uint8Array.from([0xff, 0xd8, 0xff, 0x00]))).toBe("jpeg");
  expect(imageKind(png)).toBe("png");
  const webp = new Uint8Array(12);
  webp.set([0x52, 0x49, 0x46, 0x46], 0);
  webp.set([0x57, 0x45, 0x42, 0x50], 8);
  expect(imageKind(webp)).toBe("webp");
  expect(imageKind(Uint8Array.from([1, 2, 3]))).toBeNull();
  expect(imageKind(new Uint8Array())).toBeNull();
});

it("resizes a real png and rejects size, type and broken files", async () => {
  const prepared = await preparePortfolioImage(png);
  expect("body" in prepared).toBe(true);
  if ("body" in prepared) expect(prepared.body.byteLength).toBeGreaterThan(0);
  expect(await preparePortfolioImage(new Uint8Array(MAX_IMAGE_BYTES + 1))).toEqual({ error: "size" });
  expect(await preparePortfolioImage(Uint8Array.from([1, 2, 3, 4]))).toEqual({ error: "type" });
  expect(await preparePortfolioImage(Uint8Array.from([0xff, 0xd8, 0xff, 0x00]))).toEqual({ error: "type" });
});
