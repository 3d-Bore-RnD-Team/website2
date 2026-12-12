import { expect, it } from "vitest";
import {
  ORDER_STATUSES,
  customerTrackingStep,
  isCompletedStatus,
  isOrderStatus,
  statusCounts,
  statusLabel,
  transitionOrder,
} from "./status.ts";

it("labels every status in Indonesian and marks only SELESAI completed", () => {
  expect(statusLabel("MENUNGGU_KONFIRMASI")).toBe("Menunggu Konfirmasi");
  expect(statusLabel("ANTRIAN")).toBe("Masuk Antrian");
  expect(statusLabel("PROSES_CETAK")).toBe("Proses Cetak");
  expect(statusLabel("FINISHING")).toBe("Finishing & QC");
  expect(statusLabel("SIAP_DIAMBIL")).toBe("Siap Diambil / Dikirim");
  expect(statusLabel("SELESAI")).toBe("Selesai");
  expect(statusLabel("DIBATALKAN")).toBe("Dibatalkan");
  expect(isOrderStatus("SELESAI")).toBe(true);
  expect(isOrderStatus("NOPE")).toBe(false);
  expect(
    statusCounts([
      { status: "ANTRIAN", total: 2 },
      { status: "NOPE", total: 9 },
    ]).ANTRIAN,
  ).toBe(2);
  const steps = [1, 2, 3, 4, 5, 6, null];
  ORDER_STATUSES.forEach((status, index) => {
    expect(customerTrackingStep(status)).toBe(steps[index]);
    expect(isCompletedStatus(status)).toBe(status === "SELESAI");
  });
});

it("allows forward and backward moves and unpublishes when leaving SELESAI", () => {
  expect(transitionOrder(null, "MENUNGGU_KONFIRMASI")).toEqual({
    from: null,
    to: "MENUNGGU_KONFIRMASI",
    unpublishPortfolio: false,
  });
  expect(transitionOrder(null, "ANTRIAN")).toBeNull();
  expect(transitionOrder(null, "SELESAI")).toBeNull();
  expect(transitionOrder("ANTRIAN", "ANTRIAN")).toBeNull();
  expect(transitionOrder("SELESAI", "SELESAI")).toBeNull();
  expect(transitionOrder("ANTRIAN", "PROSES_CETAK")).toEqual({
    from: "ANTRIAN",
    to: "PROSES_CETAK",
    unpublishPortfolio: false,
  });
  expect(transitionOrder("PROSES_CETAK", "MENUNGGU_KONFIRMASI")).toEqual({
    from: "PROSES_CETAK",
    to: "MENUNGGU_KONFIRMASI",
    unpublishPortfolio: false,
  });
  expect(transitionOrder("SELESAI", "FINISHING")).toEqual({
    from: "SELESAI",
    to: "FINISHING",
    unpublishPortfolio: true,
  });
  expect(transitionOrder("SELESAI", "DIBATALKAN")).toEqual({
    from: "SELESAI",
    to: "DIBATALKAN",
    unpublishPortfolio: true,
  });
  expect(transitionOrder("DIBATALKAN", "ANTRIAN")).toEqual({
    from: "DIBATALKAN",
    to: "ANTRIAN",
    unpublishPortfolio: false,
  });
});
