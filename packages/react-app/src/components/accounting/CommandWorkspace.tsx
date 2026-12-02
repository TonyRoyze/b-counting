import { ReceiptImportDialog } from "./ReceiptImportDialog";
import { useEffect, useRef, useState } from "react";
import { useClearread } from "./useClearread";
import { EditTransactionDialog } from "./EditTransactionDialog";
import { views, type WorkspaceView } from "../sidebar/OrganizationNavigation";
import { ReadingControls } from "./ReadingControls";
import { describeEntry, describeResults, spokenMoney, spokenDate } from "./narration";
import { matchesPipeFilter } from "./transactionFilters";
import type { ImportTransactions } from "./receiptImport";
import {
  ArrowLeft,
  Building2,
  Landmark,
  Receipt,
  Settings2,
  Check,
  List,
  Paperclip,
} from "lucide-react";
import {
  Command,
  CommandInput,
  CommandList,
  CommandItem,
  CommandPanel,
  CommandFooter,
} from "../ui/command";
import { AutocompleteEmpty } from "../ui/autocomplete";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Kbd } from "../ui/kbd";
import { Switch } from "../ui/switch";
import {
  accountOpeningBalance,
  organizationBalance,
  money,
  parseAmount,
  isAccountingDate,
  openingAmount,
  type Organization,
  type Entry,
  type TransferInput,
} from "./workspace";
import { downloadAttachment } from "./attachments";

type Choice = {
  id: string;
  label: string;
  description?: string;
  icon: typeof Receipt;
  run: () => void;
};
type Flow =
  | "home"
  | "organization"
  | "accountName"
  | "accountKind"
  | "kind"
  | "account"
  | "amount"
  | "date"
  | "description"
  | "category"
  | "reference"
  | "member"
  | "period"
  | "attachment"
  | "review"
  | "books"
  | "entries"
  | "entryDetails"
  | "deleteEntry"
  | "settings"
  | "transferFrom"
  | "transferTo"
  | "transferAmount"
  | "transferDate"
  | "transferReference"
  | "transferDescription"
  | "transferReview"
  | "openingAmount"
  | "openingDate"
  | "openingReview"
  | "existingOpeningAccount"
  | "existingOpeningAmount"
  | "existingOpeningDate"
  | "existingOpeningReview";
