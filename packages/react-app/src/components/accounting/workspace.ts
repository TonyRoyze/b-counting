import {
  parseMoney,
  summarize,
  type MovementKind,
} from "@b-counting/accounting";
export {
  isAccountingDate,
  signedAmount,
  summarize,
} from "@b-counting/accounting";
export interface Totals {
  balance: number;
  income: number;
  expense: number;
}
export interface OpeningBalance {
  entryId: string;
  amount: number;
  date: string;
}
export interface Account {
  id: string;
  name: string;
  kind: "cash" | "bank";
  totals?: Totals;
  openingBalance?: OpeningBalance | null;
}
export interface Entry {
  id: string;
  accountId: string;
  kind: MovementKind;
  transferId?: string;
  amount: number;
  description: string;
  date: string;
  category: string;
  reference: string;
  member: string;
  period: string;
  attachment?: {
    storageId: string;
    name: string;
    type: string;
    compressed: boolean;
    url?: string | null;
  };
}
export interface Organization {
  id: string;
  name: string;
  accounts: Account[];
  entries: Entry[];
  totals?: Totals;
  entryCount?: number;
  entriesTruncated?: boolean;
}
export const initialOrganizations: Organization[] = [
  {
    id: "personal",
    name: "My organization",
    accounts: [
      { id: "cash", name: "Cash", kind: "cash" },
      { id: "bank", name: "Bank", kind: "bank" },
    ],
    entries: [],
  },
];
export function money(cents: number) {
  return new Intl.NumberFormat("en-LK", {
    style: "currency",
    currency: "LKR",
  }).format(cents / 100);
}
export function balance(entries: Entry[]) {
  return summarize(entries).balance;
}
export function parseAmount(value: string): number | null {
  const amount = parseMoney(value);
  return amount !== null && amount > 0 ? amount : null;
}
export function openingAmount(value: string) {
  return value.trim() ? parseMoney(value, true) : 0;
}
export interface TransferInput {
  fromAccountId: string;
  toAccountId: string;
  amount: number;
  date: string;
  reference: string;
  description: string;
}
export function accountBalance(organization: Organization, accountId: string) {
  return (
    organization.accounts.find((account) => account.id === accountId)?.totals
      ?.balance ??
    balance(
      organization.entries.filter((entry) => entry.accountId === accountId),
    )
  );
}
export function accountOpeningBalance(
  organization: Organization,
  accountId: string,
): OpeningBalance | null {
  const account = organization.accounts.find((item) => item.id === accountId);
  if (account && account.openingBalance !== undefined)
    return account.openingBalance;
  const entry = organization.entries.find(
    (item) => item.accountId === accountId && item.kind === "opening",
  );
  return entry
    ? { entryId: entry.id, amount: entry.amount, date: entry.date }
    : null;
}
export function organizationBalance(organization: Organization) {
  return organization.totals?.balance ?? balance(organization.entries);
}
