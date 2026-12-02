import { useState } from "react";
import { Dialog, DialogPopup, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "../ui/dialog";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Select, SelectTrigger, SelectValue, SelectPopup, SelectItem } from "../ui/select";
import { openingAmount, parseAmount, isAccountingDate, type Entry, type Account } from "./workspace";

export function EditTransactionDialog({ entry, accounts, onSave, onClose }: {
  entry: Entry; accounts: Account[]; onSave: (entry: Entry) => Promise<void>; onClose: () => void;
}) {
  const [draft, setDraft] = useState(entry);
  const [amount, setAmount] = useState((entry.amount / 100).toFixed(2));
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  const regular = entry.kind === "income" || entry.kind === "expense";
  const transfer = entry.kind === "transfer-in" || entry.kind === "transfer-out";
  const cents = entry.kind === "opening" ? openingAmount(amount) : parseAmount(amount);
  const membership = regular && draft.category.trim().toLowerCase() === "membership fees";
  const valid = cents !== null && (entry.kind === "opening" || cents > 0) && !!draft.description.trim() &&
    (isAccountingDate(draft.date) || (!entry.date && !draft.date)) &&
    (regular || !!draft.reference.trim() || !entry.reference) &&
    (!membership || (draft.kind === "income" && !!draft.member.trim() && !!draft.period.trim()));
  const field = (key: "date" | "description" | "reference" | "category" | "member" | "period", label: string, maxLength = 200) => <div className="space-y-2"><Label htmlFor={`edit-${key}`}>{label}</Label><Input id={`edit-${key}`} type={key === "date" ? "date" : "text"} value={draft[key]} maxLength={maxLength} onValueChange={value => setDraft(previous => ({ ...previous, [key]: value }))} /></div>;
  return <Dialog open onOpenChange={open => { if (!open && !busy) onClose(); }}><DialogPopup className="sm:max-w-lg"><DialogHeader>
    <DialogTitle>Edit transaction</DialogTitle><DialogDescription>{transfer ? "Changes update both sides of this transfer together." : "Update this transaction and its account balance."}</DialogDescription>
  </DialogHeader><form onSubmit={async event => {
    event.preventDefault(); if (!valid || busy || cents === null) return;
    setBusy(true); setError("");
    try { await onSave({ ...draft, amount: cents }); onClose(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Could not save changes. Try again."); }
    finally { setBusy(false); }
  }}><fieldset disabled={busy} className="space-y-4 px-6 pb-5">
    {regular && <><Label htmlFor="edit-kind">Type</Label><Select value={draft.kind} onValueChange={kind => { if (kind === "income" || kind === "expense") setDraft(previous => ({ ...previous, kind })); }}><SelectTrigger id="edit-kind"><SelectValue /></SelectTrigger><SelectPopup><SelectItem value="income">Income</SelectItem><SelectItem value="expense">Expense</SelectItem></SelectPopup></Select></>}
    <Label htmlFor="edit-account">Account</Label><Select value={draft.accountId} disabled={!regular} onValueChange={accountId => { if (accountId) setDraft(previous => ({ ...previous, accountId })); }}><SelectTrigger id="edit-account"><SelectValue>{accounts.find(account => account.id === draft.accountId)?.name}</SelectValue></SelectTrigger><SelectPopup>{accounts.map(account => <SelectItem key={account.id} value={account.id}>{account.name}</SelectItem>)}</SelectPopup></Select>
    <div className="space-y-2"><Label htmlFor="edit-amount">Amount · LKR</Label><Input id="edit-amount" inputMode="decimal" value={amount} onValueChange={setAmount} required aria-invalid={amount !== "" && cents === null} /></div>
    {field("date", "Date")}{field("description", "Description")}{field("reference", regular ? "Receipt / voucher number (optional)" : "Receipt / voucher number", 80)}
    {!transfer && <>{field("category", "Category")}{field("member", "Member name")}{field("period", "Membership fee period", 80)}</>}
    {entry.attachment && <p className="text-sm text-muted-foreground">Attachment: {entry.attachment.name}</p>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
  </fieldset><DialogFooter><Button variant="outline" type="button" disabled={busy} onClick={onClose}>Cancel</Button><Button type="submit" disabled={!valid || busy}>{busy ? "Saving…" : "Save changes"}</Button></DialogFooter></form></DialogPopup></Dialog>;
}

export function DeleteTransactionDialog({ entry, onDelete, onClose }: { entry: Entry; onDelete: () => Promise<void>; onClose: () => void }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  const transfer = entry.kind === "transfer-in" || entry.kind === "transfer-out";
  return <Dialog open onOpenChange={open => { if (!open && !busy) onClose(); }}><DialogPopup className="sm:max-w-md"><DialogHeader><DialogTitle>Delete transaction?</DialogTitle><DialogDescription>{entry.description}{entry.member ? ` · ${entry.member}` : ""}. {transfer ? "Both sides of this transfer will be deleted and both account balances updated." : "The transaction will be removed and account balances updated."}</DialogDescription></DialogHeader>
    {error && <p role="alert" className="px-6 pb-4 text-destructive">{error}</p>}
    <DialogFooter><Button variant="outline" disabled={busy} onClick={onClose}>Keep transaction</Button><Button variant="destructive" disabled={busy} onClick={async () => { setBusy(true); setError(""); try { await onDelete(); onClose(); } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not delete transaction. Try again."); } finally { setBusy(false); } }}>{busy ? "Deleting…" : "Delete transaction"}</Button></DialogFooter>
  </DialogPopup></Dialog>;
}
