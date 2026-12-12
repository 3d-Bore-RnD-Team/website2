import { expect, it } from "vitest";
import type { IdSource } from "./clock.ts";
import {
  LOGIN_FAILURE_LIMIT,
  LOGIN_WINDOW_MS,
  SESSION_MAX_AGE_SECONDS,
  TRACK_ATTEMPT_LIMIT,
  TRACK_WINDOW_MS,
  clearSessionCookie,
  clientIp,
  csrfAccepted,
  hashSessionToken,
  issueSessionToken,
  loginRateKey,
  readCookie,
  serializeSessionCookie,
  sessionCookieName,
  sessionIsCurrent,
  slidingWindow,
  trackRateKey,
} from "./access.ts";

const ids: IdSource = {
  randomBytes: (size) => Buffer.alloc(size, 9),
  randomUUID: () => "00000000-0000-4000-8000-000000000002",
};

it("builds the host cookie for https and the localhost fallback", () => {
  expect(SESSION_MAX_AGE_SECONDS).toBe(1_209_600);
  expect(sessionCookieName(true)).toBe("__Host-3dbore_session");
  expect(serializeSessionCookie("abc", true)).toBe(
    "__Host-3dbore_session=abc; HttpOnly; SameSite=Lax; Path=/; Max-Age=1209600; Secure",
  );
  expect(serializeSessionCookie("abc", false)).toBe(
    "3dbore_session=abc; HttpOnly; SameSite=Lax; Path=/; Max-Age=1209600",
  );
  expect(clearSessionCookie(true)).toContain("__Host-3dbore_session=;");
  expect(clearSessionCookie(true)).toContain("Max-Age=0");
  expect(clearSessionCookie(false)).not.toContain("Secure");
});

it("reads one named cookie", () => {
  expect(readCookie(null, "a")).toBeNull();
  expect(readCookie("   ", "a")).toBeNull();
  expect(readCookie("a=1; b=2", "b")).toBe("2");
  expect(readCookie("a=1; broken; =x", "missing")).toBeNull();
});

it("issues a sha256 session token and treats expiry as exclusive", () => {
  const issued = issueSessionToken(ids);
  expect(issued.token).toBe(Buffer.alloc(32, 9).toString("base64url"));
  expect(issued.tokenHash).toBe(hashSessionToken(issued.token));
  expect(issued.tokenHash).toHaveLength(64);
  const now = new Date("2026-12-12T00:00:00.000Z");
  expect(sessionIsCurrent("2026-12-12T00:00:00.001Z", now)).toBe(true);
  expect(sessionIsCurrent("2026-12-12T00:00:00.000Z", now)).toBe(false);
  expect(sessionIsCurrent("2026-12-11T23:59:59.000Z", now)).toBe(false);
});

it("checks Origin or Referer against the site for state changes", () => {
  expect(csrfAccepted("GET", null, null, "https://3dbore.web.id")).toBe(true);
  expect(csrfAccepted("post", "https://3dbore.web.id", null, "https://3dbore.web.id/admin")).toBe(true);
  expect(csrfAccepted("POST", "https://evil.example", null, "https://3dbore.web.id")).toBe(false);
  expect(csrfAccepted("POST", "  ", "https://3dbore.web.id/layanan", "https://3dbore.web.id")).toBe(true);
  expect(csrfAccepted("DELETE", null, null, "https://3dbore.web.id")).toBe(false);
  expect(csrfAccepted("POST", "not a url", null, "https://3dbore.web.id")).toBe(false);
  expect(csrfAccepted("POST", "https://3dbore.web.id", null, "not a site")).toBe(false);
});

it("allows a sliding window and blocks once the limit is reached", () => {
  const now = new Date("2026-12-12T00:15:00.000Z");
  const inside = "2026-12-12T00:14:00.000Z";
  const edge = "2026-12-12T00:00:00.000Z";
  expect(slidingWindow([], now, LOGIN_FAILURE_LIMIT, LOGIN_WINDOW_MS)).toEqual({
    allowed: true,
    retryAt: null,
  });
  expect(slidingWindow([edge, inside], now, 2, LOGIN_WINDOW_MS).allowed).toBe(true);
  const blocked = slidingWindow([inside, "2026-12-12T00:10:00.000Z"], now, 2, LOGIN_WINDOW_MS);
  expect(blocked.allowed).toBe(false);
  expect(blocked.retryAt).toBe("2026-12-12T00:25:00.000Z");
  expect(clientIp(null)).toBe("unknown");
  expect(clientIp("  ")).toBe("unknown");
  expect(clientIp("203.0.113.5, 10.0.0.1")).toBe("203.0.113.5");
  expect(clientIp(",10.0.0.1")).toBe("unknown");
  expect(loginRateKey("1.2.3.4", "reza")).toBe("login:1.2.3.4:reza");
  expect(trackRateKey("1.2.3.4")).toBe("track:1.2.3.4");
  expect(TRACK_ATTEMPT_LIMIT).toBe(15);
  expect(TRACK_WINDOW_MS).toBe(300_000);
});
