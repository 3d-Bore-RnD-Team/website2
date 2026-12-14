import { expect, it } from "vitest";
import { loadConfig } from "./config.ts";
import {
  defaultPricingInput,
  formatIdr,
  monthlyRecap,
  priceOrder,
  type PricingInput,
  type RecapOrderInput,
} from "./pricing.ts";

const defaults = loadConfig({});

const input = (overrides: Partial<PricingInput>): PricingInput => defaultPricingInput(defaults, overrides);

it("formats whole rupiah with an Rp prefix and thousand dots", () => {
  expect(formatIdr(0)).toBe("Rp 0");
  expect(formatIdr(128)).toBe("Rp 128");
  expect(formatIdr(1_000)).toBe("Rp 1.000");
  expect(formatIdr(50_000)).toBe("Rp 50.000");
  expect(formatIdr(1_250_000)).toBe("Rp 1.250.000");
  expect(formatIdr(-10_000)).toBe("Rp -10.000");
});

it("prices an order from actual grams when present and the estimate otherwise", () => {
  const estimated = priceOrder(
    input({
      estimatedGrams: 20,
      actualGrams: null,
      filamentRateIdr: 128,
      operatorFeeIdr: 10_000,
      agreedPriceIdr: 50_000,
    }),
  );
  expect(estimated).toEqual({
    effectiveGrams: 20,
    filamentCostIdr: 2560,
    directCostIdr: 12_560,
    orderMarginIdr: 37_440,
  });
  const actual = priceOrder(
    input({ estimatedGrams: 20, actualGrams: 10, filamentRateIdr: 128, agreedPriceIdr: 50_000 }),
  );
  expect(actual.effectiveGrams).toBe(10);
  expect(actual.filamentCostIdr).toBe(1280);
  const zeroActual = priceOrder(input({ estimatedGrams: 20, actualGrams: 0, filamentRateIdr: 128 }));
  expect(zeroActual.effectiveGrams).toBe(0);
  expect(zeroActual.filamentCostIdr).toBe(0);
});

it("rounds filament cost half away from zero and keeps overhead off the order", () => {
  expect(
    priceOrder(input({ estimatedGrams: 0.5, filamentRateIdr: 1, operatorFeeIdr: 0 })).filamentCostIdr,
  ).toBe(1);
  expect(
    priceOrder(input({ estimatedGrams: 0.49, filamentRateIdr: 1, operatorFeeIdr: 0 })).filamentCostIdr,
  ).toBe(0);
  const priced = priceOrder(
    input({
      estimatedGrams: 0,
      filamentRateIdr: 128,
      operatorFeeIdr: 10_000,
      extraCostIdr: 500,
      channelFeeIdr: 250,
      agreedPriceIdr: 20_000,
    }),
  );
  expect(priced.directCostIdr).toBe(10_500);
  expect(priced.orderMarginIdr).toBe(9_250);
  expect(priced.orderMarginIdr).not.toBe(9_250 - defaults.monthlyOverheadIdr);
});

it("uses config rates when an order does not override them", () => {
  const priced = priceOrder(defaultPricingInput(defaults));
  expect(priced.filamentCostIdr).toBe(0);
  expect(priced.directCostIdr).toBe(10_000);
  expect(priced.orderMarginIdr).toBe(-10_000);
  const custom = defaultPricingInput(loadConfig({ DEFAULT_FILAMENT_RATE_IDR: "200" }), { estimatedGrams: 2 });
  expect(priceOrder(custom).filamentCostIdr).toBe(400);
  expect(defaultPricingInput(defaults, { actualGrams: null }).actualGrams).toBeNull();
});

const selesai = (overrides: Partial<RecapOrderInput>): RecapOrderInput => ({
  agreedPriceIdr: 0,
  orderMarginIdr: 0,
  operatorFeeIdr: 10_000,
  operatorAdminId: null,
  status: "SELESAI",
  ...overrides,
});

