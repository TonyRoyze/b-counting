import { useState } from "react";
import {
  Dialog,
  DialogPopup,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "../ui/dialog";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectPopup,
  SelectItem,
} from "../ui/select";
import { ToggleGroup, ToggleGroupItem } from "../ui/toggle-group";
import {
  parseAmount,
  isAccountingDate,
  type Account,
  type Entry,
} from "./workspace";

export function EntryDialog({
  accounts,
  accountId: initialAccount,
  onClose,
  onCreate,
  upload,
  initial,
}: {
  initial?: { kind?: "income" | "expense" | ""; amount?: string; description?: string; date?: string };
  accounts: Account[];
  accountId: string | null;
  onClose: () => void;
  onCreate: (entry: Omit<Entry, "id">) => Promise<void>;
  upload: (file: File) => Promise<NonNullable<Entry["attachment"]>>;
}) {
  const [reference, setReference] = useState("");
  const [member, setMember] = useState("");
  const [period, setPeriod] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [kind, setKind] = useState<Entry["kind"] | "">(initial?.kind ?? "expense");
  const [accountId, setAccountId] = useState(
    initialAccount ?? accounts[0]?.id ?? "",
  );
  const [amount, setAmount] = useState(initial?.amount ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [category, setCategory] = useState("");
  const [date, setDate] = useState(() => {
    if (initial) return initial.date ?? "";
    const today = new Date();
    return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  });
  const cents = parseAmount(amount);
  const membership = category.trim().toLowerCase() === "membership fees";
  const valid =
    (kind === "income" || kind === "expense") &&
    (!initial || !!category.trim()) &&
    cents !== null &&
    !!description.trim() &&
    !!accountId &&
    isAccountingDate(date) &&
    (!membership || (kind === "income" && !!member.trim() && !!period.trim()));
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <DialogPopup className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>New transaction</DialogTitle>
          <DialogDescription>
            A small entry. A clearer picture.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={async (event) => {
            event.preventDefault();
            if (busy || !valid || cents === null || (kind !== "income" && kind !== "expense")) return;
            setBusy(true);
            setError("");
            try {
              const attachment = file ? await upload(file) : undefined;
              await onCreate({
                kind,
                accountId,
                amount: cents,
                description: description.trim(),
                category: category.trim(),
                date,
                reference: reference.trim(),
                member: member.trim(),
                period: period.trim(),
                attachment,
              });
            } catch (e) {
              setError(
                e instanceof Error ? e.message : "Could not save transaction",
              );
            } finally {
              setBusy(false);
            }
          }}
        >
          <fieldset disabled={busy} className="space-y-4 px-6 pb-5">
            <ToggleGroup
              aria-label="Transaction type"
              value={[kind]}
              onValueChange={(value) => {
                if (value[0]) setKind(value[0] as "income" | "expense");
              }}
              className="w-full"
            >
              <ToggleGroupItem value="expense" className="flex-1">
                Expense
              </ToggleGroupItem>
              <ToggleGroupItem value="income" className="flex-1">
                Income / fees
              </ToggleGroupItem>
            </ToggleGroup>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="entry-amount">Amount · LKR</Label>
                <Input
                  id="entry-amount"
                  inputMode="decimal"
                  placeholder="0.00"
                  value={amount}
                  onValueChange={setAmount}
                  required
                  aria-invalid={amount !== "" && cents === null}
                  aria-describedby={
                    amount !== "" && cents === null ? "amount-error" : undefined
                  }
                />
                {amount !== "" && cents === null && (
                  <p id="amount-error" className="text-xs text-destructive">
                    Enter a positive amount with up to two decimals.
                  </p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="entry-date">Date</Label>
                <Input
                  id="entry-date"
                  type="date"
                  value={date}
                  onValueChange={setDate}
                  required
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="entry-description">Description</Label>
              <Input
                id="entry-description"
                placeholder="What was it for?"
                value={description}
                onValueChange={setDescription}
                required
                maxLength={200}
              />
            </div>
            <div className="space-y-2">
              <Label id="entry-account-label">Account</Label>
              <Select
                value={accountId}
                onValueChange={(value) => {
                  if (value) setAccountId(value);
                }}
                items={accounts.map((account) => ({
                  value: account.id,
                  label: account.name,
                }))}
              >
                <SelectTrigger aria-labelledby="entry-account-label">
                  <SelectValue />
                </SelectTrigger>
                <SelectPopup>
                  {accounts.map((account) => (
                    <SelectItem key={account.id} value={account.id}>
                      {account.name}
                    </SelectItem>
                  ))}
                </SelectPopup>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="entry-category">Category {initial ? "" : "(optional)"}</Label>
              <Input
                id="entry-category"
                value={category}
                onValueChange={setCategory}
                placeholder="e.g. Membership fees, Club projects, Administration"
                maxLength={80}
              />
            </div>
            <div className="space-y-2">
              {membership && kind !== "income" && (
                <p role="alert" className="text-sm text-destructive">
                  Membership fees must be recorded as income.
                </p>
              )}
              <Label htmlFor="entry-reference">
                {kind === "income" ? "Receipt" : "Voucher"} number (optional)
              </Label>
              <Input
                id="entry-reference"
                value={reference}
                onValueChange={setReference}
                maxLength={80}
              />
            </div>
            {kind === "income" && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setCategory("Membership fees")}
                >
                  Membership fee collection
                </Button>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="entry-member">Member name</Label>
                    <Input
                      id="entry-member"
                      value={member}
                      onValueChange={setMember}
                      required={membership}
                      maxLength={200}
                    />
                  </div>
                  <div>
                    <Label htmlFor="entry-period">Fee period</Label>
                    <Input
                      id="entry-period"
                      value={period}
                      onValueChange={setPeriod}
                      placeholder="e.g. 2026/27"
                      required={membership}
                      maxLength={80}
                    />
                  </div>
                </div>
              </>
            )}
            <div className="space-y-2">
              <Label htmlFor="entry-file">Bill / receipt attachment (optional)</Label>
              <Input
                id="entry-file"
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
              <p className="text-xs text-muted-foreground">
                Images are resized; PDFs are losslessly compressed when smaller.
                Up to 20 MB before compression, 10 MB saved.
              </p>
            </div>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
          </fieldset>
          <DialogFooter>
            <Button variant="outline" disabled={busy} onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy || !valid}>
              {busy ? "Compressing / saving…" : "Add transaction"}
            </Button>
          </DialogFooter>
        </form>
      </DialogPopup>
    </Dialog>
  );
}
