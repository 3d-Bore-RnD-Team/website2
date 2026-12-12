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
): { readonly ok: true; readonly isPublished: boolean } | { readonly ok: false } => {
  if (isPublished && !(status === "SELESAI" && consentGranted)) return { ok: false };
  return { ok: true, isPublished: isPublished && consentGranted && status === "SELESAI" };
};

export const pageOffset = (page: number): number => (page - 1) * ORDER_PAGE_SIZE;
