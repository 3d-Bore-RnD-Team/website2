import type { ServerConfig } from "./config.ts";

export const MATERIAL_CODES = ["PLA", "PETG", "TPU", "PLA_PLUS", "SILK_PLA"] as const;
export type MaterialCode = (typeof MATERIAL_CODES)[number];

export const MATERIAL_NAMES: Record<MaterialCode, string> = {
  PLA: "PLA",
  PETG: "PETG",
  TPU: "TPU",
  PLA_PLUS: "PLA+",
  SILK_PLA: "Silk PLA",
};

export const MATERIAL_SORT: Record<MaterialCode, number> = {
  PLA: 1,
  PETG: 2,
  TPU: 3,
  PLA_PLUS: 4,
  SILK_PLA: 5,
};

export const materialSpecsConfirmed = (code: MaterialCode): boolean => {
  switch (code) {
    case "PLA":
    case "PETG":
    case "TPU":
      return true;
    case "PLA_PLUS":
    case "SILK_PLA":
      return false;
  }
};

export const materialRateIdr = (code: MaterialCode, config: ServerConfig): number => {
  switch (code) {
    case "PLA":
    case "PETG":
    case "TPU":
    case "PLA_PLUS":
    case "SILK_PLA":
      return config.defaultFilamentRateIdr;
  }
};
