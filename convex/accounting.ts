import { v, type Infer } from "convex/values";
import { TableAggregate } from "@convex-dev/aggregate";
import {
  addMoney,
  isAccountingDate,
  signedAmount,
  type MovementKind,
} from "@b-counting/accounting";
import {
  internalMutation,
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server";
import { components } from "./_generated/api";
import type { DataModel, Doc, Id } from "./_generated/dataModel";
import schema, { entryKind } from "./schema";
import { ownsWorkspace, resolveOwner, workspaceOwners } from "./workspaces";

export const ledgerTotals = new TableAggregate<{
  Namespace: Id<"organizations">;
  Key: [MovementKind, Id<"accounts">, string];
  DataModel: DataModel;
  TableName: "entries";
}>(components.aggregate, {
  namespace: (entry) => entry.organizationId,
  sortKey: (entry) => [entry.kind, entry.accountId, entry.date],
  sumValue: signedAmount,
});
const movementKinds: MovementKind[] = [
  "income",
  "expense",
  "opening",
  "transfer-in",
  "transfer-out",
];
const totalsValidator = v.object({
  balance: v.number(),
  income: v.number(),
  expense: v.number(),
});
const openingBalanceValidator = v.union(
  v.object({
    entryId: v.id("entries"),
    amount: v.number(),
    date: v.string(),
  }),
  v.null(),
);
function text(value: string, label: string, max = 200, required = true) {
  const clean = value.trim();
  if ((required && !clean) || clean.length > max)
    throw new Error(`Enter a valid ${label}`);
  return clean;
}
function date(value: string) {
  if (!isAccountingDate(value))
    throw new Error("Invalid amount or date: enter a real calendar date");
}
async function authorize(
  ctx: QueryCtx | MutationCtx,
  owner: string | undefined,
  id: Id<"organizations">,
) {
  await resolveOwner(ctx, owner);
  const org = await ctx.db.get(id);
  if (!org || !await ownsWorkspace(ctx, org.owner)) throw new Error("Organization not found");
  return org;
}
async function accountsFor(
  ctx: QueryCtx | MutationCtx,
  organizationId: Id<"organizations">,
) {
  const accounts = await ctx.db
    .query("accounts")
    .withIndex("by_organizationId", (q) =>
      q.eq("organizationId", organizationId),
    )
    .take(101);
  if (accounts.length > 100)
    throw new Error(
      "This organization exceeds the supported 100-account limit",
    );
  return accounts;
}
async function accountTotals(
  ctx: QueryCtx | MutationCtx,
  organizationId: Id<"organizations">,
  accountId: Id<"accounts">,
) {
  const values = await ledgerTotals.sumBatch(
    ctx,
    movementKinds.map((kind) => ({
      namespace: organizationId,
      bounds: { prefix: [kind, accountId] },
    })),
  );
  return {
    balance: values.reduce(addMoney, 0),
    income: values[0],
    expense: Math.abs(values[1]),
  };
}
async function organizationTotals(
  ctx: QueryCtx | MutationCtx,
  organizationId: Id<"organizations">,
) {
  const values = await ledgerTotals.sumBatch(ctx, [
    { namespace: organizationId },
    { namespace: organizationId, bounds: { prefix: ["income"] } },
    { namespace: organizationId, bounds: { prefix: ["expense"] } },
  ]);
  for (const value of values) addMoney(0, value);
  return {
    balance: values[0],
    income: values[1],
    expense: Math.abs(values[2]),
  };
}
async function uniqueReference(
  ctx: MutationCtx,
  accountId: Id<"accounts">,
  reference: string,
  excludeId?: Id<"entries">,
) {
  const matches = await ctx.db
    .query("entries")
    .withIndex("by_accountId_and_reference", (q) =>
      q.eq("accountId", accountId).eq("reference", reference),
    )
    .take(2);
  if (matches.some(entry => entry._id !== excludeId))
    throw new Error("Receipt / voucher number already exists in this account");
}
async function insertMovement(
  ctx: MutationCtx,
  entry: Omit<Doc<"entries">, "_id" | "_creationTime">,
) {
  const totals = await accountTotals(
    ctx,
    entry.organizationId,
    entry.accountId,
  );
  const orgTotals = await organizationTotals(ctx, entry.organizationId);
  addMoney(totals.balance, signedAmount(entry));
  addMoney(orgTotals.balance, signedAmount(entry));
  if (entry.kind === "income") {
    addMoney(totals.income, entry.amount);
    addMoney(orgTotals.income, entry.amount);
  }
  if (entry.kind === "expense") {
    addMoney(totals.expense, entry.amount);
    addMoney(orgTotals.expense, entry.amount);
  }
  const id = await ctx.db.insert("entries", entry);
  const doc = await ctx.db.get(id);
  await ledgerTotals.insertIfDoesNotExist(ctx, doc!);
  return id;
}
export async function insertShortcutMovement(
  ctx: MutationCtx,
  entry: Omit<Doc<"entries">, "_id" | "_creationTime">,
) {
  return insertMovement(ctx, entry);
}
export const list = query({
  args: { owner: v.optional(v.string()) },
  returns: v.array(
    v.object({
      ...schema.tables.organizations.validator.fields,
      _id: v.id("organizations"),
      _creationTime: v.number(),
      totals: totalsValidator,
      entryCount: v.number(),
      entriesTruncated: v.boolean(),
      accounts: v.array(
        v.object({
          ...schema.tables.accounts.validator.fields,
          _id: v.id("accounts"),
          _creationTime: v.number(),
          totals: totalsValidator,
          openingBalance: openingBalanceValidator,
        }),
      ),
      entries: v.array(
        v.object({
          ...schema.tables.entries.validator.fields,
          _id: v.id("entries"),
          _creationTime: v.number(),
          url: v.union(v.string(), v.null()),
        }),
      ),
    }),
  ),
  handler: async (ctx, { owner }) => {
    await resolveOwner(ctx, owner);
    const owners = await workspaceOwners(ctx);
    const orgs = (await Promise.all(owners.map(workspace => ctx.db.query("organizations").withIndex("by_owner", q => q.eq("owner", workspace)).take(101)))).flat();
    if (orgs.length > 100)
      throw new Error(
        "This workspace exceeds the supported 100-organization limit",
      );
    return Promise.all(
      orgs.map(async (org) => {
        const accounts = await accountsFor(ctx, org._id);
        const recent = await ctx.db
          .query("entries")
          .withIndex("by_organizationId", (q) =>
            q.eq("organizationId", org._id),
          )
          .order("desc")
          .take(1000);
        const entryCount = await ledgerTotals.count(ctx, {
          namespace: org._id,
        });
        return {
          ...org,
          totals: await organizationTotals(ctx, org._id),
          entryCount,
          entriesTruncated: entryCount > recent.length,
          accounts: await Promise.all(
            accounts.map(async (account) => {
              const opening = await ctx.db
                .query("entries")
                .withIndex("by_accountId_and_kind", (q) =>
                  q.eq("accountId", account._id).eq("kind", "opening"),
                )
                .first();
              return {
                ...account,
                totals: await accountTotals(ctx, org._id, account._id),
                openingBalance: opening
                  ? {
                      entryId: opening._id,
                      amount: opening.amount,
                      date: opening.date,
                    }
                  : null,
              };
            }),
          ),
          entries: await Promise.all(
            recent.map(async (entry) => ({
              ...entry,
              url: entry.attachment
                ? await ctx.storage.getUrl(entry.attachment.storageId)
                : null,
            })),
          ),
        };
      }),
    );
  },
});
export const createOrganization = mutation({
  args: { owner: v.optional(v.string()), name: v.string() },
  returns: v.id("organizations"),
  handler: async (ctx, args) => {
    const owner = await resolveOwner(ctx, args.owner);
    const name = text(args.name, "organization name");
    const existing = await ctx.db
      .query("organizations")
      .withIndex("by_owner", (q) => q.eq("owner", owner))
      .take(101);
    if (existing.length >= 100)
      throw new Error("A workspace supports up to 100 organizations");
    if (existing.some((org) => org.name.toLowerCase() === name.toLowerCase()))
      throw new Error("Organization name already exists");
    return ctx.db.insert("organizations", { owner, name });
  },
});
export const createAccount = mutation({
  args: {
    owner: v.optional(v.string()),
    organizationId: v.id("organizations"),
    name: v.string(),
    kind: v.union(v.literal("cash"), v.literal("bank")),
    openingBalance: v.optional(v.number()),
    openingDate: v.optional(v.string()),
  },
  returns: v.id("accounts"),
  handler: async (ctx, args) => {
    await authorize(ctx, args.owner, args.organizationId);
    const name = text(args.name, "account name");
    const existing = await accountsFor(ctx, args.organizationId);
    if (existing.length >= 100)
      throw new Error("An organization supports up to 100 accounts");
    if (
      existing.some(
        (account) => account.name.toLowerCase() === name.toLowerCase(),
      )
    )
      throw new Error("Account name already exists");
    const opening = args.openingBalance ?? 0;
    if (!Number.isSafeInteger(opening))
      throw new Error("Invalid opening balance");
    if (args.openingDate !== undefined) date(args.openingDate);
    if (opening !== 0 && !args.openingDate)
      throw new Error("Opening balance needs a date");
    const accountId = await ctx.db.insert("accounts", {
      organizationId: args.organizationId,
      name,
      kind: args.kind,
    });
    if (opening !== 0)
      await insertMovement(ctx, {
        organizationId: args.organizationId,
        accountId,
        kind: "opening",
        amount: opening,
        date: args.openingDate!,
        description: "Opening balance",
        category: "Opening balance",
        reference: "OPENING",
        member: "",
        period: "",
      });
    return accountId;
  },
});
async function openingReference(
  ctx: MutationCtx,
  accountId: Id<"accounts">,
) {
  for (let suffix = 0; suffix < 100; suffix++) {
    const candidate = suffix === 0 ? "OPENING" : `OPENING-${suffix + 1}`;
    const match = await ctx.db
      .query("entries")
      .withIndex("by_accountId_and_reference", (q) =>
        q.eq("accountId", accountId).eq("reference", candidate),
      )
      .first();
    if (!match) return candidate;
  }
  throw new Error("Could not assign an opening balance reference");
}
export const setOpeningBalance = mutation({
  args: {
    owner: v.optional(v.string()),
    organizationId: v.id("organizations"),
    accountId: v.id("accounts"),
    amount: v.number(),
    date: v.string(),
  },
  returns: v.union(v.id("entries"), v.null()),
  handler: async (ctx, args) => {
    await authorize(ctx, args.owner, args.organizationId);
    const account = await ctx.db.get(args.accountId);
    if (!account || account.organizationId !== args.organizationId)
      throw new Error("Invalid account");
    if (!Number.isSafeInteger(args.amount))
      throw new Error("Invalid opening balance");
    if (args.date) date(args.date);
    if (args.amount !== 0 && !args.date)
      throw new Error("Opening balance needs a date");
    const existing = await ctx.db
      .query("entries")
      .withIndex("by_accountId_and_kind", (q) =>
        q.eq("accountId", args.accountId).eq("kind", "opening"),
      )
      .take(2);
    if (existing.length > 1)
      throw new Error(
        "Multiple opening balance entries exist for this account; edit them in the ledger",
      );
    const current = existing[0];
    if (args.amount === 0) {
      if (!current) return null;
      await checkChangedTotals(ctx, [{ before: current }]);
      await ledgerTotals.delete(ctx, current);
      await ctx.db.delete(current._id);
      return null;
    }
    if (current) {
      const after = { ...current, amount: args.amount, date: args.date };
      await checkChangedTotals(ctx, [{ before: current, after }]);
      await ctx.db.patch(current._id, { amount: args.amount, date: args.date });
      await ledgerTotals.replace(ctx, current, after);
      return current._id;
    }
    const reference = await openingReference(ctx, args.accountId);
    return insertMovement(ctx, {
      organizationId: args.organizationId,
      accountId: args.accountId,
      kind: "opening",
      amount: args.amount,
      date: args.date,
      description: "Opening balance",
      category: "Opening balance",
      reference,
      member: "",
      period: "",
    });
  },
});
export const uploadUrl = mutation({
  args: { owner: v.optional(v.string()) },
  returns: v.string(),
  handler: async (ctx, { owner }) => {
    await resolveOwner(ctx, owner);
    return ctx.storage.generateUploadUrl();
  },
});
export const claimUpload = mutation({
  args: { owner: v.optional(v.string()), storageId: v.id("_storage") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const owner = await resolveOwner(ctx, args.owner);
    const file = await ctx.db.system.get(args.storageId);
    if (!file || file.size > 10 * 1024 * 1024)
      throw new Error("Attachment must be under 10 MB");
    const existing = await ctx.db
      .query("uploads")
      .withIndex("by_storageId", (q) => q.eq("storageId", args.storageId))
      .unique();
    if (existing) throw new Error("File already claimed");
    await ctx.db.insert("uploads", { owner, storageId: args.storageId });
    return null;
  },
});
const { transferId: _transferId, importKey: _importKey, ...entryArgs } =
  schema.tables.entries.validator.fields;
export const createEntry = mutation({
  args: {
    owner: v.optional(v.string()),
    ...entryArgs,
    category: v.optional(v.string()),
    reference: v.optional(v.string()),
    kind: v.union(v.literal("income"), v.literal("expense")),
  },
  returns: v.id("entries"),
  handler: async (ctx, { owner, ...input }) => {
    await authorize(ctx, owner, input.organizationId);
    const account = await ctx.db.get(input.accountId);
    if (!account || account.organizationId !== input.organizationId)
      throw new Error("Invalid account");
    if (!Number.isSafeInteger(input.amount) || input.amount <= 0)
      throw new Error("Invalid amount");
    date(input.date);
    const entry = {
      ...input,
      description: text(input.description, "description"),
      reference: text(input.reference ?? "", "receipt / voucher number", 80, false),
      category: text(input.category ?? "", "category", 200, false),
      member: text(input.member, "member", 200, false),
      period: text(input.period, "fee period", 80, false),
    };
    if (entry.category.toLowerCase() === "membership fees") {
      if (!entry.member || !entry.period || entry.kind !== "income")
        throw new Error(
          "Membership fees need a member and period, and must be income",
        );
      entry.category = "Membership fees";
    }
    if (entry.reference)
      await uniqueReference(ctx, entry.accountId, entry.reference);
    if (entry.attachment) {
      const file = await ctx.db
        .query("uploads")
        .withIndex("by_storageId", (q) =>
          q.eq("storageId", entry.attachment!.storageId),
        )
        .unique();
      if (!file || !await ownsWorkspace(ctx, file.owner))
        throw new Error("Attachment not owned by this workspace");
    }
    return insertMovement(ctx, entry);
  },
});
export const createTransfer = mutation({
  args: {
    owner: v.optional(v.string()),
    organizationId: v.id("organizations"),
    fromAccountId: v.id("accounts"),
    toAccountId: v.id("accounts"),
    amount: v.number(),
    date: v.string(),
    reference: v.string(),
    description: v.string(),
  },
  returns: v.id("transfers"),
  handler: async (ctx, { owner, ...input }) => {
    await authorize(ctx, owner, input.organizationId);
    if (input.fromAccountId === input.toAccountId)
      throw new Error("Choose two different accounts");
    for (const id of [input.fromAccountId, input.toAccountId]) {
      const account = await ctx.db.get(id);
      if (!account || account.organizationId !== input.organizationId)
        throw new Error("Invalid account");
    }
    if (!Number.isSafeInteger(input.amount) || input.amount <= 0)
      throw new Error("Invalid amount");
    date(input.date);
    const transfer = {
      ...input,
      reference: text(input.reference, "transfer reference", 80),
      description: text(input.description, "description"),
    };
    await uniqueReference(ctx, transfer.fromAccountId, transfer.reference);
    await uniqueReference(ctx, transfer.toAccountId, transfer.reference);
    const id = await ctx.db.insert("transfers", transfer);
    const common = {
      organizationId: transfer.organizationId,
      amount: transfer.amount,
      date: transfer.date,
      reference: transfer.reference,
      description: transfer.description,
      category: "Transfer",
      member: "",
      period: "",
      transferId: id,
    };
    await insertMovement(ctx, {
      ...common,
      accountId: transfer.fromAccountId,
      kind: "transfer-out",
    });
    await insertMovement(ctx, {
      ...common,
      accountId: transfer.toAccountId,
      kind: "transfer-in",
    });
    return id;
  },
});

type MovementChange = { before: Doc<"entries">; after?: Doc<"entries"> };
function contribution(entry: Doc<"entries">, field: "balance" | "income" | "expense") {
  return field === "balance" ? signedAmount(entry) : entry.kind === field ? entry.amount : 0;
}
async function checkChangedTotals(ctx: MutationCtx, changes: MovementChange[]) {
  const organizationId = changes[0].before.organizationId;
  const org = await organizationTotals(ctx, organizationId);
  const accountIds = new Set(changes.flatMap(change => [change.before.accountId, ...(change.after ? [change.after.accountId] : [])]));
  const groups = [{ totals: org, accountId: null as Id<"accounts"> | null }];
  for (const accountId of accountIds) groups.push({ accountId, totals: await accountTotals(ctx, organizationId, accountId) });
  for (const { totals, accountId } of groups) for (const field of ["balance", "income", "expense"] as const) {
    let value = BigInt(totals[field]);
    for (const { before, after } of changes) {
      if (!accountId || before.accountId === accountId) value -= BigInt(contribution(before, field));
      if (after && (!accountId || after.accountId === accountId)) value += BigInt(contribution(after, field));
    }
    if (value > BigInt(Number.MAX_SAFE_INTEGER) || value < -BigInt(Number.MAX_SAFE_INTEGER)) throw new Error("Transaction would exceed the supported balance limit");
  }
}
async function transferEntries(ctx: MutationCtx, entry: Doc<"entries">) {
  if (!entry.transferId) throw new Error("Transfer link is missing");
  const transfer = await ctx.db.get(entry.transferId);
  const pair = await ctx.db.query("entries").withIndex("by_transferId", q => q.eq("transferId", entry.transferId)).take(3);
  if (!transfer || transfer.organizationId !== entry.organizationId || pair.length !== 2 ||
    !pair.some(row => row._id === entry._id) ||
    !pair.some(row => row.kind === "transfer-out" && row.accountId === transfer.fromAccountId) ||
    !pair.some(row => row.kind === "transfer-in" && row.accountId === transfer.toAccountId) ||
    pair.some(row => row.organizationId !== entry.organizationId || row.amount !== transfer.amount)) throw new Error("Transfer entries are inconsistent; no changes were made");
  return { transfer, pair };
}
export const updateEntry = mutation({
  args: { entryId: v.id("entries"), accountId: v.id("accounts"), kind: entryKind, amount: v.number(), date: v.string(), reference: v.string(), description: v.string(), category: v.string(), member: v.string(), period: v.string() },
  returns: v.null(),
  handler: async (ctx, { entryId, ...input }) => {
    const before = await ctx.db.get(entryId);
    if (!before) throw new Error("Transaction not found");
    await authorize(ctx, undefined, before.organizationId);
    const account = await ctx.db.get(input.accountId);
    if (!account || account.organizationId !== before.organizationId) throw new Error("Invalid account");
    const regular = before.kind === "income" || before.kind === "expense";
    if (regular ? input.kind !== "income" && input.kind !== "expense" : input.kind !== before.kind || input.accountId !== before.accountId) throw new Error("Opening balances and transfers must retain their type and account");
    if (!Number.isSafeInteger(input.amount) || (before.kind !== "opening" && input.amount <= 0)) throw new Error("Invalid amount");
    if (input.date || before.date) date(input.date);
    const fields = { ...input, description: text(input.description, "description"), reference: text(input.reference, "receipt / voucher number", 80, !regular && !!before.reference), category: text(input.category, "category", 200, false), member: text(input.member, "member", 200, false), period: text(input.period, "fee period", 80, false) };
    if (regular && fields.category.toLowerCase() === "membership fees") {
      if (fields.kind !== "income" || !fields.member || !fields.period) throw new Error("Membership fees need a member and period, and must be income");
      fields.category = "Membership fees";
    }
    if (before.kind === "transfer-in" || before.kind === "transfer-out") {
      const { transfer, pair } = await transferEntries(ctx, before);
      const changes = pair.map(row => ({ before: row, after: { ...row, amount: fields.amount, date: fields.date, reference: fields.reference, description: fields.description } }));
      if (fields.reference) for (const row of pair) await uniqueReference(ctx, row.accountId, fields.reference, row._id);
      await checkChangedTotals(ctx, changes);
      await ctx.db.patch(transfer._id, { amount: fields.amount, date: fields.date, reference: fields.reference, description: fields.description });
      for (const { before, after } of changes) { await ctx.db.patch(before._id, { amount: after.amount, date: after.date, reference: after.reference, description: after.description }); await ledgerTotals.replace(ctx, before, after); }
    } else {
      if (fields.reference) await uniqueReference(ctx, fields.accountId, fields.reference, before._id);
      const after = { ...before, ...fields };
      await checkChangedTotals(ctx, [{ before, after }]);
      await ctx.db.patch(before._id, fields);
      await ledgerTotals.replace(ctx, before, after);
    }
    return null;
  },
});
export const deleteEntry = mutation({
  args: { entryId: v.id("entries") }, returns: v.null(),
  handler: async (ctx, { entryId }) => {
    const entry = await ctx.db.get(entryId);
    if (!entry) throw new Error("Transaction not found");
    await authorize(ctx, undefined, entry.organizationId);
    const linked = entry.kind === "transfer-in" || entry.kind === "transfer-out" ? await transferEntries(ctx, entry) : null;
    const entries = linked?.pair ?? [entry];
    await checkChangedTotals(ctx, entries.map(before => ({ before })));
    for (const row of entries) { await ledgerTotals.delete(ctx, row); await ctx.db.delete(row._id); }
    if (linked) await ctx.db.delete(linked.transfer._id);
    return null;
  },
});


// Administrative workbook import: unknown dates and original references remain blank.
const workbookArgs = v.object({
    organizationId: v.id("organizations"),
    accountId: v.id("accounts"),
    source: v.string(),
    records: v.array(v.object({
      sourceCell: v.string(),
      kind: v.union(v.literal("income"), v.literal("expense")),
      amount: v.number(), date: v.string(), reference: v.string(),
      description: v.string(), category: v.string(), member: v.string(), period: v.string(),
    })),
});
async function importWorkbookRecords(ctx: MutationCtx, args: Infer<typeof workbookArgs>) {
    const org = await ctx.db.get(args.organizationId);
    const account = await ctx.db.get(args.accountId);
    if (!org || !account || account.organizationId !== org._id || account.kind !== "bank")
      throw new Error("Choose a bank account in the destination organization");
    const source = text(args.source, "import source", 200);
    if (args.records.length > 100) throw new Error("Import at most 100 transactions at a time");
    let inserted = 0, skipped = 0;
    for (const { sourceCell, ...record } of args.records) {
      const importKey = `${source}:${text(sourceCell, "source cell", 100)}`;
      const existing = await ctx.db.query("entries")
        .withIndex("by_accountId_and_importKey", q => q.eq("accountId", args.accountId).eq("importKey", importKey)).unique();
      if (existing) { skipped++; continue; }
      if (!Number.isSafeInteger(record.amount) || record.amount <= 0) throw new Error("Invalid amount");
      if (record.date) date(record.date);
      const reference = text(record.reference, "receipt / voucher number", 80, false);
      if (reference) await uniqueReference(ctx, args.accountId, reference);
      const entry = {
        ...record, reference,
        description: text(record.description, "description"),
        category: text(record.category, "category", 200, false),
        member: text(record.member, "member", 200, false),
        period: text(record.period, "fee period", 80, false),
        organizationId: args.organizationId, accountId: args.accountId, importKey,
      };
      if (entry.category.toLowerCase() === "membership fees" && (!entry.member || !entry.period || entry.kind !== "income"))
        throw new Error("Membership fees need a member and period, and must be income");
      await insertMovement(ctx, entry);
      inserted++;
    }
    return { inserted, skipped };
}
export const importWorkbook = internalMutation({
  args: workbookArgs.fields,
  returns: v.object({ inserted: v.number(), skipped: v.number() }),
  handler: importWorkbookRecords,
});
export const importTransactions = mutation({
  args: workbookArgs.fields,
  returns: v.object({ inserted: v.number(), skipped: v.number() }),
  handler: async (ctx, args) => {
    await authorize(ctx, undefined, args.organizationId);
    return importWorkbookRecords(ctx, args);
  },
});

export const dateWorkbookImport = internalMutation({
  args: {
    accountId: v.id("accounts"), source: v.string(),
    sourceCells: v.array(v.string()), date: v.string(),
  },
  returns: v.number(),
  handler: async (ctx, args) => {
    date(args.date);
    if (args.sourceCells.length > 100) throw new Error("Update at most 100 transactions");
    let updated = 0;
    for (const cell of args.sourceCells) {
      const entry = await ctx.db.query("entries")
        .withIndex("by_accountId_and_importKey", q => q.eq("accountId", args.accountId).eq("importKey", `${args.source}:${cell}`)).unique();
      if (!entry) throw new Error(`Imported transaction not found: ${cell}`);
      if (entry.date === args.date) continue;
      const next = { ...entry, date: args.date };
      await ctx.db.patch(entry._id, { date: args.date });
      await ledgerTotals.replace(ctx, entry, next);
      updated++;
    }
    return updated;
  },
});
