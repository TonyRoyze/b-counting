import { registerCore, sessionIdentity } from "@convex-dev/auth/test";
import type { TestConvex } from "convex-test";
import type schema from "../convex/schema";
import { components } from "../convex/_generated/api";

/** Test-only sessions exercise the real session lookup and revocation path. */
export function registerAuth(t: TestConvex<typeof schema>) { registerCore(t); }
export async function signedIn(t: TestConvex<typeof schema>) {
  const userId = await t.run(ctx => ctx.db.insert("users", {}));
  const tokens = await t.run(ctx => ctx.runMutation(components.auth.public._internal_dangerous_signIn, {
    userId, componentPath: "authPasskey", claims: { method: "usernamePasskey", profile: {} },
    accessTokenTtlSeconds: 60, refreshInactivityTimeoutSeconds: 2592000, sessionMaxLifetimeSeconds: 2592000,
  }));
  return { client: t.withIdentity(sessionIdentity(tokens)), userId, tokens };
}
