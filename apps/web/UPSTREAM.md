# Home UI only

This app mounts `@b-counting/react-app/home`, a standalone composition of T3 Code's shadcn controls with its home-screen layout. It does not mount the T3 application runtime, router, connection/onboarding flow, provider SDKs, terminal, or server APIs.

The earlier full upstream app import and its 25 runtime workspace packages have been removed. The reusable UI component attribution remains in `packages/react-app/THIRD_PARTY_NOTICES.md`; `LICENSE-T3CODE` preserves the upstream MIT license.

The home screen supports local organization switching, session drafts, file-name attachments, panel controls, and appearance settings. AI execution and file uploads are not connected. The previous accounting UI is preserved at `/accounting.html`.

Accounts belong to the selected organization. New account opens a name form; the composer keeps notes on that account in session state.