type Draft = Omit<Entry, "id">;
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
export function CommandWorkspace({
  organizations,
  onWorkspace, initialOrgId,
  loading,
  onDisable,
  addOrganization,
  addAccount,
  setOpeningBalance,
  addEntry,
  upload,
  transfer,
  onSignOut,
  importTransactions,
  updateEntry,
  deleteEntry,
}: {
  initialOrgId?: string;
  onWorkspace?: (orgId: string, view: WorkspaceView, accountId?: string) => void;
  updateEntry?: (entry: Entry) => Promise<void>;
  deleteEntry?: (entryId: string) => Promise<void>;
  importTransactions?: ImportTransactions;
  onSignOut?: () => Promise<void>;
  organizations: Organization[];
  loading: boolean;
  onDisable: () => void;
  addOrganization: (name: string) => Promise<string>;
  addAccount: (
    id: string,
    name: string,
    kind: "cash" | "bank",
    openingBalance?: number,
    openingDate?: string,
  ) => Promise<string>;
  setOpeningBalance?: (
    organizationId: string,
    accountId: string,
    amount: number,
    date: string,
  ) => Promise<unknown>;
  addEntry: (id: string, entry: Draft) => Promise<unknown>;
  transfer?: (id: string, input: TransferInput) => Promise<unknown>;
  upload: (file: File) => Promise<NonNullable<Entry["attachment"]>>;
}) {
  const [importOpen, setImportOpen] = useState(false);
  const [orgId, setOrgId] = useState(initialOrgId ?? "");
  const [readerOnly, setReaderOnly] = useState(() => localStorage.getItem("b-counting-reader-only") === "true");
  const [rowIndex, setRowIndex] = useState(0);
  const org = organizations.find((o) => o.id === orgId) ?? organizations[0];
  const [step, setStep] = useState<Flow>("home");
  const [history, setHistory] = useState<Flow[]>([]);
  const [value, setValue] = useState("");
  const [accountName, setAccountName] = useState("");
  const [transferDraft, setTransferDraft] = useState<TransferInput>({
    fromAccountId: "",
    toAccountId: "",
    amount: 0,
    date: today(),
    reference: "",
    description: "",
  });
  const [withOpening, setWithOpening] = useState(false);
  const [opening, setOpening] = useState({
    amount: 0,
    date: today(),
    kind: "cash" as "cash" | "bank",
  });
  const [existingOpening, setExistingOpening] = useState({
    accountId: "",
    amount: 0,
    date: today(),
    hasExisting: false,
  });
  const [draft, setDraft] = useState<Draft>({
    accountId: "",
    kind: "expense",
    amount: 0,
    date: today(),
    description: "",
    category: "",
    reference: "",
    member: "",
    period: "",
  });
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(null);
  const [editingEntry, setEditingEntry] = useState<Entry | null>(null);
  const [entryQuery, setEntryQuery] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const go = (next: Flow, initial = "") => {
    if (next === "entries") { setSelectedEntryId(null); setEntryQuery(""); setRowIndex(0); }
    setHistory((h) => [...h, step]);
    setStep(next);
    setValue(initial);
    setError("");
    setNotice("");
  };
  const home = () => {
    setStep("home");
    setHistory([]);
    setValue("");
    setError("");
  };
  const back = () => {
    if (busy) return;
    const previous = history.at(-1) ?? "home";
    setStep(previous);
    setHistory((h) => h.slice(0, -1));
    setValue(
      previous === "existingOpeningAmount"
        ? existingOpening.hasExisting || existingOpening.amount !== 0
          ? String(existingOpening.amount / 100)
          : ""
        : previous === "existingOpeningDate"
          ? existingOpening.date
          : previous === "openingAmount"
            ? String(opening.amount / 100)
            : previous === "openingDate"
              ? opening.date
          : previous === "transferAmount"
            ? String(transferDraft.amount / 100)
            : previous === "transferDate"
              ? transferDraft.date
              : previous === "transferReference"
                ? transferDraft.reference
                : previous === "transferDescription"
                  ? transferDraft.description
                  : previous === "amount"
                    ? String(draft.amount / 100)
                    : previous === "accountName"
                      ? accountName
                      : previous in draft
                        ? String(draft[previous as keyof Draft] ?? "")
                        : "",
    );
    setError("");
    setNotice("");
  };
  useEffect(() => {
    if (input.current) input.current.focus();
    else if (
      [
        "review",
        "settings",
        "transferReview",
        "openingReview",
        "existingOpeningReview",
      ].includes(step)
    )
      heading.current?.focus();
  }, [step]);
  useEffect(() => {
    const listener = (e: KeyboardEvent) => {
      if (editingEntry || importOpen) return;
      if (e.key === "Escape" && step !== "home") {
        e.preventDefault();
        back();
      }
    };
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  });
  const task = async (run: () => Promise<unknown>, message: string) => {
    setBusy(true);
    setError("");
    try {
      await run();
      home();
      setNotice(message);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save. Try again.");
    } finally {
      setBusy(false);
    }
  };
  const fields: Partial<
    Record<Flow, { label: string; next: Flow; type?: string; initial?: string }>
  > = {
    amount: { label: "Amount in LKR", next: "date" },
    date: { label: "Transaction date", type: "date", next: "description" },
    description: { label: "Description", next: "category" },
    category: { label: "Category (optional)", next: "reference" },
    reference: {
      label: draft.kind === "income" ? "Receipt number (optional)" : "Voucher number (optional)",
      next: draft.category === "Membership fees" ? "member" : "attachment",
    },
    member: { label: "Member name", next: "period" },
    period: { label: "Membership fee period", next: "attachment" },
    organization: { label: "Organisation name", next: "home" },
    accountName: { label: "Account name", next: "accountKind" },
  };
  fields.transferAmount = {
    label: "Transfer amount in LKR",
    next: "transferDate",
  };
  fields.transferDate = {
    label: "Transfer date",
    type: "date",
    next: "transferReference",
  };
  fields.transferReference = {
    label: "Transfer reference",
    next: "transferDescription",
  };
  fields.transferDescription = {
    label: "Transfer description",
    next: "transferReview",
  };
  fields.openingAmount = {
    label: "Opening balance in LKR",
    next: "openingDate",
  };
  fields.openingDate = {
    label: "Opening balance date",
    type: "date",
    next: "openingReview",
  };
  fields.existingOpeningAmount = {
    label: "Opening balance in LKR",
    next: "existingOpeningDate",
  };
  fields.existingOpeningDate = {
    label: "Opening balance date",
    type: "date",
    next: "existingOpeningReview",
  };
  const field = fields[step];
  const labels: Partial<Record<Flow, string>> = {
    home: "Commands",
    kind: "Choose transaction type",
    account: "Choose account",
    accountKind: "Choose account type",
    attachment: "Attach bill or receipt",
    review: "Review transaction",
    books: "Choose organisation",
    entries: "Recent transactions",
    entryDetails: "Transaction details",
    deleteEntry: "Delete transaction?",
    settings: "Settings",
    transferFrom: "Transfer from account",
    transferTo: "Transfer to account",
    transferReview: "Review transfer",
    openingReview: "Review opening balance",
    existingOpeningAccount: "Choose account for opening balance",
    existingOpeningReview: "Review opening balance",
  };
  let choices: Choice[] = [];
  const choice = (
    id: string,
    label: string,
    run: () => void,
    icon = Receipt,
    description?: string,
  ): Choice => ({ id, label, run, icon, description });
  if (step === "home")
    choices = [
      ...(org?.accounts.length
        ? [
            choice("import", "Import receipts with AI", () => setImportOpen(true)),
            choice(
              "entry",
              "New transaction",
              () => {
                setDraft({
                  accountId: "",
                  kind: "expense",
                  amount: 0,
                  date: today(),
                  description: "",
                  category: "",
                  reference: "",
                  member: "",
                  period: "",
                });
                setFile(null);
                setNotice("");
                go("kind");
              },
              Receipt,
              "Record an expense, income or membership collection",
            ),
          ]
        : []),
      ...(org
        ? [
            choice(
              "account",
              "New account",
              () => {
                setWithOpening(false);
                go("accountName");
              },
              Landmark,
            ),
            choice(
              "opening-account",
              "New account with opening balance",
              () => {
                setWithOpening(true);
                setOpening({ amount: 0, date: today(), kind: "cash" });
                go("accountName");
              },
              Landmark,
            ),
            ...(org.accounts.length && setOpeningBalance
              ? [
                  choice(
                    "set-opening-balance",
                    "Set or edit opening balance",
                    () => go("existingOpeningAccount"),
                    Landmark,
                    "Add, change or remove an existing account's opening balance",
                  ),
                ]
              : []),
            choice(
              "entries",
              "Read recent transactions",
              () => go("entries"),
              List,
              `${org.entryCount ?? org.entries.length} ledger movements. Balance ${money(organizationBalance(org))}`,
            ),
          ]
        : []),
      ...organizations.map((o) =>
        choice(
          `open-${o.id}`,
          `Open ${o.name}`,
          () => {
            setOrgId(o.id);
            home();
            setNotice(`Selected ${o.name}.`);
          },
          Building2,
        ),
      ),
      choice("org", "New organisation", () => go("organization"), Building2),
      choice("switch", "Switch organisation", () => go("books"), Building2),
      choice("settings", "Settings", () => go("settings"), Settings2),
    ];
  if (step === "home" && onSignOut)
    choices.push(choice("sign-out", "Sign out", () => { void onSignOut().catch(() => setError("Could not sign out. Try again.")); }, Settings2));
  if (step === "home" && org && org.accounts.length >= 2 && transfer)
    choices.unshift(
      choice(
        "transfer",
        "Transfer between accounts",
        () => {
          setTransferDraft({
            fromAccountId: "",
            toAccountId: "",
            amount: 0,
            date: today(),
            reference: "",
            description: "",
          });
          go("transferFrom");
        },
        Landmark,
      ),
    );
  if (step === "transferFrom")
    choices = (org?.accounts ?? []).map((account) =>
      choice(
        account.id,
        account.name,
        () => {
          setTransferDraft((current) => ({
            ...current,
            fromAccountId: account.id,
          }));
          go("transferTo");
        },
        Landmark,
      ),
    );
  if (step === "transferTo")
    choices = (org?.accounts ?? [])
      .filter((account) => account.id !== transferDraft.fromAccountId)
      .map((account) =>
        choice(
          account.id,
          account.name,
          () => {
            setTransferDraft((current) => ({
              ...current,
              toAccountId: account.id,
            }));
            go("transferAmount");
          },
          Landmark,
        ),
      );
  if (step === "kind")
    choices = [
      choice("expense", "Expense", () => {
        setDraft((d) => ({
          ...d,
          kind: "expense",
          category: "",
          member: "",
          period: "",
        }));
        go("account");
      }),
      choice("income", "Income", () => {
        setDraft((d) => ({
          ...d,
          kind: "income",
          category: "",
          member: "",
          period: "",
        }));
        go("account");
      }),
      choice("fees", "Membership fees", () => {
        setDraft((d) => ({
          ...d,
          kind: "income",
          category: "Membership fees",
        }));
        go("account");
      }),
    ];
  if (step === "existingOpeningAccount")
    choices = (org?.accounts ?? []).map((a) => {
      const current = org ? accountOpeningBalance(org, a.id) : null;
      return choice(
        a.id,
        a.name,
        () => {
          setExistingOpening({
            accountId: a.id,
            amount: current?.amount ?? 0,
            date: current?.date || today(),
            hasExisting: !!current,
          });
          go(
            "existingOpeningAmount",
            current ? String(current.amount / 100) : "",
          );
        },
        Landmark,
        current
          ? `Opening balance ${money(current.amount)} on ${current.date}`
          : "No opening balance set",
      );
    });
  if (step === "account")
    choices = (org?.accounts ?? []).map((a) =>
      choice(
        a.id,
        a.name,
        () => {
          setDraft((d) => ({ ...d, accountId: a.id }));
          go("amount");
        },
        Landmark,
      ),
    );
  if (step === "accountKind")
    choices = (["cash", "bank"] as const).map((kind) =>
      choice(
        kind,
        kind === "cash" ? "Cash" : "Bank",
        () => {
          if (withOpening) {
            setOpening((current) => ({ ...current, kind }));
            go("openingAmount");
          } else if (org)
            void task(
              () => addAccount(org.id, accountName, kind),
              "Account saved.",
            );
        },
        Landmark,
      ),
    );
  if (step === "books")
    choices = organizations.map((o) =>
      choice(
        o.id,
        o.name,
        () => {
          setOrgId(o.id);
          home();
          setNotice(
            `Selected ${o.name}. Balance ${money(organizationBalance(o))}`,
          );
        },
        Building2,
      ),
    );
  if (step === "home" && org && onWorkspace) {
    for (const [key, view] of Object.entries(views)) {
      choices.push(choice("view-" + key, "Open " + view.title, () => onWorkspace(org.id, key as WorkspaceView), view.icon, view.description));
    }
    for (const account of org.accounts) choices.push(choice("ledger-" + account.id, "Open account ledger: " + account.name, () => onWorkspace(org.id, "ledger", account.id), Landmark));
  }
  const matches = step === "entries" ? (org?.entries ?? []).filter(entry => matchesPipeFilter(entry, entryQuery, org?.accounts ?? [])) : [];
  const restoredIndex = matches.findIndex(item => item.id === selectedEntryId);
  const activeRow = restoredIndex >= 0 ? restoredIndex : Math.min(rowIndex, matches.length - 1);
  if (step === "entries")
    choices = matches.map((e) =>
      choice(
        e.id,
        e.member.trim() ? `${e.description} · ${e.member.trim()}` : e.description,
        () => {
          setRowIndex(matches.findIndex(item => item.id === e.id));
          setSelectedEntryId(e.id);
          go("entryDetails");
        },
        e.attachment ? Paperclip : Receipt,
      ),
    );
  if (step === "entryDetails") {
    const entry = org?.entries.find(entry => entry.id === selectedEntryId);
    if (entry) {
      const details = [
        ["description", "Description", entry.description],
        ["amount", "Amount", money(entry.amount)],
        ["type", "Type", entry.kind],
        ["date", "Date", entry.date || "Not recorded"],
        ["account", "Account", org?.accounts.find(account => account.id === entry.accountId)?.name || "Not available"],
        ["category", "Category", entry.category || "Not provided"],
        ["reference", "Reference", entry.reference || "Not provided"],
        ["member", "Member", entry.member || "Not provided"],
        ["period", "Period", entry.period || "Not provided"],
        ["attachment", "Attachment", entry.attachment?.name || "None"],
      ];
      choices = details.map(([id, label, value]) => {
        const text = `${label}: ${value}`;
        return choice(`detail-${id}`, text, () => speech.selection(text, { deduplicate: false }));
      });
      if (entry.attachment) choices.push(choice("download-attachment", "Download attachment", () => {
        setBusy(true); setError("");
        void downloadAttachment(entry.attachment!).then(() => setNotice("Attachment downloaded.")).catch(() => setError("Could not download the attachment. Try again.")).finally(() => setBusy(false));
      }, Paperclip));
      if (updateEntry) choices.push(choice("edit-entry", "Edit transaction", () => setEditingEntry(entry), Settings2));
      if (deleteEntry) choices.push(choice("delete-entry", "Delete transaction", () => go("deleteEntry"), Receipt));
    } else choices = [choice("missing-entry", "Transaction no longer available. Return to recent transactions.", back)];
  }
  if (step === "deleteEntry") {
    const entry = org?.entries.find(entry => entry.id === selectedEntryId);
    choices = [choice("keep-entry", "Cancel, keep transaction", back)];
    if (entry && deleteEntry) choices.push(choice("confirm-delete-entry", entry.transferId ? "Confirm delete transfer from both accounts" : "Confirm delete transaction", () => {
      if (busy) return;
      setBusy(true); setError("");
      void deleteEntry(entry.id).then(() => {
        setSelectedEntryId(null); setStep("entries");
        setHistory(previous => { const index = previous.lastIndexOf("entries"); return index < 0 ? [] : previous.slice(0, index); });
        setNotice("Transaction deleted.");
      }).catch(cause => setError(cause instanceof Error ? cause.message : "Could not delete transaction. Try again.")).finally(() => setBusy(false));
    }));
  }
  const optionalField = step === "category" || step === "reference";
  const submit = () => {
    if (!value.trim() && !optionalField) {
      setError("Enter a value to continue.");
      return;
    }
    if (step === "existingOpeningAmount") {
      const amount = openingAmount(value);
      if (amount === null || (!existingOpening.hasExisting && amount === 0)) {
        setError(
          existingOpening.hasExisting
            ? "Enter an opening balance with up to two decimals, or 0 to remove it."
            : "Enter a non-zero opening balance with up to two decimals.",
        );
        return;
      }
      setExistingOpening((current) => ({ ...current, amount }));
      if (amount === 0) go("existingOpeningReview");
      else go("existingOpeningDate", existingOpening.date);
      return;
    }
    if (step === "existingOpeningDate") {
      if (!isAccountingDate(value)) {
        setError("Enter a real calendar date.");
        return;
      }
      setExistingOpening((current) => ({ ...current, date: value }));
      go("existingOpeningReview");
      return;
    }
    if (step === "openingAmount") {
      const amount = openingAmount(value);
      if (amount === null) {
        setError("Enter an opening balance with up to two decimals.");
        return;
      }
      setOpening((current) => ({ ...current, amount }));
      go("openingDate", opening.date);
      return;
    }
    if (step === "openingDate") {
      if (!isAccountingDate(value)) {
        setError("Enter a real calendar date.");
        return;
      }
      setOpening((current) => ({ ...current, date: value }));
      go("openingReview");
      return;
    }
    if (step === "transferAmount") {
      const amount = parseAmount(value);
      if (amount === null) {
        setError("Enter a positive amount with up to two decimals.");
        return;
      }
      setTransferDraft((current) => ({ ...current, amount }));
      go("transferDate", transferDraft.date);
      return;
    }
    if (step === "transferDate") {
      if (!isAccountingDate(value)) {
        setError("Enter a real calendar date.");
        return;
      }
      setTransferDraft((current) => ({ ...current, date: value }));
      go("transferReference");
      return;
    }
    if (step === "transferReference") {
      setTransferDraft((current) => ({ ...current, reference: value.trim() }));
      go("transferDescription");
      return;
    }
    if (step === "transferDescription") {
      setTransferDraft((current) => ({
        ...current,
        description: value.trim(),
      }));
      go("transferReview");
      return;
    }
    if (step === "organization") {
      void task(async () => {
        const id = await addOrganization(value.trim());
        setOrgId(id);
      }, "Organisation saved.");
      return;
    }
    if (step === "accountName") {
      setAccountName(value.trim());
      go("accountKind");
      return;
    }
    if (!field) return;
    if (step === "amount") {
      const amount = parseAmount(value);
      if (amount === null) {
        setError("Enter a positive amount with up to two decimals.");
        return;
      }
      setDraft((d) => ({ ...d, amount }));
    } else {
      if (step === "date" && !isAccountingDate(value)) {
        setError("Enter a real calendar date.");
        return;
      }
      setDraft((d) => ({
        ...d,
        [step]:
          step === "category" &&
          value.trim().toLowerCase() === "membership fees"
            ? "Membership fees"
            : value.trim(),
      }));
    }
    if (step === "description" && draft.category === "Membership fees")
      go("reference");
    else go(field.next, field.next === "date" ? draft.date : "");
  };
  const validationMessages = [
    "Enter a value to continue.",
    "Enter an opening balance with up to two decimals.",
    "Enter an opening balance with up to two decimals, or 0 to remove it.",
    "Enter a non-zero opening balance with up to two decimals.",
    "Enter a real calendar date.",
    "Enter a positive amount with up to two decimals.",
  ];
  const resultMessage = notice.startsWith("Selected ")
    ? "Organisation selected."
    : ["Transaction saved.", "Transaction updated.", "Transaction deleted.", "Transfer saved.", "Account saved.", "Opening balance saved.", "Opening balance removed.", "Organisation saved.", "This transaction has no attachment."].includes(notice)
      ? notice
      : notice ? "Done." : "";
  const menuPrompt = step === "entries" ? ` Use filters like Type>Expense, or combine with | Account>Bank.${restoredIndex >= 0 ? " " + choices[restoredIndex].label + ". " + (restoredIndex + 1) + " of " + choices.length + "." : ""}` : choices.length
    ? ` ${choices.length} menu items.`
    : ["home", "kind", "account", "accountKind", "books", "entries", "transferFrom", "transferTo", "existingOpeningAccount"].includes(step)
      ? " No menu items available."
      : "";
  const speech = useClearread(
    loading ? "Loading your books."
      : error ? validationMessages.includes(error) ? error : "Could not complete the action. Review the error and try again."
      : busy ? step === "deleteEntry" ? "Deleting transaction." : "Saving."
      : `${resultMessage ? `${resultMessage} ` : ""}${field?.label ?? labels[step] ?? "Commands"}.${step !== "home" ? ` Step ${history.length}.` : ""}${menuPrompt} ${field ? (optionalField ? "Enter a value, or press Enter to skip." : "Enter a value, then press Enter to continue.") : step === "entryDetails" ? "Use the arrow keys to read each transaction detail. Escape returns to recent transactions." : step.endsWith("Review") || step === "review" ? "Review the details, then choose Save to confirm. Escape goes back." : "Use the arrow keys to navigate and Enter to select."}`,
    readerOnly,
  );
  const entry = org?.entries.find(item => item.id === selectedEntryId);
  const accountLabel = (id: string) => org?.accounts.find(item => item.id === id)?.name ?? "unknown account";
  const narration = !org ? "" : step === "entries" ? describeResults(org, matches, entryQuery)
    : step === "entryDetails" && entry ? describeEntry(entry, org)
    : step === "review" ? `Ready to save. ${describeEntry(draft, org)} Reference: ${draft.reference || "none"}. Attachment: ${file?.name || "none"}.`
    : step === "openingReview" ? `Ready to open ${accountName}, ${opening.kind}, with ${spokenMoney(opening.amount)} on ${spokenDate(opening.date)}.`
    : step === "existingOpeningReview"
      ? existingOpening.amount === 0
        ? `Ready to remove the opening balance for ${accountLabel(existingOpening.accountId)}.`
        : `Ready to set opening balance for ${accountLabel(existingOpening.accountId)} to ${spokenMoney(existingOpening.amount)} on ${spokenDate(existingOpening.date)}.`
    : step === "transferReview" ? `Ready to transfer ${spokenMoney(transferDraft.amount)} from ${accountLabel(transferDraft.fromAccountId)} to ${accountLabel(transferDraft.toAccountId)} on ${spokenDate(transferDraft.date)}. ${transferDraft.description}. Reference: ${transferDraft.reference || "none"}.` : "";
  useEffect(() => {
    if (step !== "entries" || !entryQuery) return;
    const timer = setTimeout(() => speech.selection(matches.length ? `${matches.length} matching movements.` : "No matching transactions. Change or clear the filter."), 300);
    return () => clearTimeout(timer);
  }, [step, entryQuery, matches.length, speech.selection]);
  if (editingEntry && org && updateEntry) return <EditTransactionDialog key={editingEntry.id} entry={editingEntry} accounts={org.accounts} onSave={async entry => { await updateEntry(entry); setNotice("Transaction updated."); }} onClose={() => setEditingEntry(null)} />;
  if (importOpen && org) return <ReceiptImportDialog key={org.id} accounts={org.accounts} accountId={null} upload={upload} onClose={() => setImportOpen(false)} onImportTransactions={importTransactions ? (bankId, report) => importTransactions(org.id, bankId, report) : undefined} onCreate={async (entry) => { await addEntry(org.id, entry); }} />;
  return (
    <main className="flex min-h-svh items-start justify-center bg-background px-4 py-[10vh] text-foreground">
      <section
        aria-label="Command workspace"
        className="flex w-full max-w-[670px] flex-col overflow-hidden rounded-2xl border bg-popover shadow-xl dark:bg-[#262626]"
      >
        <header className="flex items-center gap-2 border-b px-4 py-3">
          {step !== "home" && (
            <Button
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={back}
              aria-label="Back to previous step"
            >
              <ArrowLeft />
            </Button>
          )}
          <div>
            <p className="text-xs text-muted-foreground">
              {org?.name ?? "B Counting"}
              {step !== "home" ? ` · Step ${history.length}` : ""}
            </p>
            <h1 ref={heading} className="text-sm font-medium" tabIndex={-1}>
              {field?.label ?? labels[step]}
            </h1>
          </div>
          {step !== "home" && (
            <Button
              variant="ghost"
              size="sm"
              className="ml-auto"
              disabled={busy}
              onClick={home}
            >
              Cancel
            </Button>
          )}
        </header>
        <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
          {speech.fallback}
        </div>
        {loading && (
          <p className="p-4" role="status" aria-live="off">
            Loading your books…
          </p>
        )}
        {error && (
          <p role="alert" aria-live="off" className="px-4 pt-3 text-sm text-destructive">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" aria-live="off" className="px-4 pt-3 text-sm text-muted-foreground">
            {notice}
          </p>
        )}
        {step === "settings" && <label className="flex gap-2 p-4"><Switch checked={readerOnly} onCheckedChange={checked => {
          setReaderOnly(checked);
          localStorage.setItem("b-counting-reader-only", String(checked));
        }} />Screen reader only</label>}
        {field ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!busy) submit();
            }}
            className="space-y-4 p-4"
          >
            <Label htmlFor="command-step-input">{field.label}</Label>
            <Input
              key={step}
              ref={input}
              id="command-step-input"
              type={field.type ?? "text"}
              inputMode={
                [
                  "amount",
                  "transferAmount",
                  "openingAmount",
                  "existingOpeningAmount",
                ].includes(step)
                  ? "decimal"
                  : undefined
              }
              value={value}
              onValueChange={setValue}
              required={!optionalField}
              maxLength={step === "period" || step === "reference" ? 80 : 200}
              aria-invalid={!!error}
              disabled={busy}
            />
            {step === "category" && (
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => {
                  setDraft((current) => ({ ...current, category: "" }));
                  go("reference");
                }}
              >
                Leave uncategorized
              </Button>
            )}
            {step === "reference" && (
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => {
                  setDraft((current) => ({ ...current, reference: "" }));
                  go(field.next);
                }}
              >
                {draft.kind === "income"
                  ? "Skip receipt number"
                  : "Skip voucher number"}
              </Button>
            )}
            <Button type="submit" disabled={busy}>
              {busy
                ? "Saving…"
                : step === "organization"
                  ? "Save organisation"
                  : "Continue"}
            </Button>
          </form>
        ) : step === "settings" ? (
          <div className="flex items-center justify-between gap-4 p-5">
            <div>
              <Label htmlFor="command-blind-mode">Blind mode</Label>
              <p id="blind-help" className="mt-2 text-sm text-muted-foreground">
                Start in guided commands. Open a workspace page for tables, reports, and settings.
              </p>
            </div>
            <Switch
              id="command-blind-mode"
              checked
              aria-describedby="blind-help"
              onCheckedChange={(checked) => {
                if (!checked) onDisable();
              }}
            />
          </div>
        ) : step === "openingReview" ? (
          <div className="space-y-4 p-4">
            <p>
              {accountName} · {opening.kind}
            </p>
            <p>
              Opening balance {money(opening.amount)} on {opening.date}.
            </p>
            <p className="text-sm text-muted-foreground">
              Opening balances do not count as income.
            </p>
            <Button
              disabled={busy}
              onClick={() => {
                if (org)
                  void task(
                    () =>
                      addAccount(
                        org.id,
                        accountName,
                        opening.kind,
                        opening.amount,
                        opening.date,
                      ),
                    "Account saved.",
                  );
              }}
            >
              Save account
            </Button>
          </div>
        ) : step === "existingOpeningReview" ? (
          <div className="space-y-4 p-4">
            <p>{accountLabel(existingOpening.accountId)}</p>
            <p>
              {existingOpening.amount === 0
                ? "Remove opening balance."
                : `Opening balance ${money(existingOpening.amount)} on ${existingOpening.date}.`}
            </p>
            <p className="text-sm text-muted-foreground">
              Opening balances do not count as income or expenses.
            </p>
            <Button
              disabled={busy}
              onClick={() => {
                if (org && setOpeningBalance)
                  void task(
                    () =>
                      setOpeningBalance(
                        org.id,
                        existingOpening.accountId,
                        existingOpening.amount,
                        existingOpening.amount === 0 ? "" : existingOpening.date,
                      ),
                    existingOpening.amount === 0
                      ? "Opening balance removed."
                      : "Opening balance saved.",
                  );
              }}
            >
              {existingOpening.amount === 0
                ? "Remove opening balance"
                : "Save opening balance"}
            </Button>
          </div>
        ) : step === "transferReview" ? (
          <div className="space-y-4 p-4">
            <p>
              From{" "}
              {
                org?.accounts.find(
                  (account) => account.id === transferDraft.fromAccountId,
                )?.name
              }{" "}
              to{" "}
              {
                org?.accounts.find(
                  (account) => account.id === transferDraft.toAccountId,
                )?.name
              }
            </p>
            <p>
              {money(transferDraft.amount)} · {transferDraft.date}
            </p>
            <p>
              {transferDraft.reference} · {transferDraft.description}
            </p>
            <p className="text-sm text-muted-foreground">
              Both sides save together. Income and expense totals stay
              unchanged.
            </p>
            <Button
              disabled={busy}
              onClick={() => {
                if (org && transfer)
                  void task(
                    () => transfer(org.id, transferDraft),
                    "Transfer saved.",
                  );
              }}
            >
              Save transfer
            </Button>
          </div>
        ) : step === "attachment" ? (
          <form
            className="space-y-4 p-4"
            onSubmit={(e) => {
              e.preventDefault();
              go("review");
            }}
          >
            <Label htmlFor="command-file">Image or PDF (optional)</Label>
            <Input
              ref={input}
              nativeInput
              id="command-file"
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
            <p className="text-sm text-muted-foreground">
              {file?.name ?? "No file selected."} Images are resized. PDFs use
              lossless compression when smaller.
            </p>
            <Button type="submit">
              {file ? "Continue with attachment" : "Skip attachment"}
            </Button>
          </form>
        ) : step === "review" ? (
          <div className="space-y-4 p-4">
            <dl className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-2 text-sm">
              {Object.entries({
                Type: draft.kind,
                Account: org?.accounts.find((a) => a.id === draft.accountId)
                  ?.name,
                Amount: money(draft.amount),
                Date: draft.date,
                Description: draft.description,
                Category: draft.category || "Uncategorized",
                "Receipt / voucher": draft.reference || "—",
                Member: draft.member || "—",
                Period: draft.period || "—",
                Attachment: file?.name ?? "None",
              }).map(([key, val]) => (
                <div key={key} className="contents">
                  <dt className="text-muted-foreground">{key}</dt>
                  <dd className="break-words">{val}</dd>
                </div>
              ))}
            </dl>
            <Button
              disabled={busy}
              onClick={() => {
                if (org)
                  void task(async () => {
                    const attachment = file ? await upload(file) : undefined;
                    await addEntry(org.id, { ...draft, attachment });
                  }, "Transaction saved.");
              }}
            >
              <Check />
              {busy ? "Compressing / saving…" : "Save transaction"}
            </Button>
          </div>
        ) : step === "entries" ? (
          <div className="space-y-2 p-4">
            <Label htmlFor="transaction-filter">Filter recent transactions</Label>
            <Input nativeInput id="transaction-filter" autoFocus className="w-full rounded border p-2" role="combobox"
              aria-expanded="true" aria-controls="recent-results" aria-describedby="filter-help"
              aria-activedescendant={choices.length ? "recent-row-" + activeRow : undefined}
              value={entryQuery} onChange={e => { setEntryQuery(e.target.value); setSelectedEntryId(null); setRowIndex(0); }}
              onKeyDown={e => {
                const current = activeRow;
                if (!choices.length || e.nativeEvent.isComposing || e.altKey || e.metaKey || e.ctrlKey) return;
                if (e.key === "Enter") { e.preventDefault(); choices[current].run(); }
                if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
                e.preventDefault();
                const next = Math.max(0, Math.min(choices.length - 1, current + (e.key === "ArrowDown" ? 1 : -1)));
                setRowIndex(next);
                setSelectedEntryId(null);
                document.getElementById("recent-row-" + next)?.scrollIntoView?.({ block: "nearest" });
                speech.selection(`${choices[next].label}. ${next + 1} of ${choices.length}.`, { deduplicate: false });
              }} />
            <p id="filter-help">Filter by Type&gt;Expense or combine filters with | Account&gt;Bank. Use Up and Down to browse, Enter for details.</p>
            <p>{choices.length ? `${choices.length} matching transactions` : "No matching transactions."}</p>
            <ul id="recent-results" role="listbox" aria-label="Recent transactions" className="max-h-80 overflow-y-auto">
              {choices.map((item, index) => <li role="option" id={"recent-row-" + index} key={item.id}
                aria-selected={index === activeRow} className="cursor-pointer rounded px-2 py-1 aria-selected:bg-accent"
                onPointerMove={() => { if (index !== activeRow) { setSelectedEntryId(null); setRowIndex(index); speech.selection(`${item.label}. ${index + 1} of ${choices.length}.`); } }}
                onClick={() => { setRowIndex(index); item.run(); }}>{item.label}</li>)}
            </ul>
          </div>
        ) : (
          <Command
            key={step}
            items={choices}
            onItemHighlighted={(item) => {
              if (!item || busy) return;
              const selected = item as Choice;
              const index = choices.findIndex((choice) => choice.id === selected.id);
              speech.selection(`${selected.label}. ${index + 1} of ${choices.length}.`);
            }}
            itemToStringValue={(c) => (c as Choice).label}
          >
            <CommandInput
              aria-label="Search commands"
              placeholder={
                step === "home"
                  ? "Search commands, organisations and accounts…"
                  : "Type to filter…"
              }
              disabled={busy}
            />
            <CommandPanel className="rounded-none">

              <AutocompleteEmpty className="p-5">
                No matching commands.
              </AutocompleteEmpty>
              <CommandList
                aria-label={labels[step] ?? "Commands"}
                className="max-h-[350px] overflow-y-auto"
              >
                {(c: Choice) => (
                  <CommandItem
                    value={c}
                    key={c.id}
                    disabled={busy}
                    onClick={c.run}
                    className="gap-3 rounded-sm px-3 py-2 data-highlighted:bg-[#dce9e5]! dark:data-highlighted:bg-[#374e49]!"
                  >
                    <c.icon className="size-4 shrink-0" />
                    <span>
                      <span className="block text-sm">{c.label}</span>
                      {c.description && (
                        <span className="mt-1 block text-xs text-muted-foreground">
                          {c.description}
                        </span>
                      )}
                    </span>
                  </CommandItem>
                )}
              </CommandList>
            </CommandPanel>
          </Command>
        )}
        {narration && <ReadingControls sharedClient={speech.client} text={narration} label={step === "entries" ? "Read results summary" : step === "entryDetails" ? "Read transaction" : "Read review"} />}
        {step === "home" && <details className="border-t px-4 py-2"><summary>Keyboard help</summary>
          <p>Type to find a command. Use Up and Down to browse, Enter to select, Tab to reach other controls, and Escape to go back. Open Ledger for table filters and sorting, Summary for balances, or Members for membership records.</p></details>}
        <CommandFooter className="justify-start gap-4 px-4 text-xs">
          <span>
            <Kbd>↑</Kbd> <Kbd>↓</Kbd> {step === "entryDetails" ? "Read details" : "Navigate"}
          </span>
          <span>
            <Kbd>Enter</Kbd> {step === "entries" ? "Open details" : step === "entryDetails" ? "Repeat / Download" : "Select / Continue"}
          </span>
          {step !== "home" && (
            <span>
              <Kbd>Esc</Kbd> Back
            </span>
          )}
        </CommandFooter>
      </section>
    </main>
  );
}
