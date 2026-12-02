/// <reference types="vite/client" />
import { expect, test, vi } from "vitest";
import { convexTest } from "convex-test";
import aggregateTest from "@convex-dev/aggregate/test";
import migrationsTest from "@convex-dev/migrations/test";
import schema from "./schema";
import { api, internal } from "./_generated/api";
import { registerAuth, signedIn } from "../tests/convexAuth";
const modules = import.meta.glob("./**/*.ts");
const owner = "a".repeat(64);
async function setup() {
  const t = convexTest(schema, modules);
  aggregateTest.register(t);
  migrationsTest.register(t);
  registerAuth(t);
  const { client } = await signedIn(t);
  await client.mutation(api.workspaces.claimLegacy, { legacyKey: owner });
  return client;
}

test("opening balances, operating results and atomic transfers reconcile", async () => {
  const t = await setup();
  const organizationId = await t.mutation(api.accounting.createOrganization, {
    owner,
    name: "Club",
  });
  const cash = await t.mutation(api.accounting.createAccount, {
    owner,
    organizationId,
    name: "Cash",
    kind: "cash",
    openingBalance: 100000,
    openingDate: "2026-01-01",
  });
  const bank = await t.mutation(api.accounting.createAccount, {
    owner,
    organizationId,
    name: "Bank",
    kind: "bank",
    openingBalance: -2000,
    openingDate: "2026-01-01",
  });
  const entry = {
    owner,
    organizationId,
    accountId: cash,
    date: "2026-01-02",
    reference: "R-1",
    description: "Income",
    category: "",
    member: "",
    period: "",
    kind: "income" as const,
    amount: 20000,
  };
  await t.mutation(api.accounting.createEntry, entry);
  await t.mutation(api.accounting.createEntry, {
    ...entry,
    reference: "V-1",
    kind: "expense",
    amount: 5000,
  });
  const transfer = {
    owner,
    organizationId,
    fromAccountId: cash,
    toAccountId: bank,
    amount: 30000,
    date: "2026-01-03",
    reference: "TR-1",
    description: "Deposit",
  };
  const transferId = await t.mutation(api.accounting.createTransfer, transfer);
  const [organization] = await t.query(api.accounting.list, { owner });
  expect(organization.totals).toEqual({
    balance: 113000,
    income: 20000,
    expense: 5000,
  });
  expect(
    organization.accounts.find((a) => a._id === cash)?.totals.balance,
  ).toBe(85000);
  expect(
    organization.accounts.find((a) => a._id === bank)?.totals.balance,
  ).toBe(28000);
  const legs = organization.entries.filter(
    (entry) => entry.transferId === transferId,
  );
  expect(legs.map((entry) => entry.kind).sort()).toEqual([
    "transfer-in",
    "transfer-out",
  ]);
  await expect(
    t.mutation(api.accounting.createTransfer, transfer),
  ).rejects.toThrow("already exists");
  expect((await t.query(api.accounting.list, { owner }))[0].entryCount).toBe(6);
  await expect(
    t.mutation(api.accounting.createTransfer, {
      ...transfer,
      reference: "TR-2",
      toAccountId: cash,
    }),
  ).rejects.toThrow("different accounts");
  await expect(
    t.mutation(api.accounting.createTransfer, {
      ...transfer,
      reference: "TR-2",
      owner: "b".repeat(64),
    }),
  ).rejects.toThrow("not found");
  const otherOrg = await t.mutation(api.accounting.createOrganization, {
    owner,
    name: "Other",
  });
  const otherAccount = await t.mutation(api.accounting.createAccount, {
    owner,
    organizationId: otherOrg,
    name: "Cash",
    kind: "cash",
  });
  await expect(
    t.mutation(api.accounting.createTransfer, {
      ...transfer,
      reference: "TR-2",
      toAccountId: otherAccount,
    }),
  ).rejects.toThrow("Invalid account");
  await t.mutation(api.accounting.createEntry, {
    ...entry,
    accountId: bank,
    reference: "TAKEN",
    amount: 100,
  });
  await expect(
    t.mutation(api.accounting.createTransfer, {
      ...transfer,
      reference: "TAKEN",
    }),
  ).rejects.toThrow("already exists");
  expect((await t.query(api.accounting.list, { owner }))[0].entryCount).toBe(7);
});

