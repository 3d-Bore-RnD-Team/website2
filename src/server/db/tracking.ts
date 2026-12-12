import { eq } from "drizzle-orm";
import type { TrackingOrderInput } from "../track.ts";
import { orderStatusSchema } from "../validation.ts";
import type { AppDatabase } from "./accounts.ts";
import { customers, materials, orderStatusHistory, orders } from "./schema.ts";

export const loadTrackingOrder = async (
  db: AppDatabase,
  orderCode: string,
): Promise<(TrackingOrderInput & { readonly phoneLast4: string }) | null> => {
  const rows = await db
    .select({
      id: orders.id,
      orderCode: orders.orderCode,
      orderName: orders.orderName,
      status: orders.status,
      deadlineAt: orders.deadlineAt,
      quantity: orders.quantity,
      agreedPriceIdr: orders.agreedPriceIdr,
      phoneLast4: customers.phoneLast4,
      materialName: materials.name,
    })
    .from(orders)
    .innerJoin(customers, eq(orders.customerId, customers.id))
    .leftJoin(materials, eq(orders.materialId, materials.id))
    .where(eq(orders.orderCode, orderCode))
    .limit(1);
  const row = rows[0];
  if (row === undefined) return null;
  const status = orderStatusSchema.safeParse(row.status);
  if (!status.success) return null;
  const historyRows = await db
    .select({
      status: orderStatusHistory.toStatus,
      publicNote: orderStatusHistory.publicNote,
      changedAt: orderStatusHistory.changedAt,
    })
    .from(orderStatusHistory)
    .where(eq(orderStatusHistory.orderId, row.id));
  const history: TrackingOrderInput["history"][number][] = [];
  for (const entry of historyRows) {
    const parsed = orderStatusSchema.safeParse(entry.status);
    if (!parsed.success) return null;
    history.push({ status: parsed.data, publicNote: entry.publicNote, changedAt: entry.changedAt });
  }
  return {
    orderCode: row.orderCode,
    orderName: row.orderName,
    status: status.data,
    deadlineAt: row.deadlineAt,
    materialName: row.materialName,
    quantity: row.quantity,
    agreedPriceIdr: row.agreedPriceIdr,
    phoneLast4: row.phoneLast4,
    history,
  };
};
