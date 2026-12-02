import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
export const attachment = v.object({
  storageId: v.id("_storage"),
  name: v.string(),
  type: v.string(),
  compressed: v.boolean(),
});
export const entryKind = v.union(
  v.literal("income"),
  v.literal("expense"),
  v.literal("opening"),
  v.literal("transfer-in"),
  v.literal("transfer-out"),
);
export default defineSchema({
  users: defineTable({}),
  workspaceClaims: defineTable({ legacyOwner: v.string(), userId: v.id("users") })
    .index("by_legacyOwner", ["legacyOwner"])
    .index("by_userId", ["userId"]),
  desktopSignIns: defineTable({
    approvalHash: v.string(), pollingHash: v.string(), publicKey: v.string(),
    expiresAt: v.number(), encryptedToken: v.optional(v.string()), approved: v.boolean(),
  }).index("by_approvalHash", ["approvalHash"]).index("by_pollingHash", ["pollingHash"]),
  organizations: defineTable({ owner: v.string(), name: v.string() }).index(
    "by_owner",
    ["owner"],
  ),
  members: defineTable({
    organizationId: v.id("organizations"),
    name: v.string(),
    isNew: v.boolean(),
    ledgerName: v.string(),
    familyOf: v.optional(v.id("members")),
  }).index("by_organizationId", ["organizationId"]),
  accounts: defineTable({
    organizationId: v.id("organizations"),
    name: v.string(),
    kind: v.union(v.literal("cash"), v.literal("bank")),
  }).index("by_organizationId", ["organizationId"]),
  entries: defineTable({
    organizationId: v.id("organizations"),
    accountId: v.id("accounts"),
    kind: entryKind,
    transferId: v.optional(v.id("transfers")),
    amount: v.number(),
    description: v.string(),
    date: v.string(),
    category: v.string(),
    reference: v.string(),
    member: v.string(),
    period: v.string(),
    attachment: v.optional(attachment),
    importKey: v.optional(v.string()),
  })
    .index("by_transferId", ["transferId"])
    .index("by_organizationId_and_category", ["organizationId", "category"])
    .index("by_accountId_and_importKey", ["accountId", "importKey"])
    .index("by_organizationId", ["organizationId"])
    .index("by_accountId_and_reference", ["accountId", "reference"])
    .index("by_accountId_and_kind", ["accountId", "kind"])
    .index("by_accountId", ["accountId"]),
  transfers: defineTable({
    organizationId: v.id("organizations"),
    fromAccountId: v.id("accounts"),
    toAccountId: v.id("accounts"),
    amount: v.number(),
    date: v.string(),
    reference: v.string(),
    description: v.string(),
  }).index("by_organizationId", ["organizationId"]),
  uploads: defineTable({
    owner: v.string(),
    storageId: v.id("_storage"),
  }).index("by_storageId", ["storageId"]),
  shortcutKeys: defineTable({
    userId: v.id("users"),
    keyHash: v.string(),
    label: v.string(),
  }).index("by_userId", ["userId"]).index("by_keyHash", ["keyHash"]),
});
