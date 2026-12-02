import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { internalMutation, internalQuery, mutation, query } from "./_generated/server";
import { insertShortcutMovement } from "./accounting";

async function hash(value: string) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** Register a randomly generated secret while signed in. The secret is never stored in clear text. */
export const registerKey = mutation({
  args: { secret: v.string(), label: v.string() },
  returns: v.null(),
  handler: async (ctx, { secret, label }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Sign in to register a Shortcut key");
    if (!/^[A-Za-z0-9_-]{40,}$/.test(secret)) throw new Error("Use a random key with at least 40 letters, numbers, _ or -");
    const cleanLabel = label.trim();
    if (!cleanLabel || cleanLabel.length > 80) throw new Error("Enter a key label up to 80 characters");
    const existing = await ctx.db.query("shortcutKeys").withIndex("by_userId", q => q.eq("userId", userId)).take(20);
    if (existing.length >= 20) throw new Error("You can register up to 20 Shortcut keys");
    await ctx.db.insert("shortcutKeys", { userId, keyHash: await hash(secret), label: cleanLabel });
    return null;
  },
});

export const revokeKey = mutation({
  args: { keyId: v.id("shortcutKeys") },
  returns: v.null(),
  handler: async (ctx, { keyId }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Sign in to manage Shortcut keys");
    const key = await ctx.db.get(keyId);
    if (key?.userId !== userId) throw new Error("Shortcut key not found");
    await ctx.db.delete(keyId);
    return null;
  },
});

export const listKeys = query({
  args: {},
  returns: v.array(v.object({ id: v.id("shortcutKeys"), label: v.string(), createdAt: v.number() })),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Sign in to manage Shortcut keys");
    const keys = await ctx.db.query("shortcutKeys").withIndex("by_userId", q => q.eq("userId", userId)).take(20);
    return keys.map(key => ({ id: key._id, label: key.label, createdAt: key._creationTime }));
  },
});

export const authenticate = internalQuery({
  args: { secret: v.string() },
  returns: v.union(v.id("users"), v.null()),
  handler: async (ctx, { secret }) => {
    if (!/^[A-Za-z0-9_-]{40,}$/.test(secret)) return null;
    const keyHash = await hash(secret);
    const key = await ctx.db.query("shortcutKeys").withIndex("by_keyHash", q => q.eq("keyHash", keyHash)).unique();
    return key?.userId ?? null;
  },
});

export const record = internalMutation({
  args: {
    userId: v.id("users"), organizationId: v.id("organizations"), accountId: v.id("accounts"),
    kind: v.union(v.literal("income"), v.literal("expense")), amount: v.number(), date: v.string(),
    description: v.string(), reference: v.string(), category: v.string(),
  },
  returns: v.id("entries"),
  handler: async (ctx, args) => {
    const org = await ctx.db.get(args.organizationId);
    if (!org) throw new Error("Organization not found");
    const claim = org.owner === `user:${args.userId}` ? null : await ctx.db.query("workspaceClaims").withIndex("by_legacyOwner", q => q.eq("legacyOwner", org.owner)).unique();
    if (org.owner !== `user:${args.userId}` && claim?.userId !== args.userId) throw new Error("Organization not found");
    const account = await ctx.db.get(args.accountId);
    if (!account || account.organizationId !== args.organizationId) throw new Error("Account not found in this organization");
    if (!Number.isSafeInteger(args.amount) || args.amount <= 0) throw new Error("Amount must be a positive whole number");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(args.date) || Number.isNaN(Date.parse(`${args.date}T00:00:00Z`)) || new Date(`${args.date}T00:00:00Z`).toISOString().slice(0, 10) !== args.date) throw new Error("Date must be a real date in YYYY-MM-DD format");
    const description = args.description.trim();
    const reference = args.reference.trim();
    const category = args.category.trim();
    if (!description || description.length > 500) throw new Error("Description is required (up to 500 characters)");
    if (!reference || reference.length > 80) throw new Error("A unique transaction reference is required (up to 80 characters)");
    if (category.length > 200) throw new Error("Category must be at most 200 characters");
    const duplicates = await ctx.db.query("entries").withIndex("by_accountId_and_reference", q => q.eq("accountId", args.accountId).eq("reference", reference)).take(1);
    if (duplicates.length) throw new Error("Reference already exists in this account");
    return insertShortcutMovement(ctx, {
      organizationId: args.organizationId, accountId: args.accountId, kind: args.kind,
      amount: args.amount, date: args.date, description,
      reference, category, member: "", period: "",
    });
  },
});
