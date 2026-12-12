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

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const monthSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);
export const uuidSchema = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);

export const createOrderSchema = z.object({
  customer: z.object({
    fullName: z.string().trim().min(1).max(120),
    phone: z.string().min(1).max(32),
    instagramHandle: z.string().trim().max(64).nullable().optional(),
    shopeeUsername: z.string().trim().max(64).nullable().optional(),
    notes: z.string().max(4000).nullable().optional(),
  }),
  orderName: z.string().trim().min(1).max(160),
  serviceType: serviceTypeSchema.optional(),
  sourceChannel: sourceChannelSchema.optional(),
  materialCode: z.string().trim().max(32).nullable().optional(),
  materialColor: z.string().trim().max(48).nullable().optional(),
  quantity: quantitySchema.optional(),
  deadlineAt: dateSchema.nullable().optional(),
  agreedPriceIdr: rupiahSchema.optional(),
  paymentStatus: paymentStatusSchema.optional(),
  paidAmountIdr: rupiahSchema.optional(),
  estimatedGrams: gramsSchema.optional(),
  actualGrams: gramsSchema.nullable().optional(),
  filamentRateIdr: rupiahSchema.optional(),
  operatorFeeIdr: rupiahSchema.optional(),
  extraCostIdr: rupiahSchema.optional(),
  channelFeeIdr: rupiahSchema.optional(),
  internalNotes: z.string().max(4000).nullable().optional(),
});

export const patchOrderSchema = z.object({
  orderName: z.string().trim().min(1).max(160).optional(),
  materialColor: z.string().trim().max(48).nullable().optional(),
  quantity: quantitySchema.optional(),
  deadlineAt: dateSchema.nullable().optional(),
  agreedPriceIdr: rupiahSchema.optional(),
  paymentStatus: paymentStatusSchema.optional(),
  paidAmountIdr: rupiahSchema.optional(),
  operatorAdminId: uuidSchema.nullable().optional(),
  internalNotes: z.string().max(4000).nullable().optional(),
  status: orderStatusSchema.optional(),
  publicStatusNote: z.string().max(240).nullable().optional(),
  pricing: z
    .object({
      estimatedGrams: gramsSchema.optional(),
      actualGrams: gramsSchema.nullable().optional(),
      filamentRateIdr: rupiahSchema.optional(),
      operatorFeeIdr: rupiahSchema.optional(),
      extraCostIdr: rupiahSchema.optional(),
      channelFeeIdr: rupiahSchema.optional(),
    })
    .optional(),
});

export const portfolioSchema = z.object({
  consent: z.object({
    consentGranted: z.boolean(),
    consentChannel: z.string().trim().max(32).nullable().optional(),
    allowPhotos: z.boolean(),
    allowBasicSpecs: z.boolean(),
    allowProjectStory: z.boolean(),
    allowCustomerAttribution: z.boolean(),
    publicAttributionLabel: z.string().trim().max(80).nullable().optional(),
  }),
  portfolio: z.object({
    publicTitle: z.string().trim().min(1).max(140),
    category: z.string().trim().min(1).max(48).optional(),
    publicSummary: z.string().max(4000).nullable().optional(),
    publicSpecs: z.record(z.string(), z.unknown()).nullable().optional(),
    isFeatured: z.boolean().optional(),
    isPublished: z.boolean(),
  }),
});

export const expenseSchema = z.object({
  expenseDate: dateSchema,
  category: expenseCategorySchema,
  description: z.string().trim().min(1).max(200),
  amountIdr: z.number().int().positive(),
  paidBy: paidBySchema,
});

export const monthQuerySchema = monthSchema;

export const parsePhone = (value: unknown): NormalizedPhone => {
  const text = z.string().parse(value);
  const normalized = normalizePhone(text);
  if (normalized === null) throw new Error("invalid_phone");
  return normalized;
};
