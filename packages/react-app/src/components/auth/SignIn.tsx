import { useEffect, useRef, useState } from "react";
import { useAuthActions } from "@convex-dev/auth/react";
import { useSignInWithUsernamePasskey } from "@convex-dev/auth/methods/username-passkey/react";
import { useSignInWithUsernamePassword, useSignUpWithUsernamePassword } from "@convex-dev/auth/methods/username-password/react";
import { startAuthentication, startRegistration } from "@simplewebauthn/browser";
import { useConvex } from "convex/react";
import { ConvexHttpClient } from "convex/browser";
import { api } from "../../../../../convex/_generated/api";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { digest, encryptRefreshToken, fromBase64, isDesktop, toBase64, token, webSignInUrl } from "./desktopSession";

function message(error: { error: string }) {
  switch (error.error) {
    case "CEREMONY_ABORTED": return "Passkey sign-in was cancelled. Please try again.";
    case "WEBAUTHN_UNSUPPORTED": return "This browser does not support passkeys. Open B Counting in a browser with passkey support.";
    case "USERNAME_TOO_SHORT": return "Choose a longer username (at least 3 characters).";
    case "USERNAME_HAS_INVALID_CHARACTERS": return "Use letters, numbers, underscores or hyphens for your username.";
    case "UNKNOWN_CREDENTIAL": return "This passkey does not belong to that account.";
    default: return "Could not sign in. Check your username and try your passkey again.";
  }
}
function Frame({ children }: { children: React.ReactNode }) {
  return <main className="flex min-h-svh items-center justify-center bg-background p-6 text-foreground"><section aria-label="B Counting sign-in" className="w-full max-w-md space-y-5 rounded-2xl border bg-card p-6"><h1 className="text-2xl font-semibold">B Counting</h1>{children}</section></main>;
}
function EmailPasswordSignIn({ onPasskey }: { onPasskey: () => void }) {
  const { signIn, pending: signingIn } = useSignInWithUsernamePassword(api.auth);
  const { signUp, pending: signingUp } = useSignUpWithUsernamePassword(api.auth);
  const [creating, setCreating] = useState(false), [email, setEmail] = useState(""), [password, setPassword] = useState(""), [confirmation, setConfirmation] = useState(""), [error, setError] = useState("");
  const busy = signingIn || signingUp;
  return <Frame><p>Sign in with the same email and password on the web and desktop to access your accounts.</p>
    <form className="space-y-4" onSubmit={async event => {
      event.preventDefault(); setError("");
      if (creating && password !== confirmation) { setError("Passwords do not match."); return; }
      try {
        const result = await (creating ? signUp : signIn)({ username: email.trim().toLowerCase(), password });
        if (result.status === "complete") { setPassword(""); setConfirmation(""); return; }
        const code = result.userError.error;
        if (code === "PASSWORD_TOO_SHORT") setError(`Use at least ${result.userError.minimumLength} characters for your password.`);
        else if (code === "PASSWORD_TOO_COMMON") setError("Choose a less common password.");
        else if (code === "USERNAME_TAKEN") setError("An account with this email already exists. Sign in instead.");
        else if (code === "RATE_LIMITED") setError("Too many attempts. Wait a moment and try again.");
        else if (code === "PASSWORD_TOO_LONG") setError("Passwords must be at most 100 characters.");
        else if (code === "PASSWORD_HAS_SURROUNDING_WHITESPACE") setError("Your password cannot start or end with whitespace.");
        else setError("Could not sign in. Check your email and password.");
      } catch { setError("Could not connect. Please try again."); }
    }}>
      <Label htmlFor="sign-in-email">Email</Label><Input id="sign-in-email" name="email" type="email" autoComplete="username" value={email} maxLength={100} onChange={event => setEmail(event.target.value)} disabled={busy} required autoFocus />
      <Label htmlFor="sign-in-password">Password</Label><Input id="sign-in-password" name="password" type="password" autoComplete={creating ? "new-password" : "current-password"} value={password} onChange={event => setPassword(event.target.value)} minLength={creating ? 10 : undefined} maxLength={100} disabled={busy} required />
      {creating && <><Label htmlFor="confirm-password">Confirm password</Label><Input id="confirm-password" name="confirm-password" type="password" autoComplete="new-password" value={confirmation} onChange={event => setConfirmation(event.target.value)} disabled={busy} required /></>}
      {creating && <p className="text-sm text-muted-foreground">Use at least 10 characters.</p>}
      {error && <p role="alert">{error}</p>}
      <Button className="w-full" type="submit" disabled={busy}>{busy ? "Please wait…" : creating ? "Create account" : "Sign in"}</Button>
    </form>
    <Button variant="ghost" className="w-full" disabled={busy} onClick={() => { setCreating(!creating); setPassword(""); setConfirmation(""); setError(""); }}>{creating ? "Already have an account? Sign in" : "Create a new account"}</Button>
    <Button variant="outline" className="w-full" disabled={busy} onClick={onPasskey}>Use a passkey instead</Button>
  </Frame>;
}
function PasskeySignIn() {
  const { signIn, pending, autofill } = useSignInWithUsernamePasskey(api.auth);
  const [username, setUsername] = useState("");
  const [error, setError] = useState("");
  return <Frame><p>Sign in with the same username and passkey on every device. A new username creates an account.</p><form className="space-y-4" onSubmit={async event => {
    event.preventDefault(); setError("");
    try { const result = await signIn({ username }); if (result.status === "error") setError(message(result.userError)); }
    catch { setError("Could not connect. Please try again."); }
  }}><Label htmlFor="sign-in-username">Username</Label><Input id="sign-in-username" value={username} onChange={event => setUsername(event.target.value)} autoComplete="username webauthn" required disabled={pending} autoFocus />
    {(error || autofill.lastError) && <p role="alert">{error || message(autofill.lastError!)}</p>}
    <Button className="w-full" type="submit" disabled={pending}>{pending ? "Waiting for your passkey…" : "Continue with a passkey"}</Button>
  </form></Frame>;
}
function DesktopSignIn() {
  const convex = useConvex();
  const { setSession } = useAuthActions();
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [code, setCode] = useState("");
  const generation = useRef(0);
  useEffect(() => () => { generation.current++; }, []);
  async function begin() {
    const current = ++generation.current;
    setBusy(true); setError(""); setCode("");
    try {
      const url = webSignInUrl();
      const approvalToken = token(), pollingToken = token();
      const pair = await crypto.subtle.generateKey({ name: "RSA-OAEP", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["encrypt", "decrypt"]);
      const publicKey = toBase64(await crypto.subtle.exportKey("spki", pair.publicKey));
      await convex.mutation(api.desktopAuth.begin, { approvalHash: await digest(approvalToken), pollingHash: await digest(pollingToken), publicKey });
      if (current !== generation.current) return;
      url.hash = `desktop-sign-in=${approvalToken}`;
      setCode(approvalToken.slice(-8).toUpperCase());
      const desktop = window as Window & { __TAURI__?: { core: { invoke: (name: string, args: { url: string }) => Promise<void> } } };
      if (!desktop.__TAURI__) throw new Error("Open B Counting in the desktop app.");
      await desktop.__TAURI__.core.invoke("open_auth_browser", { url: url.toString() });
      const deadline = Date.now() + 5 * 60 * 1000;
      while (current === generation.current && Date.now() < deadline) {
        await new Promise(resolve => setTimeout(resolve, 1500));
        if (current !== generation.current) return;
        const encrypted = await convex.mutation(api.desktopAuth.consume, { pollingToken });
        if (!encrypted) continue;
        const decrypted = await crypto.subtle.decrypt({ name: "RSA-OAEP" }, pair.privateKey, fromBase64(encrypted));
        const result = await convex.mutation(api.auth.refreshSession, { refreshToken: new TextDecoder().decode(decrypted) });
        if (result.kind !== "rotated") throw new Error("The sign-in session expired. Try again.");
        if (current !== generation.current) { await convex.mutation(api.auth.signOut, { refreshToken: result.tokens.refreshToken }); return; }
        await setSession(result.tokens);
        return;
      }
      if (current === generation.current) throw new Error("Sign-in timed out. Please try again.");
    } catch (cause) {
      if (current === generation.current) setError(cause instanceof Error ? cause.message : "Could not sign in.");
    } finally { if (current === generation.current) setBusy(false); }
  }
  return <Frame><p>Use your passkey in the browser to sign in to the same accounts as the web app.</p>
    {code && <p role="status">Match this code in the browser: <strong className="font-mono">{code}</strong></p>}
    {error && <p role="alert">{error}</p>}
    <Button className="w-full" disabled={busy} onClick={() => void begin()}>{busy ? "Waiting for browser sign-in…" : "Sign in with a passkey"}</Button>
    {busy && <Button variant="outline" onClick={() => { generation.current++; setBusy(false); setCode(""); }}>Cancel</Button>}
  </Frame>;
}

/** A fresh passkey session is encrypted to the desktop. It is never adopted by this browser. */
export function DesktopApproval({ approvalToken }: { approvalToken: string }) {
  const convex = useConvex();
  const [username, setUsername] = useState(""), [error, setError] = useState(""), [busy, setBusy] = useState(false), [done, setDone] = useState(false);
  return <Frame>{done ? <p role="status">Desktop sign-in approved. Return to B Counting. You can close this tab.</p> : <>
    <p>Sign in to the B Counting desktop app. Continue only if its code matches:</p><p className="font-mono text-xl">{approvalToken.slice(-8).toUpperCase()}</p>
    <form className="space-y-4" onSubmit={async event => {
      event.preventDefault(); setBusy(true); setError("");
      let refreshToken: string | undefined;
      try {
        const { publicKey } = await convex.mutation(api.desktopAuth.details, { approvalToken });
        const start = await convex.mutation(api.auth.startSignInWithUsernamePasskey, { username });
        if (!start.success) { setError(message(start.userError)); return; }
        const result = start.step === "register"
          ? await convex.mutation(api.auth.finishSignUpWithUsernamePasskey, { username, response: await startRegistration({ optionsJSON: start.options }) })
          : await convex.mutation(api.auth.finishSignInWithUsernamePasskey, { response: await startAuthentication({ optionsJSON: start.options }) });
        if (result.status !== "complete") { setError(message(result.userError)); return; }
        refreshToken = result.tokens.refreshToken;
        const client = new ConvexHttpClient(import.meta.env.VITE_CONVEX_URL!);
        client.setAuth(result.tokens.accessToken);
        await client.mutation(api.desktopAuth.approve, { approvalToken, encryptedToken: await encryptRefreshToken(publicKey, refreshToken) });
        refreshToken = undefined;
        setDone(true);
        window.history.replaceState(null, "", window.location.pathname + window.location.search);
      } catch { setError("Could not approve sign-in. Check your passkey or start again in the desktop app."); }
      finally {
        if (refreshToken) await convex.mutation(api.auth.signOut, { refreshToken }).catch(() => {});
        setBusy(false);
      }
    }}><Label htmlFor="desktop-username">Username</Label><Input id="desktop-username" value={username} onChange={event => setUsername(event.target.value)} autoComplete="username" disabled={busy} required autoFocus />
      {error && <p role="alert">{error}</p>}<Button className="w-full" type="submit" disabled={busy}>{busy ? "Waiting for your passkey…" : "Approve desktop sign-in with a passkey"}</Button>
    </form></>}
  </Frame>;
}
export function SignIn() {
  const [passkey, setPasskey] = useState(false);
  if (!passkey) return <EmailPasswordSignIn onPasskey={() => setPasskey(true)} />;
  return <><div className="fixed left-4 top-4 z-10"><Button variant="outline" onClick={() => setPasskey(false)}>Use email and password</Button></div>{isDesktop() ? <DesktopSignIn /> : <PasskeySignIn />}</>;
}
