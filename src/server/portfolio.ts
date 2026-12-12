import type { OrderStatus } from "./status.ts";

export interface PortfolioItemInput {
  readonly slug: string;
  readonly publicTitle: string;
  readonly category: string;
  readonly publicSummary: string | null;
  readonly publicSpecs: Readonly<Record<string, unknown>> | null;
  readonly isFeatured: boolean;
  readonly isPublished: boolean;
  readonly publishedAt: string | null;
  readonly orderStatus?: OrderStatus;
}

export interface ConsentInput {
  readonly consentGranted: boolean;
  readonly allowPhotos: boolean;
  readonly allowBasicSpecs: boolean;
  readonly allowProjectStory: boolean;
  readonly allowCustomerAttribution: boolean;
  readonly publicAttributionLabel: string | null;
}

export interface PortfolioMediaInput {
  readonly blobUrl: string;
  readonly blobPathname: string;
  readonly altText: string | null;
  readonly isCover: boolean;
  readonly isPublicApproved: boolean;
  readonly sortOrder: number;
}

interface PublicPortfolioMedia {
  readonly blobUrl: string;
  readonly altText: string | null;
  readonly isCover: boolean;
  readonly sortOrder: number;
}

export interface PublicPortfolioItem {
  readonly slug: string;
  readonly publicTitle: string;
  readonly category: string;
  readonly isFeatured: boolean;
  readonly publishedAt: string | null;
  readonly summary: string | null;
  readonly specs: Readonly<Record<string, unknown>> | null;
  readonly attribution: string | null;
  readonly media: readonly PublicPortfolioMedia[];
}

export const serializePublicPortfolioItem = (
  item: PortfolioItemInput,
  consent: ConsentInput,
  media: readonly PortfolioMediaInput[],
): PublicPortfolioItem | null => {
  if (item.orderStatus !== undefined && item.orderStatus !== "SELESAI") return null;
  if (!consent.consentGranted || !item.isPublished) return null;
  const publicMedia = consent.allowPhotos
    ? media
        .filter((entry) => entry.isPublicApproved)
        .slice()
        .sort((left, right) => left.sortOrder - right.sortOrder)
        .map((entry) => ({
          blobUrl: entry.blobUrl,
          altText: entry.altText,
          isCover: entry.isCover,
          sortOrder: entry.sortOrder,
        }))
    : [];
  return {
    slug: item.slug,
    publicTitle: item.publicTitle,
    category: item.category,
    isFeatured: item.isFeatured,
    publishedAt: item.publishedAt,
    summary: consent.allowProjectStory ? item.publicSummary : null,
    specs: consent.allowBasicSpecs ? item.publicSpecs : null,
    attribution: consent.allowCustomerAttribution ? consent.publicAttributionLabel : null,
    media: publicMedia,
  };
};
