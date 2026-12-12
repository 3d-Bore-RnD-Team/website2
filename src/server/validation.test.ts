import { expect, it } from "vitest";
import {
  expenseCategorySchema,
  gramsSchema,
  orderCodeSchema,
  orderStatusSchema,
  paidBySchema,
  parsePhone,
  paymentStatusSchema,
  pricingInputSchema,
  quantitySchema,
  rupiahSchema,
  serviceTypeSchema,
  sourceChannelSchema,
} from "./validation.ts";

it("accepts pricing input inside the numeric guards", () => {
  expect(
    pricingInputSchema.parse({
      estimatedGrams: 1.5,
      actualGrams: null,
      filamentRateIdr: 128,
      operatorFeeIdr: 10_000,
      extraCostIdr: 0,
      channelFeeIdr: 0,
      agreedPriceIdr: 0,
    }),
  ).toEqual({
    estimatedGrams: 1.5,
    actualGrams: null,
    filamentRateIdr: 128,
    operatorFeeIdr: 10_000,
    extraCostIdr: 0,
    channelFeeIdr: 0,
    agreedPriceIdr: 0,
  });
  expect(quantitySchema.parse(1)).toBe(1);
  expect(gramsSchema.parse(0)).toBe(0);
  expect(rupiahSchema.parse(0)).toBe(0);
  expect(orderCodeSchema.parse("ORD-2612-003")).toBe("ORD-2612-003");
  expect(orderCodeSchema.parse("ORD-2612-1000")).toBe("ORD-2612-1000");
  expect(orderStatusSchema.parse("SELESAI")).toBe("SELESAI");
  expect(serviceTypeSchema.parse("FDM")).toBe("FDM");
  expect(sourceChannelSchema.parse("WHATSAPP")).toBe("WHATSAPP");
  expect(paymentStatusSchema.parse("LUNAS")).toBe("LUNAS");
  expect(expenseCategorySchema.parse("FILAMENT_PURCHASE")).toBe("FILAMENT_PURCHASE");
  expect(paidBySchema.parse("STORE_CASH")).toBe("STORE_CASH");
  expect(parsePhone("081234567890")).toEqual({ phoneE164: "+6281234567890", phoneLast4: "7890" });
});

it("rejects invalid numbers, order codes and phones", () => {
  expect(() => quantitySchema.parse(0)).toThrow();
  expect(() => gramsSchema.parse(-0.1)).toThrow();
  expect(() => rupiahSchema.parse(1.5)).toThrow();
  expect(() => rupiahSchema.parse(-1)).toThrow();
  expect(() => orderCodeSchema.parse("ORD-261-003")).toThrow();
  expect(() => pricingInputSchema.parse({ estimatedGrams: -1 })).toThrow();
  expect(() => parsePhone("0812")).toThrow(/invalid_phone/);
  expect(() => parsePhone(6281234567890)).toThrow();
});
