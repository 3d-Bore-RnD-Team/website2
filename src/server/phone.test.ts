import { expect, it } from "vitest";
import { normalizePhone } from "./phone.ts";

it("normalizes Indonesian numbers to E.164 and last4", () => {
  expect(normalizePhone("081234567890")).toEqual({ phoneE164: "+6281234567890", phoneLast4: "7890" });
  expect(normalizePhone("0812 3456 7890")).toEqual({ phoneE164: "+6281234567890", phoneLast4: "7890" });
  expect(normalizePhone("0812-3456-7890")).toEqual({ phoneE164: "+6281234567890", phoneLast4: "7890" });
  expect(normalizePhone("(0812) 3456 7890")).toEqual({ phoneE164: "+6281234567890", phoneLast4: "7890" });
  expect(normalizePhone("+6281234568912")).toEqual({ phoneE164: "+6281234568912", phoneLast4: "8912" });
  expect(normalizePhone("+62 812 3456 8912")).toEqual({ phoneE164: "+6281234568912", phoneLast4: "8912" });
  expect(normalizePhone("6281234568912")).toEqual({ phoneE164: "+6281234568912", phoneLast4: "8912" });
  expect(normalizePhone("62 812-3456-8912")).toEqual({ phoneE164: "+6281234568912", phoneLast4: "8912" });
});

it("accepts 10 to 15 digits after the plus", () => {
  expect(normalizePhone("+6212345678")).toEqual({ phoneE164: "+6212345678", phoneLast4: "5678" });
  expect(normalizePhone("+123456789012345")).toEqual({
    phoneE164: "+123456789012345",
    phoneLast4: "2345",
  });
});

it("rejects empty, short, long and non-numeric input", () => {
  expect(normalizePhone("")).toBeNull();
  expect(normalizePhone("   ")).toBeNull();
  expect(normalizePhone("081234")).toBeNull();
  expect(normalizePhone("+621234567")).toBeNull();
  expect(normalizePhone("+1234567890123456")).toBeNull();
  expect(normalizePhone("123456789012")).toBeNull();
  expect(normalizePhone("02112345678")).toBeNull();
  expect(normalizePhone("+62abc1234567")).toBeNull();
  expect(normalizePhone("++6281234567890")).toBeNull();
  expect(normalizePhone("+0812345678901")).toBeNull();
});
