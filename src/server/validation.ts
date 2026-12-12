import { z } from "zod";
import {
  EXPENSE_CATEGORIES,
  PAID_BY,
  PAYMENT_STATUSES,
  SERVICE_TYPES,
  SOURCE_CHANNELS,
} from "./constants.ts";
import { normalizePhone, type NormalizedPhone } from "./phone.ts";
import { ORDER_STATUSES } from "./status.ts";

export const gramsSchema = z.number().min(0);
export const rupiahSchema = z.number().int().min(0);
export const quantitySchema = z.number().int().min(1);
export const orderStatusSchema = z.enum(ORDER_STATUSES);
export const serviceTypeSchema = z.enum(SERVICE_TYPES);
export const sourceChannelSchema = z.enum(SOURCE_CHANNELS);
export const paymentStatusSchema = z.enum(PAYMENT_STATUSES);
export const expenseCategorySchema = z.enum(EXPENSE_CATEGORIES);
export const paidBySchema = z.enum(PAID_BY);
export const orderCodeSchema = z.string().regex(/^ORD-\d{4}-\d{3,}$/);
const phoneLast4Schema = z.string().regex(/^\d{4}$/);

export const trackRequestSchema = z.object({
  orderCode: orderCodeSchema,
  phoneLast4: phoneLast4Schema,
});

export const loginRequestSchema = z.object({
  username: z.string().trim().min(1).max(32),
  password: z.string().min(1).max(200),
});

export const pricingInputSchema = z.object({
  estimatedGrams: gramsSchema,
  actualGrams: gramsSchema.nullable(),
  filamentRateIdr: rupiahSchema,
  operatorFeeIdr: rupiahSchema,
  extraCostIdr: rupiahSchema,
  channelFeeIdr: rupiahSchema,
  agreedPriceIdr: rupiahSchema,
});

export const parsePhone = (value: unknown): NormalizedPhone => {
  const text = z.string().parse(value);
  const normalized = normalizePhone(text);
  if (normalized === null) throw new Error("invalid_phone");
  return normalized;
};
