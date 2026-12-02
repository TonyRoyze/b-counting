# Shared sign-in

Web and Tauri use Convex Auth v2 and the same `VITE_CONVEX_URL`. Email/password
is the default, with username/passkey sign-in as an alternative. Sign in to the
same account on each device to see the same organisations, accounts and entries.
The server derives access from a live auth session; a supplied owner key no
longer grants access on its own. Sign out is available from the header and
command menus, including Blind mode.

## Existing accounts

First sign in on the browser/device that already contains your old accounts.
Choose **Link existing accounts**. This links the existing workspace to the
signed-in user without copying or rewriting organisations, entries, aggregates,
or attachments. Another signed-in user cannot claim it afterward. The old key
stays on the original device; the new identity works on every client. Linking
requires explicit confirmation so a shared computer does not silently attach
books to the wrong person.

## Email and password

The fallback uses Convex Auth's password component and username/password method
with the email address as its identifier, normalized to lowercase in the UI.
Password hashing and login throttling are handled by the auth component.
Sign-up requires a password of at least 10 characters. No password is saved in
browser local storage or sent to Clearread. Sessions persist using Convex Auth's
token storage and expire or can be revoked by signing out.

This does **not** verify ownership of the email address and does not send
verification or password recovery mail. No mail service or sender domain is
configured. Passkey and password accounts are not automatically merged based on
an unverified email/name match. For a new password account, link the legacy
workspace from its original browser before using the desktop app.

## Passkeys and desktop

Passkeys are bound to a website domain. In development the default is
`localhost`, with `http://localhost:5173` as the accepted browser origin.
Tauri opens that website in the system browser when passkey sign-in is selected.
Match the eight-character code shown by both apps before approving.

The browser creates a separate passkey session for desktop and encrypts its
refresh token with the desktop's ephemeral RSA-OAEP public key. Only the desktop
holds the private key. The handoff has separate 256-bit approval and retrieval
secrets, expires after five minutes, and can be consumed once. Only hashes of
the secrets and an encrypted token are persisted temporarily. The browser's
existing session is preserved. Email/password sign-in does not need this handoff.

## Packaged and hosted builds

Set the same `VITE_CONVEX_URL` for web and desktop. To use passkeys in a packaged
app, set `VITE_AUTH_WEB_URL` to your hosted website **before building**. Set the
matching `AUTH_RP_ID` (hostname only) and `AUTH_ORIGINS` (comma-separated exact
origins) on that Convex deployment. Passkeys made for localhost cannot be used
on the hosted domain. Email/password is independent of the frontend origin.

```sh
npm run dev:web
npm run dev:tauri
```

Build installers with `npm run build:tauri`. Already installed desktop builds
must be rebuilt to include sign-in. This integration targets the shared React
web/Tauri app; the separate GPUI app does not implement this sign-in yet.

References: [Convex Auth setup](https://docs.convex.dev/auth/convex-auth/getting-started),
[passkeys](https://docs.convex.dev/auth/convex-auth/methods/username-passkey).
