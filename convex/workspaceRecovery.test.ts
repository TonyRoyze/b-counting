/// <reference types="vite/client" />
import { expect, test } from "vitest";
import { convexTest } from "convex-test";
import aggregateTest from "@convex-dev/aggregate/test";
import schema from "./schema";
import { api, internal } from "./_generated/api";
import { registerAuth, signedIn } from "../tests/convexAuth";
const modules = import.meta.glob("./**/*.ts");
test("recovers both legacy organisations and their empty orphan bank without changing ids or transactions", async () => {
  const t = convexTest(schema, modules); registerAuth(t); aggregateTest.register(t);
  const user = await signedIn(t);
  const { lions, slcb, bank } = await t.run(async ctx => {
    const old = await ctx.db.insert("organizations", { owner: "a".repeat(64), name: "Old Lions Club" });
    const bank = await ctx.db.insert("accounts", { organizationId: old, name: "Commercial Bank", kind: "bank" });
    await ctx.db.delete(old);
    const lions = await ctx.db.insert("organizations", { owner: "a".repeat(64), name: "Lions Club" });
    const slcb = await ctx.db.insert("organizations", { owner: "b".repeat(64), name: "SLCB" });
    return { lions, slcb, bank };
  });
  const args = { userId: user.userId, organizationIds: [lions, slcb], orphanAccount: { accountId: bank, organizationId: lions }, apply: false };
  expect(await t.mutation(internal.migrations.repairLegacyWorkspace, args)).toEqual({ claimsCreated: 2, accountsReattached: 1 });
  expect(await user.client.query(api.accounting.list, {})).toEqual([]);
  expect(await t.mutation(internal.migrations.repairLegacyWorkspace, { ...args, apply: true })).toEqual({ claimsCreated: 2, accountsReattached: 1 });
  const orgs = await user.client.query(api.accounting.list, {});
  expect(orgs.map(org => org.name).sort()).toEqual(["Lions Club", "SLCB"]);
  expect(orgs.find(org => org._id === lions)?.accounts[0]._id).toBe(bank);
  expect(orgs.every(org => org.entryCount === 0)).toBe(true);
  expect(await t.mutation(internal.migrations.repairLegacyWorkspace, { ...args, apply: true })).toEqual({ claimsCreated: 0, accountsReattached: 0 });
  const stranger = await signedIn(t);
  await expect(t.mutation(internal.migrations.repairLegacyWorkspace, { ...args, userId: stranger.userId, apply: true })).rejects.toThrow("another account");
  expect(await stranger.client.query(api.accounting.list, {})).toEqual([]);
});

test("recovery refuses to move live accounts or accounts with ledger entries and leaves claims unchanged", async () => {
  const t = convexTest(schema, modules); registerAuth(t);
  const user = await signedIn(t);
  const { original, destination, bank } = await t.run(async ctx => {
    const original = await ctx.db.insert("organizations", { owner: "a".repeat(64), name: "Original" });
    const destination = await ctx.db.insert("organizations", { owner: "b".repeat(64), name: "Destination" });
    const bank = await ctx.db.insert("accounts", { organizationId: original, name: "Bank", kind: "bank" });
    return { original, destination, bank };
  });
  const args = { userId: user.userId, organizationIds: [destination], orphanAccount: { accountId: bank, organizationId: destination }, apply: true };
  await expect(t.mutation(internal.migrations.repairLegacyWorkspace, args)).rejects.toThrow("existing organisation");
  await t.run(async ctx => {
    await ctx.db.delete(original);
    await ctx.db.insert("entries", { organizationId: original, accountId: bank, kind: "income", amount: 100, date: "2026-11-18", description: "Preserve", category: "", reference: "R1", member: "", period: "" });
  });
  await expect(t.mutation(internal.migrations.repairLegacyWorkspace, args)).rejects.toThrow("has transactions");
  expect(await t.run(ctx => ctx.db.query("workspaceClaims").withIndex("by_userId", q => q.eq("userId", user.userId)).first())).toBeNull();
  expect((await t.run(ctx => ctx.db.get(bank)))?.organizationId).toBe(original);
});
