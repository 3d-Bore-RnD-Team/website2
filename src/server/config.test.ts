import { expect, it } from "vitest";
import { loadConfig } from "./config.ts";

it("uses the technical specification defaults when env is empty", () => {
  const config = loadConfig({});
  expect(config).toMatchObject({
    appTimezone: "Asia/Jakarta",
    defaultFilamentRateIdr: 128,
    defaultOperatorFeeIdr: 10_000,
    monthlyOverheadIdr: 150_000,
    storeCashPercent: 25,
    showAgreedPrice: true,
    publicSiteUrl: "https://3dbore.web.id",
    publicWhatsappNumber: "",
    databaseUrl: "",
    databaseUrlUnpooled: "",
    blobReadWriteToken: "",
    storeCashBasis: "monthly_net_profit",
    overheadAllocation: "monthly_recap",
    orderCodeFormat: "ORD-YYMM-NNN",
    recapCompletionStatus: "SELESAI",
    operatorFeeAttribution: "per_owner",
    materialRatePolicy: "uniform_default_snapshot",
    channelFeeDefaultIdr: 0,
    primaryMaterialCount: 1,
  });
});

it("reads configured integers, booleans and text", () => {
  const config = loadConfig({
    APP_TIMEZONE: " Asia/Jakarta ",
    DEFAULT_FILAMENT_RATE_IDR: "200",
    DEFAULT_OPERATOR_FEE_IDR: "0",
    MONTHLY_OVERHEAD_IDR: "0",
    STORE_CASH_PERCENT: "0",
    SHOW_AGREED_PRICE: "false",
    PUBLIC_SITE_URL: "https://preview.example",
    PUBLIC_WHATSAPP_NUMBER: "6281234567890",
    DATABASE_URL: "postgres://db",
    DATABASE_URL_UNPOOLED: "postgres://direct",
    BLOB_READ_WRITE_TOKEN: "token",
  });
  expect(config.defaultFilamentRateIdr).toBe(200);
  expect(config.defaultOperatorFeeIdr).toBe(0);
  expect(config.monthlyOverheadIdr).toBe(0);
  expect(config.storeCashPercent).toBe(0);
  expect(config.showAgreedPrice).toBe(false);
  expect(config.publicSiteUrl).toBe("https://preview.example");
  expect(config.publicWhatsappNumber).toBe("6281234567890");
  expect(config.databaseUrl).toBe("postgres://db");
  expect(config.databaseUrlUnpooled).toBe("postgres://direct");
  expect(config.blobReadWriteToken).toBe("token");
  expect(config.appTimezone).toBe("Asia/Jakarta");
});

it("treats blank env values as missing", () => {
  const config = loadConfig({
    APP_TIMEZONE: "  ",
    DEFAULT_FILAMENT_RATE_IDR: "",
    SHOW_AGREED_PRICE: "   ",
    PUBLIC_SITE_URL: " ",
    STORE_CASH_PERCENT: "100",
    SHOW_AGREED_PRICE_UNUSED: "",
  });
  expect(config.appTimezone).toBe("Asia/Jakarta");
  expect(config.defaultFilamentRateIdr).toBe(128);
  expect(config.showAgreedPrice).toBe(true);
  expect(config.publicSiteUrl).toBe("https://3dbore.web.id");
  expect(config.storeCashPercent).toBe(100);
});

it("rejects invalid config values", () => {
  expect(() => loadConfig({ DEFAULT_FILAMENT_RATE_IDR: "12.5" })).toThrow(/integer/);
  expect(() => loadConfig({ DEFAULT_OPERATOR_FEE_IDR: "-1" })).toThrow(/zero or greater/);
  expect(() => loadConfig({ MONTHLY_OVERHEAD_IDR: "nope" })).toThrow(/integer/);
  expect(() => loadConfig({ STORE_CASH_PERCENT: "-1" })).toThrow(/between 0 and 100/);
  expect(() => loadConfig({ STORE_CASH_PERCENT: "101" })).toThrow(/between 0 and 100/);
  expect(() => loadConfig({ STORE_CASH_PERCENT: "25.5" })).toThrow(/integer/);
  expect(() => loadConfig({ SHOW_AGREED_PRICE: "yes" })).toThrow(/true or false/);
  expect(loadConfig({ SHOW_AGREED_PRICE: "true" }).showAgreedPrice).toBe(true);
});
