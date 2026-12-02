import { parseAmount, isAccountingDate } from "./workspace";

export type WorkbookRecord = {
  sourceCell: string; kind: "income" | "expense"; amount: number; date: string;
  reference: string; description: string; category: string; member: string; period: string;
};
export type WorkbookReport = { source: string; filename: string; records: WorkbookRecord[] };
export type ImportResult = { inserted: number; skipped: number };
export type ImportTransactions = (organizationId: string, accountId: string, report: WorkbookReport) => Promise<ImportResult>;

export function parseWorkbookReport(value: unknown): WorkbookReport {
  if (!value || typeof value !== "object") throw new Error("Choose a transaction report.");
  const report = value as Record<string, unknown>;
  if (typeof report.sourceSha256 !== "string" || !/^[a-f0-9]{64}$/i.test(report.sourceSha256) || typeof report.sourceFile !== "string" || !report.sourceFile.trim()) throw new Error("Transaction reports need a source file and its SHA-256 fingerprint.");
  if (!Array.isArray(report.records) || !report.records.length || report.records.length > 100) throw new Error("Choose a transaction report containing 1–100 transactions.");
  const seen = new Set<string>();
  const records = report.records.map((item: unknown): WorkbookRecord => {
    if (!item || typeof item !== "object") throw new Error("Invalid transaction row.");
    const row = item as Record<string, unknown>;
    const text = (key: string, max: number, required = false) => {
      const raw = row[key];
      if (raw != null && typeof raw !== "string") throw new Error(`Invalid ${key} in transaction report.`);
      const result = typeof raw === "string" ? raw.trim() : "";
      if ((required && !result) || result.length > max) throw new Error(`Invalid ${key} in transaction report.`);
      return result;
    };
    const sourceCell = text("sourceCell", 100, true);
    if (seen.has(sourceCell)) throw new Error("Duplicate source cells in transaction report.");
    seen.add(sourceCell);
    const amount = typeof row.amountLkr === "number" ? parseAmount(String(row.amountLkr)) : null;
    if (amount === null || amount <= 0) throw new Error(`Invalid LKR amount at ${sourceCell}. Use positive amounts with at most two decimals.`);
    if (row.kind !== "income" && row.kind !== "expense") throw new Error(`Invalid transaction type at ${sourceCell}.`);
    const date = text("date", 10);
    if (date && !isAccountingDate(date)) throw new Error(`Invalid calendar date at ${sourceCell}.`);
    const record = { sourceCell, kind: row.kind, amount, date, reference: text("reference", 80), description: text("description", 200, true), category: text("category", 200), member: text("member", 200), period: text("period", 80) };
    if (record.category.toLowerCase() === "membership fees" && (record.kind !== "income" || !record.member || !record.period)) throw new Error(`Membership fees need a member and period at ${sourceCell}.`);
    return record as WorkbookRecord;
  });
  return { source: `workbook:${report.sourceSha256.toLowerCase()}`, filename: report.sourceFile, records };
}

export function parseImportFile(value: unknown): ReceiptResult[] | WorkbookReport {
  if (value && typeof value === "object" && "records" in value) return parseWorkbookReport(value);
  return parseReceiptReport(value);
}

export type ReceiptResult = {
  filename: string;
  kind: "income" | "expense" | "unclear";
  purpose: string;
  date: string | null;
  amount: number | null;
  currency: string | null;
  confidence: string;
  evidence: string;
};

export function parseReceiptReport(value: unknown): ReceiptResult[] {
  if (!value || typeof value !== "object" || !("results" in value) || !Array.isArray(value.results) || !value.results.length || value.results.length > 100)
    throw new Error("Choose a finance scan report containing 1–100 receipts.");
  const seen = new Set<string>();
  return value.results.map((item: unknown) => {
    if (!item || typeof item !== "object") throw new Error("Invalid receipt result.");
    const row = item as Record<string, unknown>;
    if (typeof row.filename !== "string" || !row.filename || seen.has(row.filename)) throw new Error("Receipt filenames must be present and unique.");
    seen.add(row.filename);
    const text = (key: string) => typeof row[key] === "string" ? (row[key] as string).slice(0, 2000) : "";
    return {
      filename: row.filename,
      kind: row.kind === "income" || row.kind === "expense" ? row.kind : "unclear",
      purpose: text("purpose"), date: text("date") || null,
      amount: typeof row.amount === "number" && Number.isFinite(row.amount) && row.amount > 0 && Number.isSafeInteger(Math.round(row.amount * 100)) ? row.amount : null,
      currency: text("currency") || null, confidence: text("confidence"), evidence: text("evidence"),
    };
  });
}

type DesktopWindow = Window & { __TAURI__?: { core: { invoke: (command: string) => Promise<unknown> } } };
export const canScanReceiptZip = () => !!(window as DesktopWindow).__TAURI__;
export async function scanReceiptZip() {
  const desktop = (window as DesktopWindow).__TAURI__;
  if (!desktop) throw new Error("Open the desktop app to scan ZIP exports.");
  const report = await desktop.core.invoke("scan_receipt_zip");
  return report === null ? null : parseReceiptReport(report);
}
