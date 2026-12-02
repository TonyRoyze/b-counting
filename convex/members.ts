import { v } from "convex/values";
import { internalMutation, mutation, query, type QueryCtx, type MutationCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import schema from "./schema";
import { ownsWorkspace } from "./workspaces";

const normalize = (name: string) => name.trim().replace(/\s+/g, " ").toLowerCase();
const namesFor = (member: { name: string; ledgerName: string }) => [member.name, ...member.ledgerName.split(",")].map(normalize).filter(Boolean);
async function authorize(ctx: QueryCtx | MutationCtx, id: Id<"organizations">) {
  const org = await ctx.db.get(id);
  if (!org || !await ownsWorkspace(ctx, org.owner)) throw new Error("Organisation not found");
}
async function rosterFor(ctx: QueryCtx | MutationCtx, organizationId: Id<"organizations">) {
  return ctx.db.query("members").withIndex("by_organizationId", q => q.eq("organizationId", organizationId)).take(501);
}
export const seedLionsClub = internalMutation({
  args: { organizationId: v.id("organizations"), roster: v.array(v.object({ name: v.string(), isNew: v.boolean(), ledgerName: v.string() })) },
  returns: v.number(),
  handler: async (ctx, { organizationId, roster }) => {
    const org = await ctx.db.get(organizationId);
    if (org?.name !== "Lions Club") throw new Error("Choose the Lions Club organisation");
    const existing = await rosterFor(ctx, organizationId);
    let added = 0;
    const seen = new Set(existing.map(member => normalize(member.name)));
    for (const { name, isNew, ledgerName } of roster) {
      const previous = existing.find(member => normalize(member.name) === normalize(name));
      if (previous) {
        // Extend an original seed alias without replacing user edits.
        if (ledgerName !== previous.ledgerName && ledgerName.startsWith(previous.ledgerName + ",")) {
          if (existing.some(member => member._id !== previous._id && namesFor(member).some(alias => namesFor({ name, ledgerName }).includes(alias)))) throw new Error("That ledger name is already in use");
          await ctx.db.patch(previous._id, { ledgerName });
        }
        continue;
      }
      if (seen.has(normalize(name))) continue;
      if (existing.length + added >= 500) throw new Error("Roster is too large");
      await ctx.db.insert("members", { organizationId, name, isNew, ledgerName });
      seen.add(normalize(name));
      added++;
    }
    return added;
  },
});
export const save = mutation({
  args: { organizationId: v.id("organizations"), memberId: v.optional(v.id("members")), name: v.string(), ledgerName: v.string(), isNew: v.boolean(), familyOf: v.optional(v.id("members")) },
  returns: v.id("members"),
  handler: async (ctx, { memberId, ...fields }) => {
    await authorize(ctx, fields.organizationId);
    const members = await rosterFor(ctx, fields.organizationId);
    const current = members.find(member => member._id === memberId);
    if (memberId && !current) throw new Error("Member not found");
    if (!current && members.length >= 500) throw new Error("This roster supports up to 500 members");
    fields.name = fields.name.trim();
    fields.ledgerName = fields.ledgerName.trim() || fields.name;
    if (!fields.name || fields.name.length > 200 || fields.ledgerName.length > 200) throw new Error("Enter a valid member and ledger name");
    if (members.some(member => member._id !== memberId && namesFor(member).some(alias => namesFor(fields).includes(alias)))) throw new Error("That member or ledger name is already in use");
    if (fields.familyOf) {
      const primary = members.find(member => member._id === fields.familyOf);
      if (!primary || primary._id === memberId || primary.familyOf || (!fields.isNew && primary.isNew) || members.some(member => member.familyOf === memberId && memberId !== undefined)) throw new Error("Choose an eligible primary member");
    }
    if (fields.isNew && memberId && members.some(member => member.familyOf === memberId && !member.isNew)) throw new Error("Current dependants must have a current primary member");
    if (memberId) {
      await ctx.db.patch(memberId, { ...fields, familyOf: fields.familyOf });
      return memberId;
    }
    return ctx.db.insert("members", fields);
  },
});
export const fees = query({
  args: { organizationId: v.id("organizations"), period: v.string() },
  returns: v.object({
    rows: v.array(v.object({ member: schema.doc("members"), membershipDue: v.number(), registrationDue: v.number(), membershipPaid: v.number(), registrationPaid: v.number(), unallocatedFees: v.number() })),
    unmatchedNames: v.array(v.string()),
  }),
  handler: async (ctx, { organizationId, period }) => {
    await authorize(ctx, organizationId);
    if (!/^\d{4}\/\d{2}$/.test(period)) throw new Error("Use a period like 2025/26");
    const members = await rosterFor(ctx, organizationId);
    const rows = members.map(member => ({
      member, membershipDue: member.familyOf ? 1500000 : 3000000,
      registrationDue: member.isNew ? (member.familyOf ? 750000 : 1500000) : 0,
      membershipPaid: 0, registrationPaid: 0, unallocatedFees: 0,
    }));
    const byName = new Map(rows.flatMap(row => namesFor(row.member).map(name => [name, row] as const)));
    const unmatched = new Set<string>();
    for (const category of ["Membership fees", "First membership dues installment", "Registration fees", "Registration Fees"]) {
      const registration = category.toLowerCase() === "registration fees";
      const entries = await ctx.db.query("entries").withIndex("by_organizationId_and_category", q => q.eq("organizationId", organizationId).eq("category", category)).take(5001);
      if (entries.length > 5000) throw new Error("Too many fee transactions to summarize");
      for (const entry of entries) {
        if (entry.kind !== "income" || (entry.period && entry.period !== period)) continue;
        const row = byName.get(normalize(entry.member));
        if (!row) {
          unmatched.add(entry.member || "(no member name)");
          continue;
        }
        if (!entry.period) row.unallocatedFees += entry.amount;
        else if (registration) row.registrationPaid += entry.amount;
        else row.membershipPaid += entry.amount;
      }
    }
    return { rows, unmatchedNames: [...unmatched].sort() };
  },
});
