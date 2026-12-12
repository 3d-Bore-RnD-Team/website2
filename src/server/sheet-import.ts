import { EXPENSE_CATEGORIES, type ExpenseCategory } from "./constants.ts";
import type { ServerConfig } from "./config.ts";
import { normalizePhone } from "./phone.ts";
import { monthlyRecap, priceOrder } from "./pricing.ts";
import { ORDER_STATUSES, statusLabel, type OrderStatus } from "./status.ts";

interface SheetWarning {
  readonly sheet: "orders" | "expenses";
  readonly row: number;
  readonly message: string;
}

interface SheetMonthTotal {
  readonly month: string;
  readonly completedOrderCount: number;
  readonly revenueIdr: number;
  readonly netProfitIdr: number;
  readonly storeCashIdr: number;
  readonly rezaShareIdr: number;
  readonly borisShareIdr: number;
  readonly otherExpensesIdr: number;
  readonly filamentPurchaseIdr: number;
}

interface SheetDryRun {
  readonly orderRowCount: number;
  readonly acceptedOrderCount: number;
  readonly duplicateOrderCount: number;
  readonly uniqueCustomerCount: number;
  readonly expenseRowCount: number;
  readonly acceptedExpenseCount: number;
  readonly consentGrantedCount: number;
  readonly warnings: readonly SheetWarning[];
  readonly fatal: boolean;
  readonly months: readonly SheetMonthTotal[];
}

const ORDER_HEADERS = [
  "order_code",
  "customer_name",
  "phone",
  "status",
  "order_name",
  "agreed_price_idr",
] as const;

const EXPENSE_HEADERS = ["expense_date", "category", "description", "amount_idr"] as const;

export const parseCsv = (text: string): string[][] => {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const source = text
    .replace(/^\uFEFF/, "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n");
  for (let index = 0; index < source.length; index += 1) {
    const char = source.charAt(index);
    if (quoted) {
      if (char === '"') {
        if (source.charAt(index + 1) === '"') {
          cell += '"';
          index += 1;
        } else quoted = false;
      } else cell += char;
    } else if (char === '"') quoted = true;
    else if (char === ",") {
      row.push(cell);
      cell = "";
    } else if (char === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += char;
  }
  if (cell !== "" || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((line) => line.some((value) => value.trim() !== ""));
};

export const csvRecords = (
  text: string,
): { readonly headers: readonly string[]; readonly rows: readonly Record<string, string>[] } => {
  const parsed = parseCsv(text);
  const header = parsed[0];
  if (header === undefined) return { headers: [], rows: [] };
  const headers = header.map((name) => name.trim());
  const rows = parsed.slice(1).map((cells) => {
    const record: Record<string, string> = {};
    headers.forEach((name, index) => {
      record[name] = (cells[index] ?? "").trim();
    });
    return record;
  });
  return { headers, rows };
};

export const sheetCell = (row: Readonly<Record<string, string>>, name: string): string => {
  const value = row[name];
  if (value === undefined) return "";
  return value.trim();
};

export const sheetStatus = (value: string): OrderStatus | null => {
  const trimmed = value.trim();
  for (const status of ORDER_STATUSES) {
    if (status === trimmed || statusLabel(status) === trimmed) return status;
  }
  const lower = trimmed.toLocaleLowerCase("id-ID");
  for (const status of ORDER_STATUSES) {
    if (statusLabel(status).toLocaleLowerCase("id-ID") === lower) return status;
  }
  return null;
};

export const sheetCategory = (value: string): ExpenseCategory | null =>
  EXPENSE_CATEGORIES.find((category) => category === value.trim()) ?? null;

export const parseSheetIdr = (raw: string): number | null => {
  const cleaned = raw.trim().replace(/^rp/i, "").replace(/[.\s]/g, "");
  if (!/^\d+$/.test(cleaned)) return null;
  return Number(cleaned);
};

export const parseSheetGrams = (raw: string): number | null => {
  const trimmed = raw.trim();
  if (trimmed === "") return null;
  const normalized = trimmed.replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(normalized)) return null;
  return Number(normalized);
};

export const sheetMonth = (value: string): string | null => {
  const trimmed = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}/.test(trimmed)) return null;
  const month = Number(trimmed.slice(5, 7));
  const day = Number(trimmed.slice(8, 10));
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return trimmed.slice(0, 7);
};

const missingColumns = (headers: readonly string[], required: readonly string[]): string[] =>
  required.filter((name) => !headers.includes(name));

const flagValue = (argv: readonly string[], name: string): string | null => {
  const index = argv.indexOf(name);
  if (index < 0) return null;
  const value = argv[index + 1];
  if (value === undefined || value.startsWith("--")) return null;
  return value;
};

