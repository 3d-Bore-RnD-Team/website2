import { expect, it } from "vitest";
import { createDb } from "./client.ts";
import { loadTrackingOrder } from "./tracking.ts";
import { admins, customers, orderStatusHistory, orders } from "./schema.ts";
import { openTestDb } from "./test-db.ts";

it("loads a tracking order and hides invalid status rows", async () => {
  const { db, close } = await openTestDb();
  try {
    const app = db as unknown as ReturnType<typeof createDb>;
    const [admin] = await db
      .insert(admins)
      .values({ username: "reza", displayName: "Reza", passwordHash: "x" })
      .returning({ id: admins.id });
    const [customer] = await db
      .insert(customers)
      .values({ fullName: "Budi Santoso", phoneE164: "+6281234567890", phoneLast4: "7890" })
      .returning({ id: customers.id });
    if (admin === undefined || customer === undefined) throw new Error("seed failed");
    const [order] = await db
      .insert(orders)
      .values({
        orderCode: "ORD-2612-003",
        customerId: customer.id,
        orderName: "Casing Sensor",
        createdByAdminId: admin.id,
        updatedByAdminId: admin.id,
        status: "PROSES_CETAK",
      })
      .returning({ id: orders.id });
    if (order === undefined) throw new Error("order missing");
    await db.insert(orderStatusHistory).values({
      orderId: order.id,
      toStatus: "PROSES_CETAK",
      changedByAdminId: admin.id,
      publicNote: "Sedang dicetak",
    });
    const loaded = await loadTrackingOrder(app, "ORD-2612-003");
    expect(loaded?.orderName).toBe("Casing Sensor");
    expect(loaded?.phoneLast4).toBe("7890");
    expect(loaded?.materialName).toBeNull();
    expect(loaded?.history).toHaveLength(1);
    expect(JSON.stringify(loaded)).not.toContain("Budi Santoso");
    expect(await loadTrackingOrder(app, "ORD-2612-999")).toBeNull();

    await db.insert(orders).values({
      orderCode: "ORD-2612-004",
      customerId: customer.id,
      orderName: "Rusak",
      createdByAdminId: admin.id,
      updatedByAdminId: admin.id,
      status: "BUKAN_STATUS",
    });
    expect(await loadTrackingOrder(app, "ORD-2612-004")).toBeNull();

    const [badHistory] = await db
      .insert(orders)
      .values({
        orderCode: "ORD-2612-005",
        customerId: customer.id,
        orderName: "Riwayat",
        createdByAdminId: admin.id,
        updatedByAdminId: admin.id,
        status: "ANTRIAN",
      })
      .returning({ id: orders.id });
    if (badHistory === undefined) throw new Error("history order missing");
    await db.insert(orderStatusHistory).values({
      orderId: badHistory.id,
      toStatus: "BUKAN",
      changedByAdminId: admin.id,
    });
    expect(await loadTrackingOrder(app, "ORD-2612-005")).toBeNull();
  } finally {
    await close();
  }
});
