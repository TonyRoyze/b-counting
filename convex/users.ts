import { v } from "convex/values";
import { internalMutation } from "./_generated/server";
export const createUser = internalMutation({
  args: { method: v.object({ name: v.union(v.literal("usernamePasskey"), v.literal("usernamePassword")), profile: v.object({}) }) },
  returns: v.id("users"),
  handler: async ctx => ctx.db.insert("users", {}),
});