test("validates dates, names, minor units and membership requirements on the server", async () => {
  const t = await setup();
  const organizationId = await t.mutation(api.accounting.createOrganization, {
    owner,
    name: "Club",
  });
  await expect(
    t.mutation(api.accounting.createOrganization, { owner, name: " club " }),
  ).rejects.toThrow("already exists");
  const accountId = await t.mutation(api.accounting.createAccount, {
    owner,
    organizationId,
    name: "Bank",
    kind: "bank",
  });
  await expect(
    t.mutation(api.accounting.createAccount, {
      owner,
      organizationId,
      name: "bank",
      kind: "cash",
    }),
  ).rejects.toThrow("already exists");
  await expect(
    t.mutation(api.accounting.createAccount, {
      owner,
      organizationId,
      name: "Bad opening",
      kind: "cash",
      openingBalance: 0.5,
      openingDate: "2026-01-01",
    }),
  ).rejects.toThrow("opening balance");
  const entry = {
    owner,
    organizationId,
    accountId,
    date: "2026-02-30",
    reference: " R1 ",
    description: " Desc ",
    category: "",
    member: "",
    period: "",
    kind: "income" as const,
    amount: 100,
  };
  await expect(t.mutation(api.accounting.createEntry, entry)).rejects.toThrow(
    "real calendar date",
  );
  await expect(
    t.mutation(api.accounting.createEntry, {
      ...entry,
      date: "2026-01-01",
      amount: 0.1,
    }),
  ).rejects.toThrow("Invalid amount");
  await expect(
    t.mutation(api.accounting.createEntry, {
      ...entry,
      date: "2026-01-01",
      category: "membership fees",
    }),
  ).rejects.toThrow("Membership fees need");
  await t.mutation(api.accounting.createEntry, {
    ...entry,
    date: "2026-01-01",
  });
  const [organization] = await t.query(api.accounting.list, { owner });
  expect(organization.entries[0]).toMatchObject({
    reference: "R1",
    description: "Desc",
    category: "",
  });
  await expect(
    t.mutation(api.accounting.createEntry, {
      ...entry,
      date: "2026-01-01",
      reference: "R1",
    }),
  ).rejects.toThrow("already exists");
});

test("backfills old entries and keeps totals correct beyond the recent-entries limit", async () => {
  vi.useFakeTimers();
  try {
    const t = await setup();
    const organizationId = await t.mutation(api.accounting.createOrganization, {
      owner,
      name: "Historic",
    });
    const accountId = await t.mutation(api.accounting.createAccount, {
      owner,
      organizationId,
      name: "Cash",
      kind: "cash",
    });
    await t.run(async (ctx) => {
      for (let i = 0; i < 1001; i++)
        await ctx.db.insert("entries", {
          organizationId,
          accountId,
          date: "2026-01-01",
          reference: `R-${i}`,
          description: "Legacy entry",
          category: "",
          member: "",
          period: "",
          kind: "income",
          amount: 100,
        });
    });
    await t.mutation(internal.migrations.run, {
      fn: "migrations:backfillLedgerTotals",
    });
    await t.finishAllScheduledFunctions(() => vi.runAllTimers());
    const [organization] = await t.query(api.accounting.list, { owner });
    expect(organization.entries).toHaveLength(1000);
    expect(organization.entriesTruncated).toBe(true);
    expect(organization.entryCount).toBe(1001);
    expect(organization.totals.balance).toBe(100100);
    expect(organization.accounts[0].totals.income).toBe(100100);
    await t.mutation(internal.migrations.run, {
      fn: "migrations:backfillLedgerTotals",
      reset: true,
    });
    await t.finishAllScheduledFunctions(() => vi.runAllTimers());
    expect((await t.query(api.accounting.list, { owner }))[0].entryCount).toBe(
      1001,
    );
  } finally {
    vi.useRealTimers();
  }
}, 30000);

test("rolls back the debit and aggregate updates when the credit cannot be posted", async () => {
  const t = await setup();
  const organizationId = await t.mutation(api.accounting.createOrganization, {
    owner,
    name: "Range check",
  });
  const cash = await t.mutation(api.accounting.createAccount, {
    owner,
    organizationId,
    name: "Cash",
    kind: "cash",
  });
  const bank = await t.mutation(api.accounting.createAccount, {
    owner,
    organizationId,
    name: "Bank",
    kind: "bank",
    openingBalance: Number.MAX_SAFE_INTEGER,
    openingDate: "2026-01-01",
  });
  await expect(
    t.mutation(api.accounting.createTransfer, {
      owner,
      organizationId,
      fromAccountId: cash,
      toAccountId: bank,
      amount: 1,
      date: "2026-01-02",
      reference: "TR-overflow",
      description: "Must roll back",
    }),
  ).rejects.toThrow("range");
  const [organization] = await t.query(api.accounting.list, { owner });
  expect(organization.entryCount).toBe(1);
  expect(organization.totals).toEqual({
    balance: Number.MAX_SAFE_INTEGER,
    income: 0,
    expense: 0,
  });
  expect(
    organization.accounts.find((account) => account._id === cash)?.totals
      .balance,
  ).toBe(0);
  expect(
    await t.run((ctx) =>
      ctx.db
        .query("transfers")
        .withIndex("by_organizationId", (q) =>
          q.eq("organizationId", organizationId),
        )
        .take(10),
    ),
  ).toEqual([]);
});

