import { isAccountingDate, summarize, type Entry, type Organization } from "./workspace";

export function spokenMoney(cents: number) {
  const whole = Math.floor(Math.abs(cents) / 100);
  const fraction = Math.abs(cents) % 100;
  const amount = `${whole.toLocaleString("en-LK")} Sri Lankan rupee${whole === 1 ? "" : "s"}`;
  return (cents < 0 ? "minus " : "") + amount + (fraction ? ` and ${fraction} cent${fraction === 1 ? "" : "s"}` : "");
}

export function spokenDate(value: string) {
  return isAccountingDate(value)
    ? new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "UTC" }).format(new Date(value + "T00:00:00Z"))
    : "Date not recorded";
}

export function describeEntry(entry: Omit<Entry, "id">, org: Organization) {
  const account = org.accounts.find(item => item.id === entry.accountId)?.name ?? "unknown account";
  const kind = { opening: "Opening balance", income: "Income", expense: "Expense", "transfer-in": "Incoming transfer", "transfer-out": "Outgoing transfer" }[entry.kind];
  return [spokenDate(entry.date), `${kind} of ${spokenMoney(entry.amount)} in ${account}`, entry.description,
    entry.category && `Category, ${entry.category}`, entry.member && `Member, ${entry.member}`,
    entry.period && `Period, ${entry.period}`].filter(Boolean).join(". ") + ".";
}

export function describeResults(org: Organization, entries: Entry[], query: string) {
  const scope = [org.name, query.trim() && `Filter: ${query.trim().split("|").map(term => term.trim().replace(">", ", ")).join("; ")}`, org.entriesTruncated && "Loaded recent movements only"].filter(Boolean).join(". ");
  if (!entries.length) return `${scope}. No transactions match. Change or clear the filter.`;
  const totals = summarize(entries);
  const transfers = new Map<string, number>();
  for (const e of entries) {
    if (e.kind === "transfer-in" || e.kind === "transfer-out") transfers.set(e.transferId || e.id, e.amount);
  }
  const openings = entries.filter(e => e.kind === "opening");
  return [scope, `${entries.length} matching ledger movement${entries.length === 1 ? "" : "s"}`,
    `Income ${spokenMoney(totals.income)}`, `Expenses ${spokenMoney(totals.expense)}`,
    transfers.size && `${transfers.size} transfer${transfers.size === 1 ? "" : "s"} totalling ${spokenMoney([...transfers.values()].reduce((sum, amount) => sum + amount, 0))}`,
    openings.length && `Opening balances ${spokenMoney(summarize(openings).balance)}`].filter(Boolean).join(". ") + ".";
}
