import { Migrations } from "@convex-dev/migrations";
import { components } from "./_generated/api";
import { ledgerTotals } from "./accounting";
import schema from "./schema";
import { v } from "convex/values";
import { internalMutation } from "./_generated/server";
const migrations = new Migrations(components.migrations, { schema });
export const backfillLedgerTotals = migrations.define({
  table: "entries",
  batchSize: 50,
  migrateOne: async (ctx, entry) => {
    await ledgerTotals.insertIfDoesNotExist(ctx, entry);
  },
});
export const run = migrations.runner();

/** Admin-only recovery for known legacy workspaces and empty orphan accounts. */
export const repairLegacyWorkspace = internalMutation({
  args: {
    userId: v.id("users"), organizationIds: v.array(v.id("organizations")),
    orphanAccount: v.optional(v.object({ accountId: v.id("accounts"), organizationId: v.id("organizations") })),
    apply: v.boolean(),
  },
  returns: v.object({ claimsCreated: v.number(), accountsReattached: v.number() }),
  handler: async (ctx, args) => {
    if (!await ctx.db.get(args.userId)) throw new Error("User not found");
    if (!args.organizationIds.length || args.organizationIds.length > 100) throw new Error("Choose 1–100 organisations");
    const owners = new Set<string>();
    const claimsToCreate: string[] = [];
    for (const id of new Set(args.organizationIds)) {
      const org = await ctx.db.get(id);
      if (!org) throw new Error("Organisation not found");
      if (org.owner === `user:${args.userId}` || owners.has(org.owner)) continue;
      if (!/^[a-f0-9]{64}$/.test(org.owner)) throw new Error("Cannot claim another signed-in user's organisation");
      owners.add(org.owner);
      const claim = await ctx.db.query("workspaceClaims").withIndex("by_legacyOwner", q => q.eq("legacyOwner", org.owner)).unique();
      if (claim && claim.userId !== args.userId) throw new Error("Workspace already linked to another account");
      if (!claim) claimsToCreate.push(org.owner);
    }
    const claims = await ctx.db.query("workspaceClaims").withIndex("by_userId", q => q.eq("userId", args.userId)).take(101);
    if (claims.length + claimsToCreate.length > 100) throw new Error("Too many linked workspaces");
    let accountsReattached = 0;
    if (args.orphanAccount) {
      const { accountId, organizationId } = args.orphanAccount;
      if (!args.organizationIds.includes(organizationId)) throw new Error("Account destination must be a recovered organisation");
      const account = await ctx.db.get(accountId);
      if (!account) throw new Error("Account not found");
      if (account.organizationId !== organizationId) {
        if (await ctx.db.get(account.organizationId)) throw new Error("Account still belongs to an existing organisation");
        if (await ctx.db.query("entries").withIndex("by_accountId", q => q.eq("accountId", accountId)).first()) throw new Error("Account has transactions; use a ledger-aware migration");
        if (await ctx.db.query("transfers").withIndex("by_organizationId", q => q.eq("organizationId", account.organizationId)).first()) throw new Error("Old organisation has transfers; use a ledger-aware migration");
        const siblings = await ctx.db.query("accounts").withIndex("by_organizationId", q => q.eq("organizationId", organizationId)).take(101);
        if (siblings.length >= 100 || siblings.some(sibling => sibling.name.toLowerCase() === account.name.toLowerCase())) throw new Error("Account limit or duplicate account name");
        accountsReattached = 1;
        if (args.apply) await ctx.db.patch(accountId, { organizationId });
      }
    }
    if (args.apply) for (const legacyOwner of claimsToCreate) await ctx.db.insert("workspaceClaims", { userId: args.userId, legacyOwner });
    return { claimsCreated: claimsToCreate.length, accountsReattached };
  },
});
