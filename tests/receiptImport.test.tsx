import { describe, expect, it } from "vitest";
import { parseReceiptReport } from "../packages/react-app/src/components/accounting/receiptImport";

describe("receipt scan reports", () => {
  it("keeps missing or unreliable fields for manual review", () => {
    const [receipt] = parseReceiptReport({ results: [{ filename: "receipt.pdf", kind: "transfer", amount: -5 }] });
    expect(receipt.kind).toBe("unclear");
    expect(receipt.amount).toBeNull();
    expect(receipt.date).toBeNull();
    expect(receipt.currency).toBeNull();
  });
  it("rejects malformed reports and repeated receipts", () => {
    for (const report of [null, {}, { results: [] }, { results: [null] }, { results: [{ filename: "a" }, { filename: "a" }] }]) {
      expect(() => parseReceiptReport(report)).toThrow();
    }
  });
  it("preserves classification and financial evidence", () => {
    const receipt = { filename: "dues.pdf", kind: "income", amount: 1250, date: "2026-11-18", purpose: "Membership dues", currency: "LKR", confidence: "high", evidence: "Received LKR 1250" };
    expect(parseReceiptReport({ results: [receipt] })).toEqual([receipt]);
  });
});
