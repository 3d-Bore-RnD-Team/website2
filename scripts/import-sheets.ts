import { readFileSync } from "node:fs";
import { loadConfig } from "../src/server/config.ts";
import { dryRunSheets, formatDryRun, importMode } from "../src/server/sheet-import.ts";

const mode = importMode(process.argv.slice(2));
if (mode.kind === "apply") {
  console.error("refusing --apply; dry-run only, and this script never writes to the sheet or the database");
  process.exit(1);
}
if (mode.kind === "missing") {
  console.error("usage: pnpm tsx scripts/import-sheets.ts --dry-run --orders <file> --expenses <file>");
  process.exit(1);
}
const report = dryRunSheets(
  readFileSync(mode.ordersPath, "utf8"),
  readFileSync(mode.expensesPath, "utf8"),
  loadConfig(process.env),
);
console.log(formatDryRun(report));
if (report.fatal) process.exit(1);
