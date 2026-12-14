import { expect, it } from "vitest";
import { projectTracking, revealTracking } from "./track.ts";

const order = {
  orderCode: "ORD-2612-003",
  orderName: "Casing Sensor",
  status: "PROSES_CETAK" as const,
  deadlineAt: "2026-12-20",
  materialName: "PLA",
  quantity: 2,
  agreedPriceIdr: 50_000,
  history: [
    { status: "MENUNGGU_KONFIRMASI" as const, publicNote: null, changedAt: "2026-12-12T00:00:00.000Z" },
    { status: "PROSES_CETAK" as const, publicNote: "Sedang dicetak", changedAt: "2026-12-12T02:00:00.000Z" },
  ],
};

it("shows the agreed price when the flag is on and hides it when the flag is off", () => {
  const shown = projectTracking(order, true);
  expect(shown.agreedPriceIdr).toBe(50_000);
  expect(shown.agreedPriceLabel).toBe("Rp 50.000");
  expect(shown.statusLabel).toBe("Proses Cetak");
  expect(shown.history[1]?.statusLabel).toBe("Proses Cetak");
  expect(shown.history[1]?.publicNote).toBe("Sedang dicetak");
  const hidden = projectTracking(order, false);
  expect(hidden).not.toHaveProperty("agreedPriceIdr");
  expect(hidden).not.toHaveProperty("agreedPriceLabel");
  expect(JSON.stringify(hidden)).not.toContain("50000");
  expect(JSON.stringify(hidden)).not.toContain("Rp");
  expect(JSON.stringify(shown)).not.toContain("phone");
  expect(revealTracking(null, "7890", true)).toBeNull();
  expect(revealTracking({ ...order, phoneLast4: "1111" }, "7890", true)).toBeNull();
  expect(revealTracking({ ...order, phoneLast4: "7890" }, "7890", false)?.orderCode).toBe("ORD-2612-003");
});