test("imports workbook entries without invented dates or references and reruns safely", async () => {
  const t = await setup();
  const organizationId = await t.mutation(api.accounting.createOrganization, { owner, name: "Lions Club" });
  const accountId = await t.mutation(api.accounting.createAccount, { owner, organizationId, name: "Bank", kind: "bank" });
  const record = { sourceCell: "MembershipFees!G2", kind: "income" as const, amount: 1000000, date: "", reference: "", description: "Membership instalment", category: "Membership fees", member: "Member", period: "2025/26" };
  const args = { organizationId, accountId, source: "workbook-sha", records: [record, { ...record, sourceCell: "MembershipFees!H2" }] };
  expect(await t.mutation(internal.accounting.importWorkbook, args)).toEqual({ inserted: 2, skipped: 0 });
  expect(await t.mutation(internal.accounting.importWorkbook, args)).toEqual({ inserted: 0, skipped: 2 });
  const [org] = await t.query(api.accounting.list, { owner });
  expect(org.entryCount).toBe(2);
  expect(org.totals.income).toBe(2000000);
  expect(org.entries.every(e => e.date === "" && e.reference === "")).toBe(true);
  await expect(t.mutation(internal.accounting.importWorkbook, { ...args, records: [{ ...record, sourceCell: "bad-date", date: "2026-02-30" }] })).rejects.toThrow("real calendar date");
  expect(await t.mutation(internal.accounting.dateWorkbookImport, { accountId, source: args.source, sourceCells: args.records.map(r => r.sourceCell), date: "2026-04-11" })).toBe(2);
  const [dated] = await t.query(api.accounting.list, { owner });
  expect(dated.entries.every(e => e.date === "2026-04-11" && e.reference === "")).toBe(true);
  expect(dated.totals).toEqual(org.totals);
  const otherOrganizationId = await t.mutation(api.accounting.createOrganization, { owner, name: "Other" });
  await expect(t.mutation(internal.accounting.importWorkbook, { ...args, organizationId: otherOrganizationId })).rejects.toThrow("destination organization");
});

test("signed-in transaction imports are atomic, preserve blanks, deduplicate and reject other users", async () => {
  const t = await setup();
  const organizationId = await t.mutation(api.accounting.createOrganization, { name: "Upload destination" });
  const accountId = await t.mutation(api.accounting.createAccount, { organizationId, name: "Bank", kind: "bank" });
  const record = { sourceCell: "Fees!G1", kind: "income" as const, amount: 1000000, date: "2026-04-11", reference: "", description: "Membership instalment", category: "Membership fees", member: "Test Member", period: "2025/26" };
  const args = { organizationId, accountId, source: "workbook:" + "a".repeat(64), records: Array.from({ length: 57 }, (_, i) => ({ ...record, sourceCell: `Fees!G${i + 1}` })) };
  expect(await t.mutation(api.accounting.importTransactions, args)).toEqual({ inserted: 57, skipped: 0 });
  expect(await t.mutation(api.accounting.importTransactions, args)).toEqual({ inserted: 0, skipped: 57 });
  const org = (await t.query(api.accounting.list, {})).find(org => org._id === organizationId)!;
  expect(org.entryCount).toBe(57);
  expect(org.totals.balance).toBe(57000000);
  expect(org.entries.every(entry => entry.reference === "")).toBe(true);
  await expect(t.withIdentity({ subject: "not-a-session" }).mutation(api.accounting.importTransactions, args)).rejects.toThrow();
  await expect(t.mutation(api.accounting.importTransactions, { ...args, source: "invalid-new-import", records: [{ ...record, sourceCell: "X1" }, { ...record, sourceCell: "X2", amount: -1 }] })).rejects.toThrow("Invalid amount");
  expect((await t.query(api.accounting.list, {})).find(org => org._id === organizationId)!.entryCount).toBe(57);
});
