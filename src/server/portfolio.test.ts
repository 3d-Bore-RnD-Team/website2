import { expect, it } from "vitest";
import {
  serializePublicPortfolioItem,
  type ConsentInput,
  type PortfolioItemInput,
  type PortfolioMediaInput,
} from "./portfolio.ts";

const item: PortfolioItemInput = {
  slug: "casing-sensor",
  publicTitle: "Casing sensor",
  category: "ENCLOSURE",
  publicSummary: "Dudukan modul di bengkel",
  publicSpecs: { material: "PLA", color: "Hitam" },
  isFeatured: true,
  isPublished: true,
  publishedAt: "2026-12-12T00:00:00.000Z",
};

const consent = (overrides: Partial<ConsentInput>): ConsentInput => ({
  consentGranted: true,
  allowPhotos: true,
  allowBasicSpecs: true,
  allowProjectStory: true,
  allowCustomerAttribution: true,
  publicAttributionLabel: "Mahasiswa Teknik UI",
  ...overrides,
});

const media: PortfolioMediaInput[] = [
  {
    blobUrl: "https://blob.example/b.webp",
    blobPathname: "private/orders/secret-b.webp",
    altText: "samping",
    isCover: false,
    isPublicApproved: true,
    sortOrder: 2,
  },
  {
    blobUrl: "https://blob.example/a.webp",
    blobPathname: "private/orders/secret-a.webp",
    altText: null,
    isCover: true,
    isPublicApproved: true,
    sortOrder: 0,
  },
  {
    blobUrl: "https://blob.example/hidden.webp",
    blobPathname: "private/orders/qc.webp",
    altText: "qc",
    isCover: false,
    isPublicApproved: false,
    sortOrder: 1,
  },
];

it("projects only the consented allowlist and never customer name or phone", () => {
  const leaked = {
    ...item,
    fullName: "Budi Santoso",
    phoneE164: "+6281111111111",
    instagramHandle: "@budi_secret",
  };
  const published = serializePublicPortfolioItem(leaked, consent({}), media);
  expect(published).toEqual({
    slug: "casing-sensor",
    publicTitle: "Casing sensor",
    category: "ENCLOSURE",
    isFeatured: true,
    publishedAt: "2026-12-12T00:00:00.000Z",
    summary: "Dudukan modul di bengkel",
    specs: { material: "PLA", color: "Hitam" },
    attribution: "Mahasiswa Teknik UI",
    media: [
      { blobUrl: "https://blob.example/a.webp", altText: null, isCover: true, sortOrder: 0 },
      { blobUrl: "https://blob.example/b.webp", altText: "samping", isCover: false, sortOrder: 2 },
    ],
  });
  const encoded = JSON.stringify(published);
  expect(encoded).not.toContain("Budi Santoso");
  expect(encoded).not.toContain("+6281111111111");
  expect(encoded).not.toContain("@budi_secret");
  expect(encoded).not.toContain("secret-a");
  expect(encoded).not.toContain("qc.webp");
  expect(published).not.toHaveProperty("fullName");
  expect(published).not.toHaveProperty("phoneE164");
});

it("hides the item when consent is missing, the portfolio is unpublished, or the order is not complete", () => {
  expect(serializePublicPortfolioItem(item, consent({ consentGranted: false }), media)).toBeNull();
  expect(serializePublicPortfolioItem({ ...item, isPublished: false }, consent({}), media)).toBeNull();
  expect(serializePublicPortfolioItem({ ...item, orderStatus: "ANTRIAN" }, consent({}), media)).toBeNull();
  expect(serializePublicPortfolioItem({ ...item, orderStatus: "SELESAI" }, consent({}), media)?.slug).toBe(
    "casing-sensor",
  );
});

it("strips photos, specs, story and attribution when those flags are off", () => {
  const stripped = serializePublicPortfolioItem(
    { ...item, publicSummary: null, publicSpecs: null },
    consent({
      allowPhotos: false,
      allowBasicSpecs: false,
      allowProjectStory: false,
      allowCustomerAttribution: false,
      publicAttributionLabel: "Budi Santoso",
    }),
    media,
  );
  expect(stripped).toEqual({
    slug: "casing-sensor",
    publicTitle: "Casing sensor",
    category: "ENCLOSURE",
    isFeatured: true,
    publishedAt: "2026-12-12T00:00:00.000Z",
    summary: null,
    specs: null,
    attribution: null,
    media: [],
  });
  const emptyOptional = serializePublicPortfolioItem(
    { ...item, publicSummary: null, publicSpecs: null },
    consent({ publicAttributionLabel: null }),
    [],
  );
  expect(emptyOptional?.summary).toBeNull();
  expect(emptyOptional?.specs).toBeNull();
  expect(emptyOptional?.attribution).toBeNull();
  expect(emptyOptional?.media).toEqual([]);
});
