import { v } from "convex/values";
import { mutation, internalMutation } from "./_generated/server";
import { internal } from "./_generated/api";
import { requireUser } from "./workspaces";

const lifetime = 5 * 60 * 1000;
async function hash(token: string) {
  if (!/^[a-f0-9]{64}$/.test(token)) throw new Error("Invalid sign-in request");
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, "0")).join("");
}
export const begin = mutation({
  args: { approvalHash: v.string(), pollingHash: v.string(), publicKey: v.string() }, returns: v.null(),
  handler: async (ctx, args) => {
    if (![args.approvalHash, args.pollingHash].every(value => /^[a-f0-9]{64}$/.test(value)) || args.publicKey.length > 1000 || args.publicKey.length < 200)
      throw new Error("Invalid sign-in request");
    for (const [index, field, value] of [["by_approvalHash", "approvalHash", args.approvalHash], ["by_pollingHash", "pollingHash", args.pollingHash]] as const) {
      if (await ctx.db.query("desktopSignIns").withIndex(index, q => q.eq(field, value)).first()) throw new Error("Sign-in request already exists");
    }
    const id = await ctx.db.insert("desktopSignIns", { ...args, expiresAt: Date.now() + lifetime, approved: false });
    await ctx.scheduler.runAfter(lifetime, internal.desktopAuth.remove, { id });
    return null;
  },
});
export const details = mutation({
  args: { approvalToken: v.string() }, returns: v.object({ publicKey: v.string() }),
  handler: async (ctx, { approvalToken }) => {
    const approvalHash = await hash(approvalToken);
    const request = await ctx.db.query("desktopSignIns").withIndex("by_approvalHash", q => q.eq("approvalHash", approvalHash)).unique();
    if (!request || request.expiresAt <= Date.now() || request.approved) throw new Error("Sign-in request expired or already used. Start again in the desktop app.");
    return { publicKey: request.publicKey };
  },
});
export const approve = mutation({
  args: { approvalToken: v.string(), encryptedToken: v.string() }, returns: v.null(),
  handler: async (ctx, { approvalToken, encryptedToken }) => {
    await requireUser(ctx);
    const approvalHash = await hash(approvalToken);
    const request = await ctx.db.query("desktopSignIns").withIndex("by_approvalHash", q => q.eq("approvalHash", approvalHash)).unique();
    if (!request || request.expiresAt <= Date.now() || request.approved) throw new Error("Sign-in request expired or already used");
    if (!/^[A-Za-z0-9+/=]+$/.test(encryptedToken) || encryptedToken.length > 600) throw new Error("Invalid encrypted session");
    await ctx.db.patch(request._id, { encryptedToken, approved: true });
    return null;
  },
});
export const consume = mutation({
  args: { pollingToken: v.string() }, returns: v.union(v.string(), v.null()),
  handler: async (ctx, { pollingToken }) => {
    const pollingHash = await hash(pollingToken);
    const request = await ctx.db.query("desktopSignIns").withIndex("by_pollingHash", q => q.eq("pollingHash", pollingHash)).unique();
    if (!request || request.expiresAt <= Date.now()) throw new Error("Sign-in request expired. Start again.");
    if (!request.approved) return null;
    await ctx.db.delete(request._id);
    return request.encryptedToken ?? null;
  },
});
export const remove = internalMutation({
  args: { id: v.id("desktopSignIns") }, returns: v.null(),
  handler: async (ctx, { id }) => { if (await ctx.db.get(id)) await ctx.db.delete(id); return null; },
});
