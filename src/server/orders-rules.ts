import { ORDER_PAGE_SIZE } from "./constants.ts";
import type { OrderStatus } from "./status.ts";

export { ORDER_PAGE_SIZE };

export const likePattern = (value: string): string =>
  `%${value.replace(/[%_\\]/g, (character) => `\\${character}`)}%`;

export const slugify = (title: string): string => {
  const slug = title
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return slug === "" ? "proyek" : slug;
};

export const publishDecision = (
  status: OrderStatus,
  consentGranted: boolean,
  isPublished: boolean,
  currentlyPublished: boolean,
): { readonly ok: true; readonly isPublished: boolean } | { readonly ok: false } => {
  if (!consentGranted) {
    if (currentlyPublished || !isPublished) return { ok: true, isPublished: false };
    return { ok: false };
  }
  if (status !== "SELESAI") {
    if (isPublished) return { ok: false };
    return { ok: true, isPublished: false };
  }
  return { ok: true, isPublished };
};

export const pageOffset = (page: number): number => (page - 1) * ORDER_PAGE_SIZE;
