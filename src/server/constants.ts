export const SERVICE_TYPES = ["FDM", "CAD", "CNC", "COMBINED"] as const;

export const SOURCE_CHANNELS = ["WHATSAPP", "INSTAGRAM", "SHOPEE", "WEB_BUILDER", "OTHER"] as const;

export const PAYMENT_STATUSES = ["BELUM_BAYAR", "DP", "LUNAS"] as const;

export const EXPENSE_CATEGORIES = [
  "FILAMENT_PURCHASE",
  "MAINTENANCE",
  "PACKAGING",
  "OVERHEAD",
  "MARKETING",
  "OTHER",
] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export const FILAMENT_PURCHASE_CATEGORY = "FILAMENT_PURCHASE" satisfies ExpenseCategory;

export const PAID_BY = ["STORE_CASH", "REZA", "BORIS"] as const;

export const STORE_CASH_BASIS = "monthly_net_profit" as const;
export const OVERHEAD_ALLOCATION = "monthly_recap" as const;
export const ORDER_CODE_FORMAT = "ORD-YYMM-NNN" as const;
export const RECAP_COMPLETION_STATUS = "SELESAI" as const;
export const OPERATOR_FEE_ATTRIBUTION = "per_owner" as const;
export const MATERIAL_RATE_POLICY = "uniform_default_snapshot" as const;
export const CHANNEL_FEE_DEFAULT_IDR = 0;
export const PRIMARY_MATERIAL_COUNT = 1;
export const ORDER_PAGE_SIZE = 20;
export const DEADLINE_SOON_MS = 48 * 60 * 60 * 1000;