it("returns store cash of zero for an empty month and a negative month", () => {
  const empty = monthlyRecap([], [], defaults);
  expect(empty).toMatchObject({
    completedOrderCount: 0,
    revenueIdr: 0,
    contributionIdr: 0,
    overheadIdr: 150_000,
    otherExpensesIdr: 0,
    filamentPurchaseIdr: 0,
    netProfitIdr: -150_000,
    storeCashIdr: 0,
    distributableIdr: 0,
    rezaShareIdr: 0,
    borisShareIdr: 0,
    operatorFees: [],
    unassignedOperatorFeeIdr: 0,
  });
  const negative = monthlyRecap([selesai({ orderMarginIdr: -1_000, agreedPriceIdr: 1_000 })], [], defaults);
  expect(negative.netProfitIdr).toBe(-151_000);
  expect(negative.storeCashIdr).toBe(0);
  expect(negative.distributableIdr).toBe(0);
  expect(negative.rezaShareIdr).toBe(0);
  expect(negative.borisShareIdr).toBe(0);
});

it("splits odd rupiah 50/50 with the extra rupiah to Boris", () => {
  const config = loadConfig({ MONTHLY_OVERHEAD_IDR: "0", STORE_CASH_PERCENT: "25" });
  const recap = monthlyRecap(
    [selesai({ agreedPriceIdr: 4, orderMarginIdr: 4, operatorFeeIdr: 0 })],
    [],
    config,
  );
  expect(recap.storeCashIdr).toBe(1);
  expect(recap.distributableIdr).toBe(3);
  expect(recap.rezaShareIdr).toBe(1);
  expect(recap.borisShareIdr).toBe(2);
});

it("recaps completed orders, excludes filament restocks, and totals operator fees per owner", () => {
  const orders = [
    selesai({
      agreedPriceIdr: 200_000,
      orderMarginIdr: 200_000,
      operatorFeeIdr: 10_000,
      operatorAdminId: "reza",
    }),
    selesai({
      agreedPriceIdr: 10_000,
      orderMarginIdr: 10_000,
      operatorFeeIdr: 10_000,
      operatorAdminId: "boris",
    }),
    selesai({
      agreedPriceIdr: 5_000,
      orderMarginIdr: 5_000,
      operatorFeeIdr: 10_000,
      operatorAdminId: "reza",
    }),
    selesai({ agreedPriceIdr: 1_000, orderMarginIdr: 1_000, operatorFeeIdr: 4_000, operatorAdminId: null }),
    {
      agreedPriceIdr: 99_999,
      orderMarginIdr: 99_999,
      operatorFeeIdr: 10_000,
      operatorAdminId: "reza",
      status: "ANTRIAN" as const,
    },
    {
      agreedPriceIdr: 50_000,
      orderMarginIdr: 50_000,
      operatorFeeIdr: 10_000,
      operatorAdminId: "boris",
      status: "DIBATALKAN" as const,
    },
  ];
  const config = loadConfig({ MONTHLY_OVERHEAD_IDR: "0" });
  const recap = monthlyRecap(
    orders,
    [
      { amountIdr: 50_000, category: "FILAMENT_PURCHASE" },
      { amountIdr: 10_000, category: "MARKETING" },
      { amountIdr: 2_000, category: "OTHER" },
    ],
    config,
  );
  expect(recap.completedOrderCount).toBe(4);
  expect(recap.revenueIdr).toBe(216_000);
  expect(recap.contributionIdr).toBe(216_000);
  expect(recap.filamentPurchaseIdr).toBe(50_000);
  expect(recap.otherExpensesIdr).toBe(12_000);
  expect(recap.netProfitIdr).toBe(204_000);
  expect(recap.storeCashIdr).toBe(51_000);
  expect(recap.distributableIdr).toBe(153_000);
  expect(recap.rezaShareIdr).toBe(76_500);
  expect(recap.borisShareIdr).toBe(76_500);
  expect(recap.operatorFees).toEqual([
    { operatorAdminId: "boris", totalIdr: 10_000 },
    { operatorAdminId: "reza", totalIdr: 20_000 },
  ]);
  expect(recap.unassignedOperatorFeeIdr).toBe(4_000);
});