export const importMode = (
  argv: readonly string[],
):
  | { readonly kind: "apply" }
  | { readonly kind: "missing" }
  | { readonly kind: "dry-run"; readonly ordersPath: string; readonly expensesPath: string } => {
  if (argv.includes("--apply")) return { kind: "apply" };
  if (!argv.includes("--dry-run")) return { kind: "missing" };
  const ordersPath = flagValue(argv, "--orders");
  const expensesPath = flagValue(argv, "--expenses");
  if (ordersPath === null || expensesPath === null) return { kind: "missing" };
  return { kind: "dry-run", ordersPath, expensesPath };
};

interface DraftOrder {
  readonly phoneE164: string;
  readonly month: string | null;
  readonly agreedPriceIdr: number;
  readonly orderMarginIdr: number;
  readonly operatorFeeIdr: number;
  readonly status: OrderStatus;
}

interface DraftExpense {
  readonly month: string;
  readonly amountIdr: number;
  readonly category: ExpenseCategory;
}

const readOrders = (
  rows: readonly Record<string, string>[],
  config: ServerConfig,
  warnings: SheetWarning[],
): { readonly accepted: DraftOrder[]; readonly duplicates: number } => {
  const accepted: DraftOrder[] = [];
  const seen = new Set<string>();
  let duplicates = 0;
  const fail = (row: number, message: string): void => {
    warnings.push({ sheet: "orders", row, message });
  };
  for (const [index, row] of rows.entries()) {
    const rowNumber = index + 2;
    const code = sheetCell(row, "order_code");
    if (code === "") {
      fail(rowNumber, "missing order_code");
      continue;
    }
    if (seen.has(code)) {
      duplicates += 1;
      warnings.push({ sheet: "orders", row: rowNumber, message: `duplicate order_code ${code}` });
      continue;
    }
    seen.add(code);
    const status = sheetStatus(sheetCell(row, "status"));
    if (status === null) {
      fail(rowNumber, `unmapped status ${sheetCell(row, "status")}`);
      continue;
    }
    const phone = normalizePhone(sheetCell(row, "phone"));
    if (phone === null) {
      fail(rowNumber, "invalid phone");
      continue;
    }
    const agreed = parseSheetIdr(sheetCell(row, "agreed_price_idr"));
    if (agreed === null) {
      fail(rowNumber, "invalid agreed_price_idr");
      continue;
    }
    const estimatedText = sheetCell(row, "estimated_grams");
    const estimated = estimatedText === "" ? 0 : parseSheetGrams(estimatedText);
    if (estimated === null) {
      fail(rowNumber, "invalid estimated_grams");
      continue;
    }
    const actualText = sheetCell(row, "actual_grams");
    let actual: number | null = null;
    if (actualText !== "") {
      actual = parseSheetGrams(actualText);
      if (actual === null) {
        fail(rowNumber, "invalid actual_grams");
        continue;
      }
    }
    const rateText = sheetCell(row, "filament_rate_idr");
    const rate = rateText === "" ? config.defaultFilamentRateIdr : parseSheetIdr(rateText);
    if (rate === null) {
      fail(rowNumber, "invalid filament_rate_idr");
      continue;
    }
    if (sheetCell(row, "customer_name") === "" || sheetCell(row, "order_name") === "") {
      fail(rowNumber, "missing customer_name or order_name");
      continue;
    }
    const completed = sheetCell(row, "completed_at");
    let month: string | null = null;
    if (status === "SELESAI") {
      const parsed = completed === "" ? null : sheetMonth(completed);
      if (parsed === null) {
        fail(rowNumber, "selesai requires a calendar completed_at");
        continue;
      }
      month = parsed;
    } else if (completed !== "" && sheetMonth(completed) === null) {
      fail(rowNumber, "invalid completed_at");
      continue;
    }
    const priced = priceOrder({
      estimatedGrams: estimated,
      actualGrams: actual,
      filamentRateIdr: rate,
      operatorFeeIdr: config.defaultOperatorFeeIdr,
      extraCostIdr: 0,
      channelFeeIdr: config.channelFeeDefaultIdr,
      agreedPriceIdr: agreed,
    });
    accepted.push({
      phoneE164: phone.phoneE164,
      month,
      agreedPriceIdr: agreed,
      orderMarginIdr: priced.orderMarginIdr,
      operatorFeeIdr: config.defaultOperatorFeeIdr,
      status,
    });
  }
  return { accepted, duplicates };
};

