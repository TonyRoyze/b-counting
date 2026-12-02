/// <reference types="vite/client" />
import { expect, test } from "vitest";
import { convexTest } from "convex-test";
import aggregateTest from "@convex-dev/aggregate/test";
import schema from "./schema";
import { api } from "./_generated/api";
import { registerAuth, signedIn } from "../tests/convexAuth";
const modules = import.meta.glob("./**/*.ts");
async function setup() {
  const root = convexTest(schema, modules); registerAuth(root); aggregateTest.register(root);
  const { client } = await signedIn(root), other = (await signedIn(root)).client;
  const organizationId = await client.mutation(api.accounting.createOrganization, { name: "Club" });
  const cash = await client.mutation(api.accounting.createAccount, { organizationId, name: "Cash", kind: "cash" });
  const bank = await client.mutation(api.accounting.createAccount, { organizationId, name: "Bank", kind: "bank" });
  return { root, client, other, organizationId, cash, bank };
}
const fields = { kind: "income" as const, amount: 10000, date: "2026-11-19", reference: "R1", description: "Fees", category: "", member: "", period: "" };
test("editing type, account and amount and deleting a row keep aggregates and counts correct", async () => {
  const { client, other, organizationId, cash, bank } = await setup();
  const entryId = await client.mutation(api.accounting.createEntry, { organizationId, accountId: cash, ...fields });
  const patch = { ...fields, entryId, accountId: cash, amount: 20000 };
  await expect(other.mutation(api.accounting.updateEntry, patch)).rejects.toThrow("Organization not found");
  await expect(other.mutation(api.accounting.deleteEntry, { entryId })).rejects.toThrow("Organization not found");
  await client.mutation(api.accounting.updateEntry, patch);
  expect((await client.query(api.accounting.list, {}))[0].totals).toEqual({ balance: 20000, income: 20000, expense: 0 });
  await client.mutation(api.accounting.updateEntry, { ...patch, accountId: bank, kind: "expense", amount: 3000, reference: "" });
  let org = (await client.query(api.accounting.list, {}))[0];
  expect(org.entryCount).toBe(1); expect(org.totals).toEqual({ balance: -3000, income: 0, expense: 3000 });
  expect(org.entries[0].reference).toBe("");
  expect(org.accounts.find(account => account._id === cash)!.totals.balance).toBe(0);
  expect(org.accounts.find(account => account._id === bank)!.totals.balance).toBe(-3000);
  await client.mutation(api.accounting.deleteEntry, { entryId });
  org = (await client.query(api.accounting.list, {}))[0];
  expect(org.entryCount).toBe(0); expect(org.totals).toEqual({ balance: 0, income: 0, expense: 0 });
});
test("imports retain blanks and source identity on edit and reject duplicate references", async () => {
  const { client, organizationId, bank } = await setup();
  const records = [{ ...fields, date: "", reference: "", sourceCell: "Sheet!G1" }];
  await client.mutation(api.accounting.importTransactions, { organizationId, accountId: bank, source: "test-workbook", records });
  const original = (await client.query(api.accounting.list, {}))[0].entries[0];
  const patch = { ...fields, date: "", reference: "", entryId: original._id, accountId: bank, description: "Corrected fee" };
  await client.mutation(api.accounting.updateEntry, patch);
  let edited = (await client.query(api.accounting.list, {}))[0].entries[0];
  expect(edited).toMatchObject({ date: "", reference: "", importKey: original.importKey, description: "Corrected fee" });
  expect(await client.mutation(api.accounting.importTransactions, { organizationId, accountId: bank, source: "test-workbook", records })).toEqual({ inserted: 0, skipped: 1 });
  await client.mutation(api.accounting.createEntry, { organizationId, accountId: bank, ...fields });
  await expect(client.mutation(api.accounting.updateEntry, { ...patch, reference: "R1" })).rejects.toThrow("already exists");
  await expect(client.mutation(api.accounting.updateEntry, { ...patch, category: "Membership fees" })).rejects.toThrow("member and period");
});
test("a transfer edit or delete applies to both movements atomically", async () => {
  const { root, client, organizationId, cash, bank } = await setup();
  const transferId = await client.mutation(api.accounting.createTransfer, { organizationId, fromAccountId: cash, toAccountId: bank, amount: 10000, date: fields.date, reference: "T1", description: "Deposit" });
  const org = (await client.query(api.accounting.list, {}))[0], row = org.entries.find(entry => entry.kind === "transfer-in")!;
  const patch = { ...fields, accountId: bank, entryId: row._id, kind: "transfer-in" as const, amount: 20000, reference: "T2" };
  await client.mutation(api.accounting.updateEntry, patch);
  let edited = (await client.query(api.accounting.list, {}))[0];
  expect(edited.entryCount).toBe(2); expect(edited.totals).toEqual({ balance: 0, income: 0, expense: 0 });
  expect(edited.entries.every(entry => entry.amount === 20000 && entry.reference === "T2")).toBe(true);
  expect(edited.accounts.find(account => account._id === cash)!.totals.balance).toBe(-20000);
  expect((await root.run(ctx => ctx.db.get(transferId)))!.amount).toBe(20000);
  await client.mutation(api.accounting.createEntry, { organizationId, accountId: cash, ...fields, reference: "CONFLICT" });
  await expect(client.mutation(api.accounting.updateEntry, { ...patch, reference: "CONFLICT" })).rejects.toThrow("already exists");
  expect((await client.query(api.accounting.list, {}))[0].entries.filter(entry => entry.transferId === transferId).every(entry => entry.reference === "T2")).toBe(true);
  await client.mutation(api.accounting.deleteEntry, { entryId: row._id });
  edited = (await client.query(api.accounting.list, {}))[0];
  expect(edited.entryCount).toBe(1); expect(edited.totals.balance).toBe(10000);
  expect(await root.run(ctx => ctx.db.get(transferId))).toBeNull();
});
test("opening balance edits work and overflow checks use final totals", async () => {
  const { client, organizationId, cash } = await setup();
  const bank = await client.mutation(api.accounting.createAccount, { organizationId, name: "Maximum", kind: "bank", openingBalance: Number.MAX_SAFE_INTEGER, openingDate: fields.date });
  let org = (await client.query(api.accounting.list, {}))[0];
  const opening = org.entries.find(entry => entry.kind === "opening")!;
  await expect(client.mutation(api.accounting.updateEntry, { ...fields, entryId: opening._id, accountId: cash, kind: "opening", amount: -100 })).rejects.toThrow("retain");
  const expense = await client.mutation(api.accounting.createEntry, { ...fields, organizationId, accountId: bank, kind: "expense", amount: 1 });
  await client.mutation(api.accounting.createEntry, { ...fields, reference: "R2", organizationId, accountId: bank, amount: 1 });
  await expect(client.mutation(api.accounting.deleteEntry, { entryId: expense })).rejects.toThrow("balance limit");
  await client.mutation(api.accounting.updateEntry, { ...fields, accountId: bank, entryId: expense, kind: "expense", amount: 2 });
  org = (await client.query(api.accounting.list, {}))[0];
  expect(org.totals.balance).toBe(Number.MAX_SAFE_INTEGER - 1);
  await client.mutation(api.accounting.updateEntry, { ...fields, accountId: bank, entryId: opening._id, kind: "opening", amount: -100, reference: "OPENING" });
  expect((await client.query(api.accounting.list, {}))[0].totals.balance).toBe(-101);
});
test("setOpeningBalance adds, updates and removes an opening balance after transactions without affecting income or expenses", async () => {
  const { client, other, organizationId, bank } = await setup();
  await client.mutation(api.accounting.createEntry, { ...fields, organizationId, accountId: bank, amount: 50000, reference: "OPENING" });
  await client.mutation(api.accounting.createEntry, { ...fields, organizationId, accountId: bank, kind: "expense", amount: 12000, reference: "V-1" });
  await expect(other.mutation(api.accounting.setOpeningBalance, { organizationId, accountId: bank, amount: 100000, date: "2026-01-01" })).rejects.toThrow("Organization not found");
  await expect(client.mutation(api.accounting.setOpeningBalance, { organizationId, accountId: bank, amount: 12.5, date: "2026-01-01" })).rejects.toThrow("Invalid opening balance");
  await expect(client.mutation(api.accounting.setOpeningBalance, { organizationId, accountId: bank, amount: 100000, date: "" })).rejects.toThrow("needs a date");
  await expect(client.mutation(api.accounting.setOpeningBalance, { organizationId, accountId: bank, amount: 100000, date: "2026-02-30" })).rejects.toThrow("real calendar date");

  const openingId = await client.mutation(api.accounting.setOpeningBalance, { organizationId, accountId: bank, amount: 100000, date: "2026-01-01" });
  expect(openingId).toBeTruthy();
  let org = (await client.query(api.accounting.list, {}))[0];
  let bankAccount = org.accounts.find(account => account._id === bank)!;
  expect(bankAccount.openingBalance).toEqual({ entryId: openingId, amount: 100000, date: "2026-01-01" });
  expect(bankAccount.totals).toEqual({ balance: 138000, income: 50000, expense: 12000 });
  expect(org.totals).toEqual({ balance: 138000, income: 50000, expense: 12000 });
  expect(org.entries.find(entry => entry._id === openingId)).toMatchObject({ kind: "opening", reference: "OPENING-2", amount: 100000, date: "2026-01-01" });

  const updatedId = await client.mutation(api.accounting.setOpeningBalance, { organizationId, accountId: bank, amount: -25000, date: "2025-12-31" });
  expect(updatedId).toBe(openingId);
  org = (await client.query(api.accounting.list, {}))[0];
  bankAccount = org.accounts.find(account => account._id === bank)!;
  expect(bankAccount.openingBalance).toEqual({ entryId: openingId, amount: -25000, date: "2025-12-31" });
  expect(bankAccount.totals).toEqual({ balance: 13000, income: 50000, expense: 12000 });
  expect(org.entries.filter(entry => entry.kind === "opening")).toHaveLength(1);

  expect(await client.mutation(api.accounting.setOpeningBalance, { organizationId, accountId: bank, amount: 0, date: "" })).toBeNull();
  org = (await client.query(api.accounting.list, {}))[0];
  bankAccount = org.accounts.find(account => account._id === bank)!;
  expect(bankAccount.openingBalance).toBeNull();
  expect(bankAccount.totals).toEqual({ balance: 38000, income: 50000, expense: 12000 });
  expect(org.entries.filter(entry => entry.kind === "opening")).toHaveLength(0);
  expect(await client.mutation(api.accounting.setOpeningBalance, { organizationId, accountId: bank, amount: 0, date: "" })).toBeNull();
});
