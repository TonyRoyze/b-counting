import { useState } from "react";
import { useAuthActions } from "@convex-dev/auth/react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../../../../convex/_generated/api";
import { AppSidebarLayout } from "../AppSidebarLayout";
import { Button } from "../ui/button";

export function WorkspaceAccess() {
  const { signOut } = useAuthActions();
  const [legacyKey] = useState(() => localStorage.getItem("b-counting-workspace-key"));
  const status = useQuery(api.workspaces.legacyStatus, legacyKey && /^[a-f0-9]{64}$/.test(legacyKey) ? { legacyKey } : "skip");
  const claim = useMutation(api.workspaces.claimLegacy);
  const [dismissed, setDismissed] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState("");
  if (legacyKey && status === undefined && /^[a-f0-9]{64}$/.test(legacyKey)) return <p role="status" className="p-8">Checking your existing workspace…</p>;
  if (status === "available" && !dismissed) return <main className="mx-auto max-w-md space-y-4 p-8"><h1 className="text-2xl font-semibold">Link your existing accounts</h1><p>This device has a B Counting workspace. Link it to this signed-in account to make its organisations and transactions available on your other devices.</p>
    {error && <p role="alert">{error}</p>}
    <Button disabled={busy} onClick={async () => { setBusy(true); setError(""); try { await claim({ legacyKey: legacyKey! }); } catch { setError("Could not link this workspace. Try again or sign in to its linked account."); } finally { setBusy(false); } }}>{busy ? "Linking…" : "Link existing accounts"}</Button>
    <Button variant="outline" disabled={busy} onClick={() => setDismissed(true)}>Use my signed-in workspace instead</Button>
    <Button variant="ghost" disabled={busy} onClick={() => void signOut()}>Sign in with another account</Button>
  </main>;
  return <AppSidebarLayout onSignOut={signOut} />;
}
