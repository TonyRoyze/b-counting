import { useState } from "react";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import type { ShortcutKey } from "../accounting/useWorkspace";

function newSecret() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

const convexSiteUrl = import.meta.env.VITE_CONVEX_SITE_URL?.replace(/\/$/, "");
const bankSmsEndpoint = convexSiteUrl ? `${convexSiteUrl}/shortcuts/bank-sms` : "";

export function ShortcutKeyManager({
  organizations,
  keys,
  onCreateKey,
  onRevokeKey,
}: {
  organizations: {
    id: string;
    name: string;
    accounts: { id: string; name: string }[];
  }[];
  keys?: ShortcutKey[];
  onCreateKey?: (secret: string, label: string) => Promise<void>;
  onRevokeKey?: (keyId: string) => Promise<void>;
}) {
  const [label, setLabel] = useState("iPhone Shortcuts");
  const [secret, setSecret] = useState("");
  const [busy, setBusy] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [message, setMessage] = useState("");

  const copyText = async (value: string, successMessage: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setMessage(successMessage);
    } catch {
      setMessage("Could not copy to clipboard. Copy the value manually.");
    }
  };

  const create = async () => {
    if (!onCreateKey) return;
    setBusy(true);
    setMessage("");
    try {
      const value = newSecret();
      await onCreateKey(value, label);
      setSecret(value);
      setMessage("Key created. Copy it now; it cannot be shown again.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not create key.");
    } finally {
      setBusy(false);
    }
  };

  const revoke = async (keyId: string) => {
    if (!onRevokeKey) return;
    setRevokingId(keyId);
    setMessage("");
    try {
      await onRevokeKey(keyId);
      setMessage("Key revoked.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not revoke key.");
    } finally {
      setRevokingId(null);
    }
  };

  return (
    <section className="mt-6 space-y-4 border-t pt-5" aria-labelledby="shortcut-api-title">
      <div>
        <h3 id="shortcut-api-title" className="font-medium">
          Apple Shortcuts API
        </h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Create a secret key for the iPhone Shortcut. Treat it like a password.
        </p>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          aria-label="Shortcut key label"
          value={label}
          onValueChange={setLabel}
          maxLength={80}
          disabled={busy || !onCreateKey}
        />
        <Button onClick={() => void create()} disabled={busy || !label.trim() || !onCreateKey}>
          {busy ? "Creating…" : "Create key"}
        </Button>
      </div>
      {secret && (
        <div className="space-y-2 rounded-md border p-3">
          <p className="text-sm">Copy this now. The stored version is one-way hashed.</p>
          <code className="block select-all break-all text-xs">{secret}</code>
          <Button variant="outline" size="sm" onClick={() => void copyText(secret, "Key copied.")}>
            Copy key
          </Button>
        </div>
      )}
      {message && (
        <p role="status" className="text-sm text-muted-foreground">
          {message}
        </p>
      )}
      {bankSmsEndpoint && (
        <div className="space-y-1.5">
          <h4 className="text-sm font-medium">Bank SMS endpoint</h4>
          <div className="flex items-center justify-between gap-2 rounded-md border px-3 py-2">
            <code className="min-w-0 flex-1 select-all break-all text-xs">{bankSmsEndpoint}</code>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void copyText(bankSmsEndpoint, "Endpoint URL copied.")}
            >
              Copy
            </Button>
          </div>
        </div>
      )}
      <div className="space-y-2">
        <h4 className="text-sm font-medium">Registered keys</h4>
        {keys?.length ? (
          keys.map((key) => (
            <div
              key={key.id}
              className="flex items-center justify-between gap-3 rounded-md border p-3"
            >
              <span className="min-w-0 truncate text-sm">{key.label}</span>
              <Button
                variant="outline"
                size="sm"
                disabled={revokingId === key.id || !onRevokeKey}
                onClick={() => void revoke(key.id)}
              >
                {revokingId === key.id ? "Revoking…" : "Revoke"}
              </Button>
            </div>
          ))
        ) : (
          <p className="text-sm text-muted-foreground">
            {keys === undefined && onCreateKey ? "Loading keys…" : "No keys yet."}
          </p>
        )}
      </div>
      <div className="space-y-2">
        <h4 className="text-sm font-medium">IDs for your Shortcut request</h4>
        {organizations.length ? (
          <div className="space-y-2">
            {organizations.map((org) => (
              <div key={org.id} className="space-y-1.5 rounded-md border p-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-medium">{org.name}</p>
                    <p className="text-xs text-muted-foreground">
                      organizationId <code className="select-all break-all">{org.id}</code>
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void copyText(org.id, `Copied ${org.name} organizationId.`)}
                  >
                    Copy
                  </Button>
                </div>
                {org.accounts.map((account) => (
                  <div
                    key={account.id}
                    className="flex items-center justify-between gap-2 border-t pt-1.5 pl-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs">{account.name}</p>
                      <p className="text-xs text-muted-foreground">
                        accountId <code className="select-all break-all">{account.id}</code>
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => void copyText(account.id, `Copied ${account.name} accountId.`)}
                    >
                      Copy
                    </Button>
                  </div>
                ))}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">No organizations yet.</p>
        )}
      </div>
    </section>
  );
}
