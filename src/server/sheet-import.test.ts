import { expect, it } from "vitest";
import { loadConfig } from "./config.ts";
import {
  csvRecords,
  dryRunSheets,
  formatDryRun,
  importMode,
  parseCsv,
  parseSheetGrams,
  parseSheetIdr,
  sheetCategory,
  sheetCell,
  sheetMonth,
  sheetStatus,
} from "./sheet-import.ts";

const config = loadConfig({});

const ordersHeader =
  "order_code,customer_name,phone,status,order_name,agreed_price_idr,estimated_grams,actual_grams,filament_rate_idr,completed_at";

const expenseHeader = "expense_date,category,description,amount_idr";

it("parses quoted csv, blank lines, and short rows", () => {
  expect(parseCsv("")).toEqual([]);
  expect(parseCsv("\n")).toEqual([]);
  expect(parseCsv("a,b")).toEqual([["a", "b"]]);
  expect(parseCsv("a,b\r\nc,d\r")).toEqual([
    ["a", "b"],
    ["c", "d"],
  ]);
  expect(parseCsv('\uFEFFname,note\n"Santoso, Budi","say ""hi"""\n\n')).toEqual([
    ["name", "note"],
    ["Santoso, Budi", 'say "hi"'],
  ]);
  expect(csvRecords("only\n").rows).toEqual([]);
  expect(csvRecords("a,b\n1").rows).toEqual([{ a: "1", b: "" }]);
  expect(sheetCell({ a: " x " }, "a")).toBe("x");
  expect(sheetCell({}, "a")).toBe("");
});

it("maps sheet statuses, categories, money, grams, and months", () => {
  expect(sheetStatus("SELESAI")).toBe("SELESAI");
  expect(sheetStatus("Selesai")).toBe("SELESAI");
  expect(sheetStatus("proses cetak")).toBe("PROSES_CETAK");
  expect(sheetStatus("Tidak Ada")).toBeNull();
  expect(sheetCategory(" PACKAGING ")).toBe("PACKAGING");
  expect(sheetCategory("NOPE")).toBeNull();
  expect(parseSheetIdr("Rp 80.000")).toBe(80_000);
  expect(parseSheetIdr("0")).toBe(0);
  expect(parseSheetIdr("")).toBeNull();
  expect(parseSheetIdr("12a")).toBeNull();
  expect(parseSheetGrams("")).toBeNull();
  expect(parseSheetGrams("10,5")).toBe(10.5);
  expect(parseSheetGrams("10.5")).toBe(10.5);
  expect(parseSheetGrams("no")).toBeNull();
  expect(sheetMonth("2026-11-02T00:00:00.000Z")).toBe("2026-11");
  expect(sheetMonth("nope")).toBeNull();
  expect(sheetMonth("2026-00-01")).toBeNull();
  expect(sheetMonth("2026-13-01")).toBeNull();
  expect(sheetMonth("2026-11-00")).toBeNull();
  expect(sheetMonth("2026-11-32")).toBeNull();
});

it("previews orders and expenses without granting consent", () => {
  const orders = [
    ordersHeader,
    'ORD-2611-001,"Santoso, Budi",081234567890,Selesai,Dudukan,Rp 80.000,20,18,,2026-11-02',
    'ORD-2612-003,"Santoso, Budi",0812-3456-7890, Proses Cetak ,Casing,50000,10,,,',
    "ORD-2612-004,Sari,+6281399998888,Masuk Antrian,Bracket,10000,, ,200,2026-12-01",
  ].join("\n");
  const expenses = [
    expenseHeader,
    '2026-11-05,PACKAGING,"dus ""kecil""",5000',
    "2026-12-01,FILAMENT_PURCHASE,spool,20000",
  ].join("\n");
  const report = dryRunSheets(orders, expenses, config);
  expect(report.fatal).toBe(false);
  expect(report.acceptedOrderCount).toBe(3);
  expect(report.uniqueCustomerCount).toBe(2);
  expect(report.consentGrantedCount).toBe(0);
  expect(report.acceptedExpenseCount).toBe(2);
  expect(report.months).toEqual([
    {
      month: "2026-11",
      completedOrderCount: 1,
      revenueIdr: 80_000,
      netProfitIdr: -87_304,
      storeCashIdr: 0,
      rezaShareIdr: 0,
      borisShareIdr: 0,
      otherExpensesIdr: 5_000,
      filamentPurchaseIdr: 0,
    },
    {
      month: "2026-12",
      completedOrderCount: 0,
      revenueIdr: 0,
      netProfitIdr: -150_000,
      storeCashIdr: 0,
      rezaShareIdr: 0,
      borisShareIdr: 0,
      otherExpensesIdr: 0,
      filamentPurchaseIdr: 20_000,
    },
  ]);
  expect(formatDryRun(report)).toContain("ok");
  expect(formatDryRun(report)).toContain("2026-11 revenue 80000 net -87304");
});

