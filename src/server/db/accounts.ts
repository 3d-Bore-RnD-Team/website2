import { and, eq, gt } from "drizzle-orm";
import type { AdminRecord, LoginStore, SessionInsert, SessionRecord } from "../login.ts";
import { createDb } from "./client.ts";
import { adminSessions, admins, rateLimits } from "./schema.ts";

export type AppDatabase = ReturnType<typeof createDb>;

export const accountStore = (db: AppDatabase): LoginStore => ({
  recentAttempts: async (bucket, since) => {
    const rows = await db
      .select({ attemptedAt: rateLimits.attemptedAt })
      .from(rateLimits)
      .where(and(eq(rateLimits.bucket, bucket), gt(rateLimits.attemptedAt, since)));
    return rows.map((row) => row.attemptedAt);
  },
  recordAttempt: async (bucket, at) => {
    await db.insert(rateLimits).values({ bucket, attemptedAt: at });
  },
  findAdmin: async (username) => {
    const rows = await db.select().from(admins).where(eq(admins.username, username)).limit(1);
    const row = rows[0];
    if (row === undefined) return null;
    return {
      id: row.id,
      username: row.username,
      displayName: row.displayName,
      passwordHash: row.passwordHash,
      isActive: row.isActive,
    } satisfies AdminRecord;
  },
  insertSession: async (input: SessionInsert) => {
    await db.insert(adminSessions).values({
      adminId: input.adminId,
      tokenHash: input.tokenHash,
      expiresAt: input.expiresAt,
      ipAddress: input.ipAddress,
      userAgent: input.userAgent,
    });
  },
  deleteSession: async (tokenHash) => {
    await db.delete(adminSessions).where(eq(adminSessions.tokenHash, tokenHash));
  },
  findSession: async (tokenHash) => {
    const rows = await db
      .select({
        adminId: admins.id,
        username: admins.username,
        displayName: admins.displayName,
        expiresAt: adminSessions.expiresAt,
        isActive: admins.isActive,
      })
      .from(adminSessions)
      .innerJoin(admins, eq(adminSessions.adminId, admins.id))
      .where(eq(adminSessions.tokenHash, tokenHash))
      .limit(1);
    const row = rows[0];
    if (row === undefined) return null;
    return row satisfies SessionRecord;
  },
});
