import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { query, mutation, type QueryCtx, type MutationCtx } from "./_generated/server";

export async function requireUser(ctx: QueryCtx | MutationCtx) {
  const userId = await getAuthUserId(ctx);
  if (!userId) throw new Error("Sign in to access your workspace");
  return userId;
}
export async function ownsWorkspace(ctx: QueryCtx | MutationCtx, owner: string) {
  const userId = await requireUser(ctx);
  if (owner === `user:${userId}`) return true;
  const claim = await ctx.db.query("workspaceClaims").withIndex("by_legacyOwner", q => q.eq("legacyOwner", owner)).unique();
  return claim?.userId === userId;
}
export async function workspaceOwners(ctx: QueryCtx | MutationCtx) {
  const userId = await requireUser(ctx);
  const claims = await ctx.db.query("workspaceClaims").withIndex("by_userId", q => q.eq("userId", userId)).take(101);
  if (claims.length > 100) throw new Error("Too many linked workspaces");
  return [`user:${userId}`, ...claims.map(claim => claim.legacyOwner)];
}
export async function resolveOwner(ctx: QueryCtx | MutationCtx, owner?: string) {
  const canonical = `user:${await requireUser(ctx)}`;
  if (owner !== undefined && !await ownsWorkspace(ctx, owner)) throw new Error("Organization not found");
  return owner ?? canonical;
}
function validateLegacyKey(key: string) {
  if (!/^[a-f0-9]{64}$/.test(key)) throw new Error("Invalid workspace key");
}
export const legacyStatus = query({
  args: { legacyKey: v.string() }, returns: v.union(v.literal("empty"), v.literal("available"), v.literal("linked"), v.literal("unavailable")),
  handler: async (ctx, { legacyKey }) => {
    const userId = await requireUser(ctx);
    validateLegacyKey(legacyKey);
    const claim = await ctx.db.query("workspaceClaims").withIndex("by_legacyOwner", q => q.eq("legacyOwner", legacyKey)).unique();
    if (claim) return claim.userId === userId ? "linked" as const : "unavailable" as const;
    const org = await ctx.db.query("organizations").withIndex("by_owner", q => q.eq("owner", legacyKey)).first();
    return org ? "available" as const : "empty" as const;
  },
});
export const claimLegacy = mutation({
  args: { legacyKey: v.string() }, returns: v.null(),
  handler: async (ctx, { legacyKey }) => {
    const userId = await requireUser(ctx);
    validateLegacyKey(legacyKey);
    const existing = await ctx.db.query("workspaceClaims").withIndex("by_legacyOwner", q => q.eq("legacyOwner", legacyKey)).unique();
    if (existing) {
      if (existing.userId !== userId) throw new Error("This workspace is already linked to another account");
      return null;
    }
    const owners = await workspaceOwners(ctx);
    if (owners.length > 100) throw new Error("Too many linked workspaces");
    await ctx.db.insert("workspaceClaims", { legacyOwner: legacyKey, userId });
    return null;
  },
});