it("warns on a duplicate order code and still previews the first row", () => {
  const orders = [
    "order_code,customer_name,phone,status,order_name,agreed_price_idr,completed_at",
    "ORD-2611-001,Budi,081234567890,Selesai,Dudukan,80000,2026-11-02",
    "ORD-2611-001,Budi,081234567890,Selesai,Dup,80000,2026-11-02",
  ].join("\n");
  const report = dryRunSheets(orders, `${expenseHeader}\n`, config);
  expect(report.fatal).toBe(false);
  expect(report.duplicateOrderCount).toBe(1);
  expect(report.acceptedOrderCount).toBe(1);
  expect(report.warnings.map((warning) => warning.message)).toEqual(["duplicate order_code ORD-2611-001"]);
  expect(formatDryRun(report)).toContain("ok");
});

it("fails loudly on unmapped values and missing columns without dropping the valid rows from the count", () => {
  const orders = [
    ordersHeader,
    "ORD-2611-001,Budi,081234567890,Selesai,Dudukan,80000,20,18,,2026-11-02",
    "ORD-2611-001,Budi,081234567890,Selesai,Dup,80000,1,,,2026-11-02",
    ",Budi,081234567890,Selesai,Kosong,80000,1,,,2026-11-02",
    "ORD-2611-009,Budi,021123,Selesai,Telepon,80000,1,,,2026-11-02",
    "ORD-2611-008,Budi,081234567890,Tidak Ada,Status,80000,1,,,2026-11-02",
    "ORD-2611-007,,0812987654321,Selesai,Nama,80000,1,,,2026-11-02",
    "ORD-2611-006,Budi,0812987654321,Selesai,,80000,1,,,2026-11-02",
    "ORD-2611-005,Budi,0812987654321,Selesai,Harga,abc,1,,,2026-11-02",
    "ORD-2611-004,Budi,0812987654321,Selesai,Gram,80000,no,,,2026-11-02",
    "ORD-2611-003,Budi,0812987654321,Selesai,Aktual,80000,1,no,,2026-11-02",
    "ORD-2611-002,Budi,0812987654321,Selesai,Tarif,80000,1,,nope,2026-11-02",
    "ORD-2611-010,Budi,0812987654321,Selesai,Tanggal,80000,1,,,",
    "ORD-2611-011,Budi,0812987654321,Selesai,Tanggal,80000,1,,,2026-13-01",
    "ORD-2612-012,Budi,0812987654321,Proses Cetak,Tanggal,80000,1,,,bukan-tanggal",
  ].join("\n");
  const expenses = [
    expenseHeader,
    "2026-11-05,PACKAGING,dus,5000",
    "2026-11-06,NOPE,x,1000",
    ",PACKAGING,dus,1000",
    "2026-11-06,PACKAGING,,1000",
    "2026-11-06,PACKAGING,dus,0",
    "2026-11-06,PACKAGING,dus,abc",
    "2026-13-01,PACKAGING,dus,1000",
  ].join("\n");
  const report = dryRunSheets(orders, expenses, config);
  expect(report.fatal).toBe(true);
  expect(report.acceptedOrderCount).toBe(1);
  expect(report.acceptedExpenseCount).toBe(1);
  expect(report.warnings.some((warning) => warning.message.startsWith("unmapped status"))).toBe(true);
  expect(report.warnings.some((warning) => warning.message.startsWith("unmapped category"))).toBe(true);
  expect(formatDryRun(report)).toContain("fatal");

  const missingColumn = dryRunSheets(
    "order_code,customer_name,status,order_name,agreed_price_idr\nORD-1,Budi,Selesai,X,1\n",
    `${expenseHeader}\n`,
    config,
  );
  expect(missingColumn.fatal).toBe(true);
  expect(missingColumn.orderRowCount).toBe(1);
  expect(missingColumn.acceptedOrderCount).toBe(0);
  expect(missingColumn.warnings.map((warning) => warning.message)).toContain("missing column phone");

  const missingHeader = dryRunSheets("", "", config);
  expect(missingHeader.fatal).toBe(true);
  expect(missingHeader.warnings.map((warning) => warning.message)).toEqual([
    "missing header",
    "missing header",
  ]);
  expect(formatDryRun(missingHeader)).toContain("orders 0/0");
});

it("accepts only a dry-run command and refuses apply", () => {
  expect(importMode(["--apply", "--dry-run", "--orders", "o.csv"])).toEqual({ kind: "apply" });
  expect(importMode([])).toEqual({ kind: "missing" });
  expect(importMode(["--dry-run"])).toEqual({ kind: "missing" });
  expect(importMode(["--dry-run", "--orders"])).toEqual({ kind: "missing" });
  expect(importMode(["--dry-run", "--orders", "--expenses", "e.csv"])).toEqual({ kind: "missing" });
  expect(importMode(["--dry-run", "--orders", "o.csv", "--expenses", "e.csv"])).toEqual({
    kind: "dry-run",
    ordersPath: "o.csv",
    expensesPath: "e.csv",
  });
});
