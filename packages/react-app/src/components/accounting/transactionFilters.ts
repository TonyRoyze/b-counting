import { parseMoney } from "@b-counting/accounting";
import { parseAmount, type Entry, type Account } from "./workspace";

export type RowFilters = { types: string[]; accounts: string[]; categories: string[]; from: string; to: string; min: string; max: string; member: string; reference: string; attachments: string };
export const emptyRowFilters = (): RowFilters => ({ types: [], accounts: [], categories: [], from: "", to: "", min: "", max: "", member: "", reference: "", attachments: "all" });
const contains = (value: string, query: string) => value.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase());
export function matchesRowFilters(entry: Entry, filters: RowFilters) {
  const min = filters.min ? parseMoney(filters.min) : null, max = filters.max ? parseMoney(filters.max) : null;
  return (!filters.types.length || filters.types.includes(entry.kind)) &&
    (!filters.accounts.length || filters.accounts.includes(entry.accountId)) &&
    (!filters.categories.length || filters.categories.includes(entry.category)) &&
    (!filters.from || (!!entry.date && entry.date >= filters.from)) && (!filters.to || (!!entry.date && entry.date <= filters.to)) &&
    (!filters.min || (min !== null && Math.abs(entry.amount) >= min)) && (!filters.max || (max !== null && Math.abs(entry.amount) <= max)) &&
    contains(entry.member, filters.member) && contains(entry.reference, filters.reference) &&
    (filters.attachments === "all" || (filters.attachments === "with" ? !!entry.attachment : !entry.attachment));
}
export function matchesPipeFilter(entry: Entry, query: string, accounts: Account[]) {
  return query.split("|").every(term => {
    const separator = term.indexOf(">");
    if (separator < 0) return contains(`${entry.description} ${entry.member} ${entry.reference} ${entry.category} ${entry.date} ${entry.kind} ${accounts.find(account => account.id === entry.accountId)?.name ?? ""}`, term);
    const field = term.slice(0, separator).trim().toLowerCase();
    const value = term.slice(separator + 1).trim();
    if (!value) return false;
    const candidates: Record<string, string> = { type: entry.kind, account: accounts.find(account => account.id === entry.accountId)?.name ?? "", category: entry.category, member: entry.member, reference: entry.reference, description: entry.description, date: entry.date };
    if (field === "amount") {
      const range = value.split("-");
      const lower = parseAmount(range[0].trim());
      const upper = range.length === 2 ? parseAmount(range[1].trim()) : lower;
      return range.length <= 2 && lower !== null && upper !== null && Math.abs(entry.amount) >= lower && Math.abs(entry.amount) <= upper;
    }
    if (field === "type") return value.split(",").some(type => entry.kind === type.trim().toLowerCase());
    if (!Object.hasOwn(candidates, field)) return false;
    return value.split(",").some(option => !!option.trim() && contains(candidates[field], option));
  });
}
