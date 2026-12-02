/// <reference types="vite/client" />
import { expect, test } from "vitest";
import { convexTest } from "convex-test";
import schema from "./schema";
import { api } from "./_generated/api";
import { registerAuth, signedIn } from "../tests/convexAuth";

const modules = import.meta.glob("./**/*.ts");

test("fee status uses live ledger entries, exact names, period and family links", async () => {
  const root = convexTest(schema, modules);
  registerAuth(root);
  const { client } = await signedIn(root);
  const stranger = (await signedIn(root)).client;
  const organizationId = await client.mutation(api.accounting.createOrganization, { name: "Club" });
  const accountId = await root.run(ctx => ctx.db.insert("accounts", { organizationId, name: "Bank", kind: "bank" }));
  const primary = await client.mutation(api.members.save, { organizationId, name: "Primary", ledgerName: "Primary Full Name", isNew: false });
  const family = await client.mutation(api.members.save, { organizationId, name: "Family", ledgerName: "", isNew: false, familyOf: primary });
  await client.mutation(api.members.save, { organizationId, name: "New dependant", ledgerName: "", isNew: true, familyOf: primary });
  await client.mutation(api.members.save, { organizationId, name: "New member", ledgerName: "", isNew: true });
  await expect(client.mutation(api.members.save, { organizationId, memberId: primary, name: "Primary", ledgerName: "", isNew: false, familyOf: family })).rejects.toThrow("eligible");
  await expect(stranger.query(api.members.fees, { organizationId, period: "2025/26" })).rejects.toThrow("Organisation not found");
  await root.run(async ctx => {
    const entry = { organizationId, accountId, kind: "income" as const, amount: 1500000, description: "Fee", date: "2026-04-11", reference: "", member: " PRIMARY  FULL NAME ", period: "2025/26", category: "Membership fees" };
    await ctx.db.insert("entries", entry);
    await ctx.db.insert("entries", { ...entry, member: "Unmatched", amount: 3000000 });
    await ctx.db.insert("entries", { ...entry, period: "2026/27", amount: 3000000 });
    await ctx.db.insert("entries", { ...entry, category: "Registration fees", member: "New dependant", period: "", amount: 750000 });
  });
  const { rows, unmatchedNames } = await client.query(api.members.fees, { organizationId, period: "2025/26" });
  expect(rows.map(row => [row.member.name, row.membershipDue, row.registrationDue, row.membershipPaid, row.unallocatedFees])).toEqual([
    ["Primary", 3000000, 0, 1500000, 0],
    ["Family", 1500000, 0, 0, 0],
    ["New dependant", 1500000, 750000, 0, 750000],
    ["New member", 3000000, 1500000, 0, 0],
  ]);
  expect(unmatchedNames).toEqual(["Unmatched"]);
  await client.mutation(api.members.save, { organizationId, memberId: family, name: "Family", ledgerName: "", isNew: false });
  expect((await client.query(api.members.fees, { organizationId, period: "2025/26" })).rows.find(row => row.member._id === family)?.membershipDue).toBe(3000000);
});
