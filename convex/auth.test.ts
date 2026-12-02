/// <reference types="vite/client" />
import { expect, test, vi } from "vitest";
import { convexTest } from "convex-test";
import { registerPasskey } from "@convex-dev/auth/components/passkey/test";
import { registerUsername } from "@convex-dev/auth/components/username/test";
import { registerPassword } from "@convex-dev/auth/components/password/test";
import { sessionIdentity } from "@convex-dev/auth/test";
import aggregateTest from "@convex-dev/aggregate/test";
import { registerAuth, signedIn } from "../tests/convexAuth";
import { softwarePasskey } from "../tests/passkeyAuthenticator";
import schema from "./schema";
import { api } from "./_generated/api";
const modules = import.meta.glob("./**/*.ts");
function setup() {
  const t = convexTest(schema, modules);
  registerAuth(t); aggregateTest.register(t);
  return t;
}
test("email/password login shares accounts across independent sessions and rejects wrong passwords", async () => {
  const t = setup(); registerPassword(t); registerUsername(t);
  const credentials = { username: "member@example.com", password: "Bcounting-strong-2026!" };
  const signup = await t.mutation(api.auth.signUpWithUsernamePassword, credentials);
  expect(signup.status).toBe("complete");
  if (signup.status !== "complete") return;
  const web = t.withIdentity(sessionIdentity(signup.tokens));
  const orgId = await web.mutation(api.accounting.createOrganization, { name: "Shared email books" });
  const login = await t.mutation(api.auth.signInWithUsernamePassword, credentials);
  expect(login.status).toBe("complete");
  if (login.status !== "complete") return;
  expect(login.tokens.userId).toBe(signup.tokens.userId);
  const desktop = t.withIdentity(sessionIdentity(login.tokens));
  expect((await desktop.query(api.accounting.list, {}))[0]._id).toBe(orgId);
  expect((await t.mutation(api.auth.signInWithUsernamePassword, { ...credentials, password: "wrong-password-value" })).status).toBe("error");
  expect((await t.mutation(api.auth.signUpWithUsernamePassword, credentials)).status).toBe("error");
  await desktop.mutation(api.auth.signOut, { refreshToken: login.tokens.refreshToken });
  await expect(desktop.query(api.accounting.list, {})).rejects.toThrow("Sign in");
  expect((await web.query(api.accounting.list, {}))[0]._id).toBe(orgId);
});
test("real passkey registration and login resolve to the same workspace, and sign-out revokes access", async () => {
  const t = setup(); registerPasskey(t); registerUsername(t);
  const passkey = await softwarePasskey();
  const start = await t.mutation(api.auth.startSignInWithUsernamePasskey, { username: "alice" });
  if (!start.success || start.step !== "register") throw new Error("Expected registration");
  const signup = await t.mutation(api.auth.finishSignUpWithUsernamePasskey, { username: "alice", response: passkey.registration(start.options.challenge) });
  expect(signup.status).toBe("complete");
  if (signup.status !== "complete") return;
  const web = t.withIdentity(sessionIdentity(signup.tokens));
  const orgId = await web.mutation(api.accounting.createOrganization, { name: "Shared books" });
  await web.mutation(api.accounting.createAccount, { organizationId: orgId, name: "Bank", kind: "bank", openingBalance: 100, openingDate: "2026-11-18" });
  const loginStart = await t.mutation(api.auth.startSignInWithUsernamePasskey, { username: "alice" });
  if (!loginStart.success || loginStart.step !== "authenticate") throw new Error("Expected authentication");
  const login = await t.mutation(api.auth.finishSignInWithUsernamePasskey, { response: await passkey.assertion(loginStart.options.challenge) });
  expect(login.status).toBe("complete");
  if (login.status !== "complete") return;
  const desktop = t.withIdentity(sessionIdentity(login.tokens));
  expect(login.tokens.userId).toBe(signup.tokens.userId);
  expect((await desktop.query(api.accounting.list, {}))[0].accounts[0].name).toBe("Bank");
  await desktop.mutation(api.auth.signOut, { refreshToken: login.tokens.refreshToken });
  await expect(desktop.query(api.accounting.list, {})).rejects.toThrow("Sign in");
  expect((await web.query(api.accounting.list, {}))[0]._id).toBe(orgId);
});
test("legacy claims preserve account ids and prevent access with a copied owner argument", async () => {
  const t = setup(), alice = await signedIn(t), bob = await signedIn(t), legacyKey = "c".repeat(64);
  const id = await t.run(ctx => ctx.db.insert("organizations", { owner: legacyKey, name: "Existing club" }));
  const accountId = await t.run(ctx => ctx.db.insert("accounts", { organizationId: id, name: "Cash", kind: "cash" }));
  await expect(t.query(api.accounting.list, { owner: legacyKey })).rejects.toThrow("Sign in");
  await expect(bob.client.mutation(api.accounting.createAccount, { organizationId: id, name: "Stolen", kind: "cash" })).rejects.toThrow("Organization not found");
  await alice.client.mutation(api.workspaces.claimLegacy, { legacyKey });
  await alice.client.mutation(api.workspaces.claimLegacy, { legacyKey });
  expect((await alice.client.query(api.accounting.list, {}))[0].accounts[0]._id).toBe(accountId);
  expect(await bob.client.query(api.accounting.list, {})).toEqual([]);
  await expect(bob.client.query(api.accounting.list, { owner: legacyKey })).rejects.toThrow("Organization not found");
  await expect(bob.client.mutation(api.workspaces.claimLegacy, { legacyKey })).rejects.toThrow("another account");
  await expect(t.mutation(api.accounting.uploadUrl, {})).rejects.toThrow("Sign in");
});
test("desktop handoff requires approval and a separate polling secret, expires, and can only be consumed once", async () => {
  vi.useFakeTimers();
  try {
    const t = setup(), alice = await signedIn(t);
    const approvalToken = "a".repeat(64), pollingToken = "b".repeat(64);
    const hash = async (text: string) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))), b => b.toString(16).padStart(2, "0")).join("");
    const args = { approvalHash: await hash(approvalToken), pollingHash: await hash(pollingToken), publicKey: "p".repeat(392) };
    await t.mutation(api.desktopAuth.begin, args);
    expect(await t.mutation(api.desktopAuth.consume, { pollingToken })).toBeNull();
    await expect(t.mutation(api.desktopAuth.approve, { approvalToken, encryptedToken: "YWJj" })).rejects.toThrow("Sign in");
    await expect(t.mutation(api.desktopAuth.consume, { pollingToken: approvalToken })).rejects.toThrow("expired");
    await alice.client.mutation(api.desktopAuth.approve, { approvalToken, encryptedToken: "YWJj" });
    await expect(alice.client.mutation(api.desktopAuth.approve, { approvalToken, encryptedToken: "YWJj" })).rejects.toThrow("already used");
    expect(await t.mutation(api.desktopAuth.consume, { pollingToken })).toBe("YWJj");
    await expect(t.mutation(api.desktopAuth.consume, { pollingToken })).rejects.toThrow("expired");
    await t.mutation(api.desktopAuth.begin, args);
    vi.advanceTimersByTime(5 * 60 * 1000 + 1);
    await expect(t.mutation(api.desktopAuth.details, { approvalToken })).rejects.toThrow("expired");
    await t.finishAllScheduledFunctions(() => vi.runAllTimers());
  } finally { vi.useRealTimers(); }
});
