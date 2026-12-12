import {
  CHANNEL_FEE_DEFAULT_IDR,
  MATERIAL_RATE_POLICY,
  OPERATOR_FEE_ATTRIBUTION,
  ORDER_CODE_FORMAT,
  OVERHEAD_ALLOCATION,
  PRIMARY_MATERIAL_COUNT,
  RECAP_COMPLETION_STATUS,
  STORE_CASH_BASIS,
} from "./constants.ts";

export interface ServerConfig {
  readonly appTimezone: string;
  readonly defaultFilamentRateIdr: number;
  readonly defaultOperatorFeeIdr: number;
  readonly monthlyOverheadIdr: number;
  readonly storeCashPercent: number;
  readonly showAgreedPrice: boolean;
  readonly publicSiteUrl: string;
  readonly publicWhatsappNumber: string;
  readonly databaseUrl: string;
  readonly databaseUrlUnpooled: string;
  readonly blobReadWriteToken: string;
  readonly storeCashBasis: typeof STORE_CASH_BASIS;
  readonly overheadAllocation: typeof OVERHEAD_ALLOCATION;
  readonly orderCodeFormat: typeof ORDER_CODE_FORMAT;
  readonly recapCompletionStatus: typeof RECAP_COMPLETION_STATUS;
  readonly operatorFeeAttribution: typeof OPERATOR_FEE_ATTRIBUTION;
  readonly materialRatePolicy: typeof MATERIAL_RATE_POLICY;
  readonly channelFeeDefaultIdr: typeof CHANNEL_FEE_DEFAULT_IDR;
  readonly primaryMaterialCount: typeof PRIMARY_MATERIAL_COUNT;
}

const textEnv = (env: NodeJS.ProcessEnv, name: string, fallback: string): string => {
  const raw = env[name];
  if (raw === undefined || raw.trim() === "") return fallback;
  return raw.trim();
};

const integerEnv = (env: NodeJS.ProcessEnv, name: string, fallback: number): number => {
  const raw = env[name];
  if (raw === undefined || raw.trim() === "") return fallback;
  const text = raw.trim();
  if (!/^-?\d+$/.test(text)) throw new Error(`${name} must be an integer`);
  return Number(text);
};

const nonNegativeEnv = (env: NodeJS.ProcessEnv, name: string, fallback: number): number => {
  const value = integerEnv(env, name, fallback);
  if (value < 0) throw new Error(`${name} must be zero or greater`);
  return value;
};

const booleanEnv = (env: NodeJS.ProcessEnv, name: string, fallback: boolean): boolean => {
  const raw = env[name];
  if (raw === undefined || raw.trim() === "") return fallback;
  const text = raw.trim();
  if (text === "true") return true;
  if (text === "false") return false;
  throw new Error(`${name} must be true or false`);
};

export const loadConfig = (env: NodeJS.ProcessEnv): ServerConfig => {
  const storeCashPercent = integerEnv(env, "STORE_CASH_PERCENT", 25);
  if (storeCashPercent < 0 || storeCashPercent > 100) {
    throw new Error("STORE_CASH_PERCENT must be between 0 and 100");
  }
  return {
    appTimezone: textEnv(env, "APP_TIMEZONE", "Asia/Jakarta"),
    defaultFilamentRateIdr: nonNegativeEnv(env, "DEFAULT_FILAMENT_RATE_IDR", 128),
    defaultOperatorFeeIdr: nonNegativeEnv(env, "DEFAULT_OPERATOR_FEE_IDR", 10_000),
    monthlyOverheadIdr: nonNegativeEnv(env, "MONTHLY_OVERHEAD_IDR", 150_000),
    storeCashPercent,
    showAgreedPrice: booleanEnv(env, "SHOW_AGREED_PRICE", true),
    publicSiteUrl: textEnv(env, "PUBLIC_SITE_URL", "https://3dbore.web.id"),
    publicWhatsappNumber: textEnv(env, "PUBLIC_WHATSAPP_NUMBER", ""),
    databaseUrl: textEnv(env, "DATABASE_URL", ""),
    databaseUrlUnpooled: textEnv(env, "DATABASE_URL_UNPOOLED", ""),
    blobReadWriteToken: textEnv(env, "BLOB_READ_WRITE_TOKEN", ""),
    storeCashBasis: STORE_CASH_BASIS,
    overheadAllocation: OVERHEAD_ALLOCATION,
    orderCodeFormat: ORDER_CODE_FORMAT,
    recapCompletionStatus: RECAP_COMPLETION_STATUS,
    operatorFeeAttribution: OPERATOR_FEE_ATTRIBUTION,
    materialRatePolicy: MATERIAL_RATE_POLICY,
    channelFeeDefaultIdr: CHANNEL_FEE_DEFAULT_IDR,
    primaryMaterialCount: PRIMARY_MATERIAL_COUNT,
  };
};
