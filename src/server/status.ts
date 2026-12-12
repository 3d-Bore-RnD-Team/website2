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
