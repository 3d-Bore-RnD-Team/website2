import { FILAMENT_PURCHASE_CATEGORY, type ExpenseCategory } from "./constants.ts";
import type { ServerConfig } from "./config.ts";
import type { OrderStatus } from "./status.ts";

export interface PricingInput {
  readonly estimatedGrams: number;
  readonly actualGrams: number | null;
  readonly filamentRateIdr: number;
  readonly operatorFeeIdr: number;
  readonly extraCostIdr: number;
  readonly channelFeeIdr: number;
  readonly agreedPriceIdr: number;
}

export interface PricedOrder {
  readonly effectiveGrams: number;
  readonly filamentCostIdr: number;
  readonly directCostIdr: number;
  readonly orderMarginIdr: number;
}

export interface RecapOrderInput {
  readonly agreedPriceIdr: number;
  readonly orderMarginIdr: number;
  readonly operatorFeeIdr: number;
  readonly operatorAdminId: string | null;
  readonly status: OrderStatus;
}

export interface RecapExpenseInput {
  readonly amountIdr: number;
  readonly category: ExpenseCategory;
}

interface OperatorFeeTotal {
  readonly operatorAdminId: string;
  readonly totalIdr: number;
}

export interface MonthlyRecap {
  readonly completedOrderCount: number;
  readonly revenueIdr: number;
  readonly contributionIdr: number;
  readonly overheadIdr: number;
  readonly otherExpensesIdr: number;
  readonly filamentPurchaseIdr: number;
  readonly netProfitIdr: number;
  readonly storeCashIdr: number;
  readonly distributableIdr: number;
  readonly rezaShareIdr: number;
  readonly borisShareIdr: number;
  readonly operatorFees: readonly OperatorFeeTotal[];
  readonly unassignedOperatorFeeIdr: number;
}

const roundRatio = (numerator: number, denominator: number): number => {
  const quotient = Math.trunc(numerator / denominator);
  const remainder = numerator % denominator;
  if (remainder * 2 >= denominator) return quotient + 1;
  return quotient;
};

export const formatIdr = (amountIdr: number): string => {
  const absolute = Math.trunc(Math.abs(amountIdr)).toString();
  const grouped = absolute.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const body = amountIdr < 0 ? `-${grouped}` : grouped;
  return `Rp ${body}`;
};

export const defaultPricingInput = (
  config: ServerConfig,
  overrides: Partial<PricingInput> = {},
): PricingInput => ({
  estimatedGrams: overrides.estimatedGrams ?? 0,
  actualGrams: overrides.actualGrams === undefined ? null : overrides.actualGrams,
  filamentRateIdr: overrides.filamentRateIdr ?? config.defaultFilamentRateIdr,
  operatorFeeIdr: overrides.operatorFeeIdr ?? config.defaultOperatorFeeIdr,
  extraCostIdr: overrides.extraCostIdr ?? 0,
  channelFeeIdr: overrides.channelFeeIdr ?? config.channelFeeDefaultIdr,
  agreedPriceIdr: overrides.agreedPriceIdr ?? 0,
});

export const priceOrder = (input: PricingInput): PricedOrder => {
  const effectiveGrams = input.actualGrams ?? input.estimatedGrams;
  const hundredths = Math.round(effectiveGrams * 100);
  const filamentCostIdr = roundRatio(hundredths * input.filamentRateIdr, 100);
  const directCostIdr = filamentCostIdr + input.operatorFeeIdr + input.extraCostIdr;
  const orderMarginIdr = input.agreedPriceIdr - directCostIdr - input.channelFeeIdr;
  return { effectiveGrams, filamentCostIdr, directCostIdr, orderMarginIdr };
};

export const monthlyRecap = (
  orders: readonly RecapOrderInput[],
  expenses: readonly RecapExpenseInput[],
  config: ServerConfig,
): MonthlyRecap => {
  const completed = orders.filter((order) => order.status === config.recapCompletionStatus);
  const revenueIdr = completed.reduce((sum, order) => sum + order.agreedPriceIdr, 0);
  const contributionIdr = completed.reduce((sum, order) => sum + order.orderMarginIdr, 0);
  let otherExpensesIdr = 0;
  let filamentPurchaseIdr = 0;
  for (const expense of expenses) {
    if (expense.category === FILAMENT_PURCHASE_CATEGORY) filamentPurchaseIdr += expense.amountIdr;
    else otherExpensesIdr += expense.amountIdr;
  }
  const overheadIdr = config.monthlyOverheadIdr;
  const netProfitIdr = contributionIdr - overheadIdr - otherExpensesIdr;
  const positiveProfitIdr = Math.max(0, netProfitIdr);
  const storeCashIdr = roundRatio(positiveProfitIdr * config.storeCashPercent, 100);
  const distributableIdr = positiveProfitIdr - storeCashIdr;
  const rezaShareIdr = Math.floor(distributableIdr / 2);
  const borisShareIdr = distributableIdr - rezaShareIdr;
  const totals = new Map<string, number>();
  let unassignedOperatorFeeIdr = 0;
  for (const order of completed) {
    if (order.operatorAdminId === null) unassignedOperatorFeeIdr += order.operatorFeeIdr;
    else totals.set(order.operatorAdminId, (totals.get(order.operatorAdminId) ?? 0) + order.operatorFeeIdr);
  }
  const operatorFees = [...totals.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([operatorAdminId, totalIdr]) => ({ operatorAdminId, totalIdr }));
  return {
    completedOrderCount: completed.length,
    revenueIdr,
    contributionIdr,
    overheadIdr,
    otherExpensesIdr,
    filamentPurchaseIdr,
    netProfitIdr,
    storeCashIdr,
    distributableIdr,
    rezaShareIdr,
    borisShareIdr,
    operatorFees,
    unassignedOperatorFeeIdr,
  };
};
