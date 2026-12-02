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
import {
  accountOpeningBalance,
  isAccountingDate,
  openingAmount,
  type Organization,
} from "./workspace";

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export function OpeningBalanceDialog({
  organization,
  initialAccountId,
  onClose,
  onSave,
}: {
  organization: Organization;
  initialAccountId: string | null;
  onClose: () => void;
  onSave: (accountId: string, amount: number, date: string) => Promise<void>;
}) {
  const defaultAccountId =
    initialAccountId &&
    organization.accounts.some((account) => account.id === initialAccountId)
      ? initialAccountId
      : (organization.accounts[0]?.id ?? "");
  const initialOpening = defaultAccountId
    ? accountOpeningBalance(organization, defaultAccountId)
    : null;
  const [accountId, setAccountId] = useState(defaultAccountId);
  const [amount, setAmount] = useState(
    initialOpening ? (initialOpening.amount / 100).toFixed(2) : "",
  );
  const [date, setDate] = useState(initialOpening?.date || today());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const existing = accountId
    ? accountOpeningBalance(organization, accountId)
    : null;
  const cents = openingAmount(amount);
  const removing = !!existing && cents === 0;
  const valid =
    !!accountId &&
    cents !== null &&
    (removing || (cents !== 0 && isAccountingDate(date)));

  const selectAccount = (nextId: string) => {
    setAccountId(nextId);
    const nextOpening = accountOpeningBalance(organization, nextId);
    setAmount(nextOpening ? (nextOpening.amount / 100).toFixed(2) : "");
    setDate(nextOpening?.date || today());
    setError("");
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <DialogPopup className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {existing ? "Edit opening balance" : "Set opening balance"}
          </DialogTitle>
          <DialogDescription>
            Record or adjust the starting balance for an existing account.
            Opening balances update the account balance without counting as
            income or expenses.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={async (event) => {
            event.preventDefault();
            if (!valid || busy || cents === null) return;
            setBusy(true);
            setError("");
            try {
              await onSave(
                accountId,
                cents,
                cents === 0 ? "" : date,
              );
            } catch (cause) {
              setError(
                cause instanceof Error
                  ? cause.message
                  : "Could not save opening balance",
              );
            } finally {
              setBusy(false);
            }
          }}
        >
          <fieldset disabled={busy} className="space-y-4 px-6 pb-5">
            <div className="space-y-2">
              <Label id="opening-account-label">Account</Label>
              <Select
                value={accountId}
                items={organization.accounts.map((account) => ({
                  value: account.id,
                  label: account.name,
                }))}
                onValueChange={(value) => {
                  if (value) selectAccount(value);
                }}
              >
                <SelectTrigger aria-labelledby="opening-account-label">
                  <SelectValue />
                </SelectTrigger>
                <SelectPopup>
                  {organization.accounts.map((account) => (
                    <SelectItem key={account.id} value={account.id}>
                      {account.name}
                    </SelectItem>
                  ))}
                </SelectPopup>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="existing-opening-balance">
                Opening balance · LKR
              </Label>
              <Input
                id="existing-opening-balance"
                inputMode="decimal"
                placeholder="0.00"
                value={amount}
                onValueChange={setAmount}
                aria-invalid={amount !== "" && cents === null}
              />
              <p className="text-xs text-muted-foreground">
                {existing
                  ? "Use a negative amount for an overdraft, or enter 0 / leave blank to remove the opening balance."
                  : "Use a negative amount for an overdraft."}
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="existing-opening-date">
                Opening balance date
              </Label>
              <Input
                id="existing-opening-date"
                type="date"
                value={date}
                onValueChange={setDate}
                required={!removing}
                disabled={removing}
              />
            </div>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
          </fieldset>
          <DialogFooter>
            <Button variant="outline" type="button" disabled={busy} onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={!valid || busy}>
              {busy
                ? "Saving…"
                : removing
                  ? "Remove opening balance"
                  : "Save opening balance"}
            </Button>
          </DialogFooter>
        </form>
      </DialogPopup>
    </Dialog>
  );
}
