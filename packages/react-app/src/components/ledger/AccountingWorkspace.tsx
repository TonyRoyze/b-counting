import { ReadingControls } from "../accounting/ReadingControls";
import { describeResults, spokenMoney } from "../accounting/narration";
import { downloadAttachment } from "../accounting/attachments";
import { useState } from "react";
import { FilterTable } from "./FilterTable";
import { TransactionFilters } from "./TransactionFilters";
import { emptyRowFilters, matchesRowFilters } from "../accounting/transactionFilters";
import {
  ArrowDownLeft,
  ArrowUpRight,
  ArrowRightLeft,
  Plus,
  Search,
} from "lucide-react";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Badge } from "../ui/badge";
import {
  Empty,
  EmptyHeader,
  EmptyTitle,
  EmptyDescription,
  EmptyMedia,
} from "../ui/empty";
import {
  accountBalance,
  accountOpeningBalance,
  summarize,
  signedAmount,
  money,
  type Organization,
  type Entry,
} from "../accounting/workspace";
import { views, type WorkspaceView } from "../sidebar/OrganizationNavigation";

export function AccountingWorkspace({
  blindMode = false,
  organization,
  accountId,
  view,
  onNewEntry,
  onImport,
  onAddAccount,
  onTransfer,
  onOpeningBalance,
  onEditEntry,
  onDeleteEntry,
}: {
  blindMode?: boolean;
  onEditEntry?: (entry: Entry) => void;
  onDeleteEntry?: (entry: Entry) => void;
  organization: Organization;
  accountId: string | null;
  view: WorkspaceView;
  onNewEntry: () => void;
  onImport: () => void;
  onTransfer?: () => void;
  onOpeningBalance?: (accountId: string) => void;
  onAddAccount: () => void;
}) {
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState(emptyRowFilters);
  const account = organization.accounts.find((item) => item.id === accountId);
  const accountOpening = account
    ? accountOpeningBalance(organization, account.id)
    : null;
  const entries = organization.entries.filter(
    (entry) => !accountId || entry.accountId === accountId,
  );
  const visible = entries.filter(
    (entry) =>
      (view !== "uncategorized" || !entry.category) && matchesRowFilters(entry, filters) &&
      `${entry.description} ${entry.category} ${entry.date || "Date not set"} ${entry.reference} ${entry.member} ${entry.period}`
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  const totals =
    (account ? account.totals : organization.totals) ?? summarize(entries);
  const { income, expense } = totals;
  const valueFor = (entry: Entry, column: string) => { const values: Record<string, string> = { date: entry.date, reference: entry.reference, type: entry.kind, description: entry.description, member: `${entry.member} ${entry.period}`, account: organization.accounts.find(account => account.id === entry.accountId)?.name ?? "", category: entry.category, attachment: entry.attachment?.name ?? "" }; return values[column] ?? ""; };
  const ordered = [...visible].sort((a, b) => b.date.localeCompare(a.date));
  const activeFilterCount = filters.types.length + filters.accounts.length + filters.categories.length + [filters.from, filters.to, filters.min, filters.max, filters.member, filters.reference].filter(Boolean).length + (filters.attachments === "all" ? 0 : 1);
  const columns = [
    { id: "date", label: "Date", render: (entry: Entry) => entry.date || "Date not set" },
    { id: "reference", label: "Receipt / Voucher", render: (entry: Entry) => entry.reference || "Not assigned" },
    { id: "type", label: "Type", render: (entry: Entry) => ({ income: "Income", expense: "Expense", opening: "Opening balance", "transfer-in": "Transfer in", "transfer-out": "Transfer out" })[entry.kind] },
    { id: "description", label: "Description", render: (entry: Entry) => <span className="block max-w-64 truncate font-medium" title={entry.description}>{entry.description}</span> },
    { id: "member", label: "Member / Period", render: (entry: Entry) => [entry.member, entry.period].filter(Boolean).join(" · ") },
    { id: "attachment", label: "Attachment", render: (entry: Entry) => entry.attachment ? <Button variant="link" size="sm" onClick={async () => { try { await downloadAttachment(entry.attachment!); setError(""); } catch { setError("Could not download attachment. Try again."); } }}>{entry.attachment.name}</Button> : null },
    { id: "account", label: "Account", render: (entry: Entry) => organization.accounts.find(account => account.id === entry.accountId)?.name },
    { id: "category", label: "Category", render: (entry: Entry) => <Badge variant="secondary">{entry.category || "Uncategorized"}</Badge> },
    { id: "amount", label: "Amount", render: (entry: Entry) => <span className={`tabular-nums ${signedAmount(entry) > 0 ? "text-success-foreground" : ""}`}>{signedAmount(entry) >= 0 ? "+" : "−"}{money(Math.abs(signedAmount(entry)))}</span> },
  ];
  const Icon = account ? views.ledger.icon : views[view].icon;
  return (
    <div className="min-w-0 flex-1">
      <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="mb-2 text-[10px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
            Your workspace
          </p>
          <h2 className="text-2xl font-semibold tracking-tight">
            {account?.name ??
              (view === "ledger" ? "All transactions" : views[view].title)}
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            {account
              ? `Income and expenses for your ${account.kind} account.`
              : views[view].description}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {account && onOpeningBalance && (
            <Button variant="outline" onClick={() => onOpeningBalance(account.id)}>
              {accountOpening ? "Edit opening balance" : "Set opening balance"}
            </Button>
          )}
          {!!organization.accounts.length && <Button variant="outline" onClick={onImport}>Import with AI</Button>}
          {organization.accounts.length >= 2 && onTransfer && (
            <Button variant="outline" onClick={onTransfer}>
              <ArrowRightLeft />
              Transfer
            </Button>
          )}
          <Button
            onClick={organization.accounts.length ? onNewEntry : onAddAccount}
          >
            <Plus />
            {organization.accounts.length
              ? "New transaction"
              : "Add your first account"}
          </Button>
        </div>
      </div>
      <div className="mb-8 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: "Balance",
            value: totals.balance,
            icon: views.summary.icon,
            color: "text-foreground",
          },
          {
            label: "Income",
            value: income,
            icon: ArrowDownLeft,
            color: "text-success-foreground",
          },
          {
            label: "Expenses",
            value: expense,
            icon: ArrowUpRight,
            color: "text-foreground",
          },
          {
            label: "Net income",
            value: income - expense,
            icon: views.summary.icon,
            color:
              income - expense < 0 ? "text-destructive" : "text-foreground",
          },
        ].map((stat) => (
          <div key={stat.label} className="rounded-xl border bg-card p-4">
            <div className="mb-4 flex items-center justify-between text-xs text-muted-foreground">
              <span>{stat.label}</span>
              <stat.icon className="size-3.5" />
            </div>
            <p
              className={`text-xl font-medium tracking-tight tabular-nums ${stat.color}`}
            >
              {money(stat.value)}
            </p>
            <p className="mt-1 text-[10px] text-muted-foreground">
              All time · LKR
            </p>
          </div>
        ))}
      </div>
      <p className="mb-5 text-xs text-muted-foreground">
        Income and expenses exclude opening balances and transfers.
      </p>
      {organization.entriesTruncated && (
        <p role="status" className="mb-4 text-sm text-muted-foreground">
          Showing the latest {organization.entries.length} ledger movements.
          Balances and totals include the full history.
        </p>
      )}
      {blindMode && <ReadingControls label={view === "summary" ? "Read account summary" : "Read filtered ledger summary"} text={view === "summary"
        ? [organization.name, `Balance ${spokenMoney(totals.balance)}. Income ${spokenMoney(income)}. Expenses ${spokenMoney(expense)}.`, ...organization.accounts.map(item => `${item.name}, ${spokenMoney(accountBalance(organization, item.id))}.`)].join(" ")
        : describeResults(organization, visible, [account?.name, view === "uncategorized" && "Uncategorized", search,
          ...filters.types, ...filters.accounts.map(id => organization.accounts.find(item => item.id === id)?.name),
          ...filters.categories.map(name => name || "uncategorized"), filters.from && "from " + filters.from, filters.to && "through " + filters.to,
          filters.min && "minimum " + filters.min, filters.max && "maximum " + filters.max, filters.member && "member " + filters.member,
          filters.reference && "reference " + filters.reference, filters.attachments !== "all" && filters.attachments + " attachment"].filter(Boolean).join(", "))} />}
      {view === "summary" ? (
        <section
          aria-label="Account balances"
          className="rounded-xl border bg-card p-5"
        >
          <h3 className="mb-5 text-sm font-medium">Balances by account</h3>
          {organization.accounts.length === 0 && (
            <p className="text-sm text-muted-foreground">No accounts yet.</p>
          )}
          {organization.accounts.map((item) => {
            const opening = accountOpeningBalance(organization, item.id);
            return (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 border-b py-4 text-sm last:border-0"
              >
                <div>
                  <span>{item.name}</span>
                  <p className="text-xs text-muted-foreground">
                    {opening
                      ? `Opening balance ${money(opening.amount)} on ${opening.date}`
                      : "No opening balance set"}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  {onOpeningBalance && (
                    <Button
                      size="sm"
                      variant="outline"
                      aria-label={`${opening ? "Edit" : "Set"} opening balance for ${item.name}`}
                      onClick={() => onOpeningBalance(item.id)}
                    >
                      {opening ? "Edit opening balance" : "Set opening balance"}
                    </Button>
                  )}
                  <span className="tabular-nums">
                    {money(accountBalance(organization, item.id))}
                  </span>
                </div>
              </div>
            );
          })}
        </section>
      ) : (
        <section
          aria-label="Transactions"
          className="overflow-hidden rounded-xl border bg-card"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-medium">
                {view === "uncategorized" ? "Needs a category" : "Transactions"}
              </h3>
              {(activeFilterCount > 0 || search) && <Button size="sm" variant="ghost" onClick={() => { setFilters(emptyRowFilters()); setSearch(""); }}>Clear filters</Button>}
            </div>
            <div className="relative w-full sm:w-52">
              <Search className="pointer-events-none absolute left-2.5 top-2 z-10 size-3.5 text-muted-foreground" />
              <Input
                size="sm"
                type="search"
                aria-label="Search transactions"
                placeholder="Search transactions…"
                value={search}
                onValueChange={setSearch}
                className="pl-5"
              />
            </div>
          </div>
          <FilterTable tableId="transactions" rows={ordered} totalRows={entries.length}
            controls={<TransactionFilters amountMax={entries.reduce((max, entry) => Math.max(max, Math.abs(entry.amount)), 0)} filters={filters} onChange={setFilters} organization={organization} />} getId={entry => entry.id} columns={[
            ...columns.map(column => ({
              ...column, numeric: column.id === "amount", facet: ["type", "account", "category"].includes(column.id),
              value: (entry: Entry) => column.id === "amount" ? signedAmount(entry) : valueFor(entry, column.id),
            })),
            ...((onEditEntry || onDeleteEntry) ? [{ id: "actions", label: "Actions", render: (entry: Entry) => <div className="flex gap-1">
              {onEditEntry && <Button size="sm" variant="ghost" aria-label={`Edit ${entry.description}${entry.member ? ` · ${entry.member}` : ""}`} onClick={() => onEditEntry(entry)}>Edit</Button>}
              {onDeleteEntry && <Button size="sm" variant="ghost" className="text-destructive" aria-label={`Delete ${entry.description}${entry.member ? ` · ${entry.member}` : ""}`} onClick={() => onDeleteEntry(entry)}>Delete</Button>}
            </div> }] : []),
          ]} />
          {visible.length === 0 && (
            <Empty size="compact" className="min-h-72">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Icon />
                </EmptyMedia>
                <EmptyTitle>
                  {search || activeFilterCount > 0
                    ? "No matching transactions"
                    : view === "uncategorized"
                      ? "Everything in its place"
                      : "A clean page for your books"}
                </EmptyTitle>
                <EmptyDescription>
                  {search || activeFilterCount > 0
                    ? "Try another description, category, or date."
                    : view === "uncategorized"
                      ? "There are no entries waiting for a category."
                      : "Add your first income or expense to get started."}
                </EmptyDescription>
              </EmptyHeader>
              {!search && activeFilterCount === 0 && view === "ledger" && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={
                    organization.accounts.length ? onNewEntry : onAddAccount
                  }
                >
                  <Plus />
                  {organization.accounts.length
                    ? "Add a transaction"
                    : "Create an account"}
                </Button>
              )}
            </Empty>
          )}
        </section>
      )}
      {error && <p role="alert">{error}</p>}
      <p className="mt-4 text-[11px] text-muted-foreground">
        Saved to Convex · Showing up to 1,000 recent transactions per
        organisation. Sign in with the same account on your other devices.
      </p>
    </div>
  );
}
