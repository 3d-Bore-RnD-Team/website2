import { expect, it } from "vitest";
import { loadConfig } from "./config.ts";
import {
  MATERIAL_CODES,
  MATERIAL_NAMES,
  MATERIAL_SORT,
  materialRateIdr,
  materialSpecsConfirmed,
} from "./materials.ts";

it("confirms PLA, PETG and TPU and leaves PLA+ and Silk PLA unconfirmed", () => {
  const config = loadConfig({});
  for (const code of MATERIAL_CODES) {
    expect(materialRateIdr(code, config)).toBe(128);
    expect(MATERIAL_SORT[code]).toBeGreaterThan(0);
    expect(MATERIAL_NAMES[code].length).toBeGreaterThan(0);
  }
  expect(materialSpecsConfirmed("PLA")).toBe(true);
  expect(materialSpecsConfirmed("PETG")).toBe(true);
  expect(materialSpecsConfirmed("TPU")).toBe(true);
  expect(materialSpecsConfirmed("PLA_PLUS")).toBe(false);
  expect(materialSpecsConfirmed("SILK_PLA")).toBe(false);
  expect(materialRateIdr("PETG", loadConfig({ DEFAULT_FILAMENT_RATE_IDR: "150" }))).toBe(150);
});
