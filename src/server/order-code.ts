import type { Clock } from "./clock.ts";

export const formatOrderCode = (year: number, month: number, sequence: number): string => {
  const yearText = String(year % 100).padStart(2, "0");
  const monthText = String(month).padStart(2, "0");
  const sequenceText = String(sequence).padStart(Math.max(3, String(sequence).length), "0");
  return `ORD-${yearText}${monthText}-${sequenceText}`;
};

export const nextOrderSequence = (existingSequences: readonly number[]): number => {
  if (existingSequences.length === 0) return 1;
  return Math.max(...existingSequences) + 1;
};

export const orderCodeAt = (
  instant: Date,
  existingSequences: readonly number[],
  timeZone: string,
): string => {
  const formatted = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(instant);
  const year = Number(formatted.slice(0, 4));
  const month = Number(formatted.slice(5, 7));
  return formatOrderCode(year, month, nextOrderSequence(existingSequences));
};

export const orderCodeNow = (clock: Clock, existingSequences: readonly number[], timeZone: string): string =>
  orderCodeAt(clock.now(), existingSequences, timeZone);