const readExpenses = (
  rows: readonly Record<string, string>[],
  warnings: SheetWarning[],
): { readonly accepted: DraftExpense[] } => {
  const accepted: DraftExpense[] = [];
  const fail = (row: number, message: string): void => {
    warnings.push({ sheet: "expenses", row, message });
  };
  for (const [index, row] of rows.entries()) {
    const rowNumber = index + 2;
    const category = sheetCategory(sheetCell(row, "category"));
    if (category === null) {
      fail(rowNumber, `unmapped category ${sheetCell(row, "category")}`);
      continue;
    }
    const amount = parseSheetIdr(sheetCell(row, "amount_idr"));
    if (amount === null || amount <= 0) {
      fail(rowNumber, "invalid amount_idr");
      continue;
    }
    const month = sheetMonth(sheetCell(row, "expense_date"));
    if (month === null) {
      fail(rowNumber, "invalid expense_date");
      continue;
    }
    if (sheetCell(row, "description") === "") {
      fail(rowNumber, "missing description");
      continue;
    }
    accepted.push({ month, amountIdr: amount, category });
  }
  return { accepted };
};

const headerWarnings = (
  sheet: "orders" | "expenses",
  headers: readonly string[],
  required: readonly string[],
): SheetWarning[] => {
  if (headers.length === 0) return [{ sheet, row: 1, message: "missing header" }];
  return missingColumns(headers, required).map((column) => ({
    sheet,
    row: 1,
    message: `missing column ${column}`,
  }));
};

export const dryRunSheets = (ordersCsv: string, expensesCsv: string, config: ServerConfig): SheetDryRun => {
  const ordersTable = csvRecords(ordersCsv);
  const expensesTable = csvRecords(expensesCsv);
  const warnings = [
    ...headerWarnings("orders", ordersTable.headers, ORDER_HEADERS),
    ...headerWarnings("expenses", expensesTable.headers, EXPENSE_HEADERS),
  ];
  const ordersReady =
    ordersTable.headers.length > 0 && missingColumns(ordersTable.headers, ORDER_HEADERS).length === 0;
  const expensesReady =
    expensesTable.headers.length > 0 && missingColumns(expensesTable.headers, EXPENSE_HEADERS).length === 0;
  const orders = ordersReady
    ? readOrders(ordersTable.rows, config, warnings)
    : { accepted: [], duplicates: 0 };
  const expenses = expensesReady ? readExpenses(expensesTable.rows, warnings) : { accepted: [] };
  const phones = new Set(orders.accepted.map((order) => order.phoneE164));
  const keys = new Set<string>();
  for (const order of orders.accepted) {
    if (order.month !== null) keys.add(order.month);
  }
  for (const expense of expenses.accepted) keys.add(expense.month);
  const months = [...keys].sort().map((month) => {
    const recap = monthlyRecap(
      orders.accepted
        .filter((order) => order.month === month)
        .map((order) => ({
          agreedPriceIdr: order.agreedPriceIdr,
          orderMarginIdr: order.orderMarginIdr,
          operatorFeeIdr: order.operatorFeeIdr,
          operatorAdminId: null,
          status: order.status,
        })),
      expenses.accepted
        .filter((expense) => expense.month === month)
        .map((expense) => ({ amountIdr: expense.amountIdr, category: expense.category })),
      config,
    );
    return {
      month,
      completedOrderCount: recap.completedOrderCount,
      revenueIdr: recap.revenueIdr,
      netProfitIdr: recap.netProfitIdr,
      storeCashIdr: recap.storeCashIdr,
      rezaShareIdr: recap.rezaShareIdr,
      borisShareIdr: recap.borisShareIdr,
      otherExpensesIdr: recap.otherExpensesIdr,
      filamentPurchaseIdr: recap.filamentPurchaseIdr,
    };
  });
  return {
    orderRowCount: ordersTable.rows.length,
    acceptedOrderCount: orders.accepted.length,
    duplicateOrderCount: orders.duplicates,
    uniqueCustomerCount: phones.size,
    expenseRowCount: expensesTable.rows.length,
    acceptedExpenseCount: expenses.accepted.length,
    consentGrantedCount: 0,
    warnings,
    fatal: warnings.some((warning) => !warning.message.startsWith("duplicate ")),
    months,
  };
};

export const formatDryRun = (report: SheetDryRun): string =>
  [
    `orders ${String(report.acceptedOrderCount)}/${String(report.orderRowCount)}`,
    `duplicates ${String(report.duplicateOrderCount)}`,
    `customers ${String(report.uniqueCustomerCount)}`,
    `expenses ${String(report.acceptedExpenseCount)}/${String(report.expenseRowCount)}`,
    `consent_granted ${String(report.consentGrantedCount)}`,
    ...report.months.map(
      (month) =>
        `${month.month} revenue ${String(month.revenueIdr)} net ${String(month.netProfitIdr)} store ${String(month.storeCashIdr)} reza ${String(month.rezaShareIdr)} boris ${String(month.borisShareIdr)}`,
    ),
    ...report.warnings.map((warning) => `${warning.sheet} row ${String(warning.row)}: ${warning.message}`),
    report.fatal ? "fatal" : "ok",
  ].join("\n");
