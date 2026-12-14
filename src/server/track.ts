import { formatIdr } from "./pricing.ts";
import { statusLabel, type OrderStatus } from "./status.ts";

interface TrackingHistoryInput {
  readonly status: OrderStatus;
  readonly publicNote: string | null;
  readonly changedAt: string;
}

export interface TrackingOrderInput {
  readonly orderCode: string;
  readonly orderName: string;
  readonly status: OrderStatus;
  readonly deadlineAt: string | null;
  readonly materialName: string | null;
  readonly quantity: number;
  readonly agreedPriceIdr: number;
  readonly history: readonly TrackingHistoryInput[];
}

interface TrackingHistoryItem {
  readonly status: OrderStatus;
  readonly statusLabel: string;
  readonly publicNote: string | null;
  readonly changedAt: string;
}

export interface TrackingResponse {
  readonly orderCode: string;
  readonly orderName: string;
  readonly status: OrderStatus;
  readonly statusLabel: string;
  readonly deadlineAt: string | null;
  readonly materialName: string | null;
  readonly quantity: number;
  readonly agreedPriceIdr?: number;
  readonly agreedPriceLabel?: string;
  readonly history: readonly TrackingHistoryItem[];
}

export const projectTracking = (order: TrackingOrderInput, showPrice: boolean): TrackingResponse => {
  const history = order.history.map((entry) => ({
    status: entry.status,
    statusLabel: statusLabel(entry.status),
    publicNote: entry.publicNote,
    changedAt: entry.changedAt,
  }));
  const base = {
    orderCode: order.orderCode,
    orderName: order.orderName,
    status: order.status,
    statusLabel: statusLabel(order.status),
    deadlineAt: order.deadlineAt,
    materialName: order.materialName,
    quantity: order.quantity,
    history,
  };
  if (!showPrice) return base;
  return {
    ...base,
    agreedPriceIdr: order.agreedPriceIdr,
    agreedPriceLabel: formatIdr(order.agreedPriceIdr),
  };
};

export const revealTracking = (
  row: (TrackingOrderInput & { readonly phoneLast4: string }) | null,
  phoneLast4: string,
  showPrice: boolean,
): TrackingResponse | null => {
  if (row?.phoneLast4 !== phoneLast4) return null;
  return projectTracking(row, showPrice);
};
