import { parseMoney, isAccountingDate } from "@b-counting/accounting";

export type ParsedBankSms = {
  kind: "income" | "expense";
  amount: number;
  date: string;
  description: string;
};

export function parseBankSms(message: string): ParsedBankSms {
  if (message.length > 2_000)
    throw new Error("SMS is too long to parse");

  const isDebit = /\b(?:debited|debit(?!\s+card\b))\b/i.test(message);
  const isCredit = /\b(?:credited|credit(?!\s+card\b))\b/i.test(message);
  if (!isDebit && !isCredit)
    throw new Error("SMS is not a supported bank debit or credit alert");
  if (isDebit && isCredit)
    throw new Error("SMS is ambiguous between debit and credit");
  const kind: "income" | "expense" = isCredit ? "income" : "expense";

  const beforeBalance = message.split(/\b(?:Avl|Avail(?:able)?)\s*Bal\b/i)[0] ?? message;
  const amountMatch = /\b(?:LKR|Rs)\.?\s*([\d,]+\.\d{2})\b/i.exec(beforeBalance);
  if (!amountMatch) throw new Error("Could not find an LKR amount in the SMS");
  const amount = parseMoney(amountMatch[1].replaceAll(",", ""));
  if (amount === null || amount <= 0) throw new Error("SMS amount is invalid");

  let date: string | null = null;
  let dateStart = -1;
  const iso = /\b(20\d{2})-(\d{2})-(\d{2})(?:\s+\d{1,2}:\d{2}(?::\d{2})?)?\b/.exec(message);
  const numeric = /\b(\d{1,2})\/(\d{1,2})\/(20\d{2})(?:\s+\d{1,2}:\d{2}(?::\d{2})?(?:\s*(?:AM|PM))?)?\b/i.exec(message);
  const named = /\b(?:on\s+)?(\d{1,2})[\s-]+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*[\s-]+(20\d{2})(?:\s+\d{1,2}:\d{2}(?::\d{2})?(?:\s*(?:AM|PM))?)?\b/i.exec(message);
  if (iso) {
    date = `${iso[1]}-${iso[2]}-${iso[3]}`;
    dateStart = iso.index;
  } else if (numeric) {
    date = `${numeric[3]}-${numeric[2].padStart(2, "0")}-${numeric[1].padStart(2, "0")}`;
    dateStart = numeric.index;
  } else if (named) {
    const month = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"].indexOf(named[2].slice(0, 3).toLowerCase()) + 1;
    date = `${named[3]}-${String(month).padStart(2, "0")}-${named[1].padStart(2, "0")}`;
    dateStart = named.index;
  }
  if (!date || !isAccountingDate(date)) throw new Error("Could not find a supported transaction date in the SMS");

  const afterDate = message.slice(dateStart).match(
    /\b(?:at|from|by)\s+([\s\S]+?)(?=\.?\s*(?:Avl\s*Bal|Avail(?:able)?\s*Bal|Bal(?:ance)?[:\s]|Call\s|LK\.)|$)/i,
  );
  const between = amountMatch.index! < dateStart
    ? message
        .slice(amountMatch.index! + amountMatch[0].length, dateStart)
        .replace(/\b(?:done|on)\s*$/i, "")
        .replace(/\s+/g, " ")
        .trim()
    : "";
  const asMatch = between.match(/\bas\s+(.+)$/i);
  const boilerplate = /^(?:(?:has\s+been\s+)?(?:credited|debited)(?:\s+(?:to|from))?(?:\s+(?:your\s+)?(?:a\/c|ac|account|card)\s*\S*)?)$/i;
  const rawDescription =
    afterDate?.[1] ??
    asMatch?.[1] ??
    (between && !boilerplate.test(between) ? between : "");
  const description =
    rawDescription.replace(/\s+/g, " ").trim().replace(/[.\s]+$/, "") ||
    (kind === "income" ? "Bank credit" : "Bank debit");

  return { kind, amount, date, description: description.slice(0, 500) };
}

export function parseBankDebit(message: string) {
  const parsed = parseBankSms(message);
  if (parsed.kind !== "expense")
    throw new Error("SMS is not a supported debit alert");
  return { amount: parsed.amount, date: parsed.date, description: parsed.description };
}
