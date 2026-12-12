import { getTableName } from "drizzle-orm";
import { getTableConfig } from "drizzle-orm/pg-core";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";
import {
  adminSessions,
  admins,
  customers,
  expenses,
  materials,
  orderConsents,
  orderPricingInputs,
  orderStatusHistory,
  orders,
  portfolioItems,
  portfolioMedia,
  rateLimits,
} from "./schema.ts";

const tables = [
  ["admins", admins],
  ["admin_sessions", adminSessions],
  ["customers", customers],
  ["materials", materials],
  ["orders", orders],
  ["order_pricing_inputs", orderPricingInputs],
  ["order_status_history", orderStatusHistory],
  ["order_consents", orderConsents],
  ["portfolio_items", portfolioItems],
  ["portfolio_media", portfolioMedia],
  ["expenses", expenses],
  ["rate_limits", rateLimits],
] as const;

it("names every table from the technical specification", () => {
  for (const [name, table] of tables) {
    expect(getTableName(table)).toBe(name);
    const config = getTableConfig(table);
    expect(config.columns.length).toBeGreaterThan(0);
    for (const foreignKey of config.foreignKeys) {
      expect(foreignKey.reference().foreignColumns.length).toBeGreaterThan(0);
    }
  }
});

it("stores money as integers and timestamps with time zones", () => {
  const directory = join(dirname(fileURLToPath(import.meta.url)), "migrations");
  const sql = readdirSync(directory)
    .filter((name) => name.endsWith(".sql"))
    .map((name) => readFileSync(join(directory, name), "utf8"))
    .join("\n");
  expect(sql.length).toBeGreaterThan(0);
  for (const [name] of tables) expect(sql).toContain(`CREATE TABLE "${name}"`);
  expect(sql).toContain('"agreed_price_idr" integer');
  expect(sql).toContain("timestamp with time zone");
  expect(sql).toMatch(/amount_idr[^,\n]*> 0/);
});
