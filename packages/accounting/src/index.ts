export type MovementKind =
  "income" | "expense" | "opening" | "transfer-in" | "transfer-out";
export interface Movement {
  kind: MovementKind;
  amount: number;
}
export function parseMoney(value: string, signed = false): number | null {
  const input = value.trim();
  if (!(signed ? /^-?\d+(\.\d{1,2})?$/ : /^\d+(\.\d{1,2})?$/).test(input))
    return null;
  const negative = input.startsWith("-");
  const [whole, decimals = ""] = input.replace(/^-/, "").split(".");
  const amount = Number(whole) * 100 + Number(decimals.padEnd(2, "0"));
  if (!Number.isSafeInteger(amount)) return null;
  return negative && amount ? -amount : amount;
}
export function isAccountingDate(value: string): boolean {
  return (
    /^[1-9]\d{3}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(`${value}T00:00:00Z`)) &&
    new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value
  );
}
export function signedAmount(entry: Movement) {
  if (!Number.isSafeInteger(entry.amount))
    throw new Error("Amounts must be integer minor units");
  return entry.kind === "expense" || entry.kind === "transfer-out"
    ? -entry.amount
    : entry.amount;
}
export function addMoney(left: number, right: number) {
  const result = left + right;
  if (
    !Number.isSafeInteger(left) ||
    !Number.isSafeInteger(right) ||
    !Number.isSafeInteger(result)
  )
    throw new Error("Amount exceeds the supported accounting range");
  return result;
}
export function summarize(entries: readonly Movement[]) {
  let balance = 0,
    income = 0,
    expense = 0;
  for (const entry of entries) {
    balance = addMoney(balance, signedAmount(entry));
    if (entry.kind === "income") income = addMoney(income, entry.amount);
    if (entry.kind === "expense") expense = addMoney(expense, entry.amount);
  }
  return { balance, income, expense, net: addMoney(income, -expense) };
}
