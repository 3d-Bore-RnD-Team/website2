import { createHash } from "node:crypto";
import type { IdSource } from "./clock.ts";

export const SESSION_MAX_AGE_SECONDS = 1_209_600;
export const SESSION_TTL_MS = SESSION_MAX_AGE_SECONDS * 1000;
export const LOGIN_FAILURE_LIMIT = 5;
export const LOGIN_WINDOW_MS = 15 * 60 * 1000;
export const TRACK_ATTEMPT_LIMIT = 15;
export const TRACK_WINDOW_MS = 5 * 60 * 1000;
export const LOGIN_FAILURE_MESSAGE = "Username atau password salah";
export const TRACK_NOT_FOUND_MESSAGE =
  "Pesanan tidak ditemukan. Periksa kembali ID Pesanan dan 4 digit terakhir nomor HP Anda.";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export const sessionCookieName = (secure: boolean): string =>
  secure ? "__Host-3dbore_session" : "3dbore_session";

export const serializeSessionCookie = (token: string, secure: boolean): string => {
  const parts = [
    `${sessionCookieName(secure)}=${token}`,
    "HttpOnly",
    "SameSite=Lax",
    "Path=/",
    `Max-Age=${String(SESSION_MAX_AGE_SECONDS)}`,
  ];
  if (secure) parts.push("Secure");
  return parts.join("; ");
};

export const clearSessionCookie = (secure: boolean): string => {
  const parts = [`${sessionCookieName(secure)}=`, "HttpOnly", "SameSite=Lax", "Path=/", "Max-Age=0"];
  if (secure) parts.push("Secure");
  return parts.join("; ");
};

export const readCookie = (header: string | null, name: string): string | null => {
  if (header === null || header.trim() === "") return null;
  for (const part of header.split(";")) {
    const trimmed = part.trim();
    const separator = trimmed.indexOf("=");
    if (separator <= 0) continue;
    if (trimmed.slice(0, separator) === name) return trimmed.slice(separator + 1);
  }
  return null;
};

export const issueSessionToken = (ids: IdSource): { readonly token: string; readonly tokenHash: string } => {
  const token = ids.randomBytes(32).toString("base64url");
  return { token, tokenHash: hashSessionToken(token) };
};

export const hashSessionToken = (token: string): string => createHash("sha256").update(token).digest("hex");

export const sessionIsCurrent = (expiresAt: string, now: Date): boolean =>
  Date.parse(expiresAt) > now.getTime();

export const csrfAccepted = (
  method: string,
  origin: string | null,
  referer: string | null,
  siteUrl: string,
): boolean => {
  if (SAFE_METHODS.has(method.toUpperCase())) return true;
  const source = origin !== null && origin.trim() !== "" ? origin : referer;
  if (source === null || source.trim() === "") return false;
  try {
    return new URL(source).origin === new URL(siteUrl).origin;
  } catch {
    return false;
  }
};

export interface WindowDecision {
  readonly allowed: boolean;
  readonly retryAt: string | null;
}

export const slidingWindow = (
  attempts: readonly string[],
  now: Date,
  limit: number,
  windowMs: number,
): WindowDecision => {
  const start = now.getTime() - windowMs;
  const recent = attempts.filter((iso) => Date.parse(iso) > start);
  if (recent.length < limit) return { allowed: true, retryAt: null };
  const oldest = recent.reduce((left, right) => (Date.parse(left) <= Date.parse(right) ? left : right));
  return { allowed: false, retryAt: new Date(Date.parse(oldest) + windowMs).toISOString() };
};

export const clientIp = (forwarded: string | null): string => {
  if (forwarded === null || forwarded.trim() === "") return "unknown";
  const first = forwarded.split(",")[0];
  if (first === undefined || first.trim() === "") return "unknown";
  return first.trim();
};

export const loginRateKey = (ip: string, username: string): string => `login:${ip}:${username}`;

export const trackRateKey = (ip: string): string => `track:${ip}`;
