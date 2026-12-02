import { useState } from "react";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Dialog, DialogPopup, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "../ui/dialog";
import { EntryDialog } from "./EntryDialog";
import { canScanReceiptZip, parseImportFile, scanReceiptZip, type ReceiptResult, type WorkbookReport, type ImportResult } from "./receiptImport";
import { WorkbookImportReview } from "./WorkbookImportReview";
import { isAccountingDate, type Account, type Entry } from "./workspace";

export function ReceiptImportDialog({ accounts, accountId, onCreate, upload, onClose, onImportTransactions }: {
  onImportTransactions?: (accountId: string, report: WorkbookReport) => Promise<ImportResult>;
  accounts: Account[]; accountId: string | null;
  onCreate: (entry: Omit<Entry, "id">) => Promise<void>;
  upload: (file: File) => Promise<NonNullable<Entry["attachment"]>>;
  onClose: () => void;
}) {
  const [receipts, setReceipts] = useState<ReceiptResult[]>([]);
  const [workbook, setWorkbook] = useState<WorkbookReport | null>(null);
  const [index, setIndex] = useState(0);
  const [reviewing, setReviewing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(0);
  const receipt = receipts[index];
  async function load(work: () => Promise<ReceiptResult[] | WorkbookReport | null>) {
    setBusy(true); setError("");
    try { const result = await work(); if (result) { setWorkbook(Array.isArray(result) ? null : result); setReceipts(Array.isArray(result) ? result : []); setIndex(0); setSaved(0); } }
    catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  }
  if (reviewing && receipt) return <EntryDialog
    key={index} accounts={accounts} accountId={accountId} upload={upload}
    initial={{ kind: receipt.kind === "unclear" ? "" : receipt.kind,
      amount: receipt.currency === "LKR" && receipt.amount !== null ? receipt.amount.toFixed(2) : "",
      description: receipt.purpose.slice(0, 200), date: receipt.date && isAccountingDate(receipt.date) ? receipt.date : undefined }}
    onClose={() => setReviewing(false)}
    onCreate={async (entry) => { await onCreate(entry); setSaved(saved + 1); setIndex(index + 1); setReviewing(false); }}
  />;
  return <Dialog open onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
    <DialogPopup className="sm:max-w-lg">
      <DialogHeader><DialogTitle>Import transactions and receipts</DialogTitle>
        <DialogDescription>Upload a transaction report or scan receipts, then review before adding them to your current organisation.</DialogDescription></DialogHeader>
      <div className="space-y-4 px-6 pb-5">
        {workbook ? <WorkbookImportReview report={workbook} accounts={accounts} accountId={accountId} onImport={onImportTransactions} onBusy={setBusy} /> : !receipts.length ? <>
          <p className="text-sm text-muted-foreground">Desktop scans use local Poppler / Tesseract and your signed-in Codex CLI. Extracted receipt text and financial chat context are sent to Codex for classification.</p>
          {canScanReceiptZip() ? <Button disabled={busy} onClick={() => void load(scanReceiptZip)}>Choose ZIP and scan with AI</Button> : <p className="text-sm">Use the desktop app to scan a ZIP, or import a saved finance scan report below.</p>}
          <Label htmlFor="receipt-report">Transaction report or saved scan report (.json)</Label>
          <Input id="receipt-report" type="file" accept=".json,application/json" disabled={busy} onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void load(async () => { if (file.size > 2 * 1024 * 1024) throw new Error("Reports must be under 2 MB."); return parseImportFile(JSON.parse(await file.text())); });
            event.target.value = "";
          }} />
        </> : receipt ? <>
          <p className="text-sm">Receipt {index + 1} of {receipts.length} · {saved} added</p>
          <h3 className="break-all font-medium">{receipt.filename}</h3>
          <p>{receipt.purpose}</p>
          <p className="text-sm">{receipt.kind} · {receipt.amount ?? "Unknown amount"} {receipt.currency ?? "Unknown currency"} · {receipt.date ?? "Unknown date"} · {receipt.confidence} confidence</p>
          <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">{receipt.evidence}</p>
          <p className="text-sm">Confirm the direction, amount and date. Enter a category; receipt / voucher number and attachment are optional.</p>
          {(receipt.kind === "unclear" || receipt.currency !== "LKR") && <p role="status" className="text-sm">Direction or currency needs confirmation. Amounts in other or unknown currencies must be entered in LKR.</p>}
          <div className="flex gap-2"><Button onClick={() => setReviewing(true)}>Review and add</Button><Button variant="outline" onClick={() => setIndex(index + 1)}>Skip receipt</Button></div>
        </> : <p role="status">Review complete. {saved} transactions added; {receipts.length - saved} skipped.</p>}
        {busy && <p role="status">{workbook ? "Importing transactions…" : "Loading or scanning receipts… This can take a few minutes."}</p>}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      </div>
      <DialogFooter><Button variant="outline" disabled={busy} onClick={onClose}>Close</Button></DialogFooter>
    </DialogPopup>
  </Dialog>;
}
