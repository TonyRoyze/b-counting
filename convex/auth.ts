import { setupConvexAuth } from "@convex-dev/auth/server";
import { setupUsernamePasskey } from "@convex-dev/auth/methods/username-passkey/server";
import { setupUsernamePassword } from "@convex-dev/auth/methods/username-password/server";
import { components, internal } from "./_generated/api";
import { env } from "./_generated/server";

const auth = setupConvexAuth({ component: components.auth });
export const { signOut, refreshSession, isAuthenticated } = auth;
// Email is the login identifier. Delivery/verification is deliberately not claimed:
// this password method works on desktop without an external mail service.
export const { signUpWithUsernamePassword, signInWithUsernamePassword, changePassword } = setupUsernamePassword(auth, {
  component: components.authPassword, usernameComponent: components.authUsername,
}).attachUserCallbacks({ createUser: internal.users.createUser });
export const {
  startSignInWithUsernamePasskey, startAutofillSignInWithUsernamePasskey,
  finishSignUpWithUsernamePasskey, finishSignInWithUsernamePasskey,
  listPasskeys, renamePasskey, startAddPasskey, verifyAddPasskey,
  finishAddPasskey, startRemovePasskey, finishRemovePasskey,
} = setupUsernamePasskey(auth, {
  component: components.authPasskey, usernameComponent: components.authUsername,
  rpId: env.AUTH_RP_ID ?? "localhost",
  origin: (env.AUTH_ORIGINS ?? "http://localhost:5173").split(",").map(origin => origin.trim()),
  rpName: "B Counting",
}).attachUserCallbacks({ createUser: internal.users.createUser });
