export const ORDER_STATUSES = [
  "MENUNGGU_KONFIRMASI",
  "ANTRIAN",
  "PROSES_CETAK",
  "FINISHING",
  "SIAP_DIAMBIL",
  "SELESAI",
  "DIBATALKAN",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

const STATUS_LABELS: Record<OrderStatus, string> = {
  MENUNGGU_KONFIRMASI: "Menunggu Konfirmasi",
  ANTRIAN: "Masuk Antrian",
  PROSES_CETAK: "Proses Cetak",
  FINISHING: "Finishing & QC",
  SIAP_DIAMBIL: "Siap Diambil / Dikirim",
  SELESAI: "Selesai",
  DIBATALKAN: "Dibatalkan",
};

export interface StatusTransition {
  readonly from: OrderStatus | null;
  readonly to: OrderStatus;
  readonly unpublishPortfolio: boolean;
}

export const isOrderStatus = (value: string): value is OrderStatus =>
  ORDER_STATUSES.some((status) => status === value);

export const statusCounts = (
  rows: readonly { readonly status: string; readonly total: number }[],
): Record<OrderStatus, number> => {
  const counts: Record<OrderStatus, number> = {
    MENUNGGU_KONFIRMASI: 0,
    ANTRIAN: 0,
    PROSES_CETAK: 0,
    FINISHING: 0,
    SIAP_DIAMBIL: 0,
    SELESAI: 0,
    DIBATALKAN: 0,
  };
  for (const row of rows) {
    if (isOrderStatus(row.status)) counts[row.status] = row.total;
  }
  return counts;
};

export const statusLabel = (status: OrderStatus): string => STATUS_LABELS[status];

export const customerTrackingStep = (status: OrderStatus): number | null => {
  switch (status) {
    case "MENUNGGU_KONFIRMASI":
      return 1;
    case "ANTRIAN":
      return 2;
    case "PROSES_CETAK":
      return 3;
    case "FINISHING":
      return 4;
    case "SIAP_DIAMBIL":
      return 5;
    case "SELESAI":
      return 6;
    case "DIBATALKAN":
      return null;
  }
};

export const isCompletedStatus = (status: OrderStatus): boolean => status === "SELESAI";

export const transitionOrder = (from: OrderStatus | null, to: OrderStatus): StatusTransition | null => {
  if (from === null) {
    if (to !== "MENUNGGU_KONFIRMASI") return null;
    return { from, to, unpublishPortfolio: false };
  }
  if (from === to) return null;
  return { from, to, unpublishPortfolio: from === "SELESAI" };
};
