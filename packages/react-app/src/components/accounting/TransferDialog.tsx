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
  isAccountingDate,
  parseAmount,
  type Account,
  type TransferInput,
} from "./workspace";

export function TransferDialog({
  accounts,
  initialAccountId,
  onClose,
  onCreate,
}: {
  accounts: Account[];
  initialAccountId: string | null;
  onClose: () => void;
  onCreate: (transfer: TransferInput) => Promise<void>;
}) {
  const [fromAccountId, setFrom] = useState(
    initialAccountId ?? accounts[0]?.id ?? "",
  );
  const [toAccountId, setTo] = useState(
    accounts.find(
      (account) => account.id !== (initialAccountId ?? accounts[0]?.id),
    )?.id ?? "",
  );
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  });
  const [reference, setReference] = useState("");
  const [description, setDescription] = useState("Transfer between accounts");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const cents = parseAmount(amount);
  const valid =
    cents !== null &&
    fromAccountId &&
    toAccountId &&
    fromAccountId !== toAccountId &&
    isAccountingDate(date) &&
    reference.trim() &&
    description.trim();
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <DialogPopup className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Transfer between accounts</DialogTitle>
          <DialogDescription>
            Move money within this organization. Both sides are saved together;
            transfers do not count as income or expenses.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={async (event) => {
            event.preventDefault();
            if (!valid || busy) return;
            setBusy(true);
            setError("");
            try {
              await onCreate({
                fromAccountId,
                toAccountId,
                amount: cents!,
                date,
                reference: reference.trim(),
                description: description.trim(),
              });
            } catch (error) {
              setError(
                error instanceof Error
                  ? error.message
                  : "Transfer could not be saved",
              );
            } finally {
              setBusy(false);
            }
          }}
        >
          <fieldset disabled={busy} className="space-y-4 px-6 pb-5">
            {[
              { label: "From account", value: fromAccountId, set: setFrom },
              { label: "To account", value: toAccountId, set: setTo },
            ].map((field) => (
              <div key={field.label} className="space-y-2">
                <Label>{field.label}</Label>
                <Select
                  value={field.value}
                  items={accounts.map((account) => ({
                    value: account.id,
                    label: account.name,
                  }))}
                  onValueChange={(value) => {
                    if (value) field.set(value);
                  }}
                >
                  <SelectTrigger aria-label={field.label}>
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
            ))}
            {fromAccountId === toAccountId && (
              <p role="alert" className="text-sm text-destructive">
                Choose two different accounts.
              </p>
            )}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="transfer-amount">Transfer amount · LKR</Label>
                <Input
                  id="transfer-amount"
                  inputMode="decimal"
                  value={amount}
                  onValueChange={setAmount}
                  placeholder="0.00"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="transfer-date">Transfer date</Label>
                <Input
                  id="transfer-date"
                  type="date"
                  value={date}
                  onValueChange={setDate}
                  required
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="transfer-reference">Transfer reference</Label>
              <Input
                id="transfer-reference"
                value={reference}
                onValueChange={setReference}
                maxLength={80}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="transfer-description">Transfer description</Label>
              <Input
                id="transfer-description"
                value={description}
                onValueChange={setDescription}
                maxLength={200}
                required
              />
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
            <Button type="submit" disabled={!valid || busy}>
              {busy ? "Saving transfer…" : "Save transfer"}
            </Button>
          </DialogFooter>
        </form>
      </DialogPopup>
    </Dialog>
  );
}
