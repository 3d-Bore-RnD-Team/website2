import { loadConfig } from "../src/server/config.ts";
import { systemClock, systemIdSource } from "../src/server/clock.ts";
import { createDb } from "../src/server/db/client.ts";
import { admins, materials } from "../src/server/db/schema.ts";
import {
  MATERIAL_CODES,
  MATERIAL_NAMES,
  MATERIAL_SORT,
  materialRateIdr,
  materialSpecsConfirmed,
} from "../src/server/materials.ts";
import { hashPassword } from "../src/server/password.ts";

const config = loadConfig(process.env);
const rezaPassword = process.env["ADMIN_REZA_PASSWORD"] ?? "";
const borisPassword = process.env["ADMIN_BORIS_PASSWORD"] ?? "";
if (config.databaseUrl === "" || rezaPassword === "" || borisPassword === "") {
  throw new Error("DATABASE_URL, ADMIN_REZA_PASSWORD and ADMIN_BORIS_PASSWORD are required");
}

const db = createDb(config.databaseUrl);
const now = systemClock.now().toISOString();
const rezaHash = await hashPassword(rezaPassword, systemIdSource);
const borisHash = await hashPassword(borisPassword, systemIdSource);

for (const admin of [
  { username: "reza", displayName: "Reza", passwordHash: rezaHash },
  { username: "boris", displayName: "Boris", passwordHash: borisHash },
]) {
  await db
    .insert(admins)
    .values({ ...admin, updatedAt: now })
    .onConflictDoUpdate({
      target: admins.username,
      set: { displayName: admin.displayName, passwordHash: admin.passwordHash, updatedAt: now },
    });
}

for (const code of MATERIAL_CODES) {
  await db
    .insert(materials)
    .values({
      code,
      name: MATERIAL_NAMES[code],
      ratePerGramIdr: materialRateIdr(code, config),
      specsConfirmed: materialSpecsConfirmed(code),
      sortOrder: MATERIAL_SORT[code],
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: materials.code,
      set: {
        name: MATERIAL_NAMES[code],
        ratePerGramIdr: materialRateIdr(code, config),
        specsConfirmed: materialSpecsConfirmed(code),
        sortOrder: MATERIAL_SORT[code],
        updatedAt: now,
      },
    });
}

console.log("seeded admins and materials");
