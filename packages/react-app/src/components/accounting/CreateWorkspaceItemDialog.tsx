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
import { isAccountingDate, openingAmount, type Account } from "./workspace";

export function CreateWorkspaceItemDialog({
  kind,
  names,
  onClose,
  onCreate,
}: {
  kind: "organization" | "account";
  names: string[];
  onClose: () => void;
  onCreate: (
    name: string,
    accountKind: Account["kind"],
    openingBalance?: number,
    openingDate?: string,
  ) => void | Promise<void>;
}) {
  const [name, setName] = useState("");
  const [accountKind, setAccountKind] = useState<Account["kind"]>("cash");
  const [opening, setOpening] = useState("");
  const [openingDate, setOpeningDate] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const duplicate = names.some(
    (existing) => existing.toLowerCase() === name.trim().toLowerCase(),
  );
  const openingBalance = openingAmount(opening);
  const valid =
    !!name.trim() &&
    !duplicate &&
    (kind !== "account" ||
      (openingBalance !== null && isAccountingDate(openingDate)));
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
            {kind === "organization" ? "New organization" : "New account"}
          </DialogTitle>
          <DialogDescription>
            {kind === "organization"
              ? "Keep a separate set of books for each organization."
              : "An opening balance records money already held, without counting it as income."}
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={async (event) => {
            event.preventDefault();
            if (!valid || busy) return;
            setBusy(true);
            setError("");
            try {
              await onCreate(
                name.trim(),
                accountKind,
                kind === "account" ? openingBalance! : undefined,
                kind === "account" ? openingDate : undefined,
              );
            } catch (error) {
              setError(
                error instanceof Error ? error.message : "Could not save",
              );
            } finally {
              setBusy(false);
            }
          }}
        >
          <fieldset disabled={busy} className="space-y-4 px-6 pb-5">
            <div className="space-y-2">
              <Label htmlFor="workspace-item-name">
                {kind === "organization" ? "Organization name" : "Account name"}
              </Label>
              <Input
                id="workspace-item-name"
                value={name}
                onValueChange={setName}
                required
                maxLength={80}
                aria-invalid={duplicate}
              />
              {duplicate && (
                <p role="alert" className="text-xs text-destructive">
                  That name is already in use.
                </p>
              )}
            </div>
            {kind === "account" && (
              <>
                <div className="space-y-2">
                  <Label id="account-type-label">Account type</Label>
                  <Select
                    value={accountKind}
                    onValueChange={(value) => {
                      if (value) setAccountKind(value as Account["kind"]);
                    }}
                    items={[
                      { value: "cash", label: "Cash" },
                      { value: "bank", label: "Bank" },
                    ]}
                  >
                    <SelectTrigger aria-labelledby="account-type-label">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectPopup>
                      <SelectItem value="cash">Cash</SelectItem>
                      <SelectItem value="bank">Bank</SelectItem>
                    </SelectPopup>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="opening-balance">Opening balance · LKR</Label>
                  <Input
                    id="opening-balance"
                    inputMode="decimal"
                    placeholder="0.00"
                    value={opening}
                    onValueChange={setOpening}
                    aria-invalid={openingBalance === null}
                  />
                  <p className="text-xs text-muted-foreground">
                    Leave blank for zero. Negative balances represent an
                    overdraft.
                  </p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="opening-date">Opening balance date</Label>
                  <Input
                    id="opening-date"
                    type="date"
                    value={openingDate}
                    onValueChange={setOpeningDate}
                    required
                  />
                </div>
              </>
            )}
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
              {busy ? "Saving…" : `Create ${kind}`}
            </Button>
          </DialogFooter>
        </form>
      </DialogPopup>
    </Dialog>
  );
}
