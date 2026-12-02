import { useState } from "react";
import { Button } from "../ui/button";
import { Label } from "../ui/label";
import { Select, SelectTrigger, SelectValue, SelectPopup, SelectItem } from "../ui/select";
import { money, type Account } from "./workspace";
import type { WorkbookReport, ImportResult } from "./receiptImport";

export function WorkbookImportReview({ report, accounts, accountId, onImport, onBusy }: {
  report: WorkbookReport; accounts: Account[]; accountId: string | null;
  onImport?: (accountId: string, report: WorkbookReport) => Promise<ImportResult>;
  onBusy: (busy: boolean) => void;
}) {
  const banks = accounts.filter(account => account.kind === "bank");
  const [selected, setSelected] = useState(() => banks.find(account => account.id === accountId)?.id ?? banks[0]?.id ?? "");
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [result, setResult] = useState<ImportResult | null>(null);
  const income = report.records.filter(row => row.kind === "income").reduce((sum, row) => sum + row.amount, 0);
  const expense = report.records.filter(row => row.kind === "expense").reduce((sum, row) => sum + row.amount, 0);
  const missingReferences = report.records.filter(row => !row.reference).length;
  const missingDates = report.records.filter(row => !row.date).length;
  if (result) return <p role="status">Import complete. {result.inserted} transactions added; {result.skipped} already imported and skipped.</p>;
  return <div className="space-y-4">
    <h3 className="break-words font-medium">{report.filename}</h3>
    <p>{report.records.length} transactions ready to import into the current organisation.</p>
    <p className="text-sm">Income: {money(income)} · Expenses: {money(expense)}</p>
    <Label htmlFor="workbook-bank">Destination bank account</Label>
    <Select value={selected} onValueChange={value => setSelected(value ?? "")} disabled={busy}>
      <SelectTrigger id="workbook-bank"><SelectValue>{banks.find(bank => bank.id === selected)?.name ?? "Choose a bank account"}</SelectValue></SelectTrigger>
      <SelectPopup>{banks.map(bank => <SelectItem key={bank.id} value={bank.id}>{bank.name}</SelectItem>)}</SelectPopup>
    </Select>
    {!banks.length && <p role="alert">Add a bank account to this organisation before importing transactions.</p>}
    {(missingReferences > 0 || missingDates > 0) && <p className="text-sm text-muted-foreground">{missingReferences} missing references and {missingDates} missing dates will remain blank. No values will be invented.</p>}
    <p className="text-sm text-muted-foreground">Review the source transactions below. Importing this file again into the same account skips transactions already imported.</p>
    <div className="max-h-52 overflow-auto rounded-lg border" tabIndex={0} role="region" aria-label="Transactions to import">
      <table className="w-full text-left text-xs"><thead><tr><th className="p-2">Date</th><th className="p-2">Description</th><th className="p-2">Type</th><th className="p-2">Amount</th></tr></thead>
        <tbody>{report.records.map(row => <tr key={row.sourceCell} className="border-t"><td className="p-2 whitespace-nowrap">{row.date || "Undated"}</td><td className="p-2">{row.description}{row.member && <span className="block text-muted-foreground">{row.member}</span>}</td><td className="p-2">{row.kind}</td><td className="p-2 whitespace-nowrap">{money(row.amount)}</td></tr>)}</tbody>
      </table>
    </div>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {!onImport && <p role="alert">Transaction import is unavailable. Reload the app and try again.</p>}
    <Button disabled={busy || !selected || !onImport} onClick={async () => {
      if (!onImport || busy) return;
      setBusy(true); onBusy(true); setError("");
      try { setResult(await onImport(selected, report)); }
      catch (cause) { setError(cause instanceof Error ? cause.message : "Could not import transactions. Try again."); }
      finally { setBusy(false); onBusy(false); }
    }}>{busy ? "Importing transactions…" : `Import ${report.records.length} transactions`}</Button>
  </div>;
}
