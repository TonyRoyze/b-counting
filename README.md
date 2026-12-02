# B Counting

An organization-based cashbook with a shared React UI for web and Tauri, and a separate native GPUI application.

## Run

```sh
npm install
npm run dev:web
```

Web runs at `http://localhost:5173`. Set `VITE_CONVEX_URL` in root `.env.local` and run `npx convex dev` from the repository root for the accounting backend. Tauri uses the same UI via `npm run dev:tauri`. GPUI is independent: `npm run dev:gpui`; see [its README](apps/native-gpui/README.md).

## Cashbook

- Separate organizations with their own cash/bank accounts and ledger.
- Income, expenses, membership fees, receipt/voucher references, and attachments.
- Optional signed opening balances when creating an account. Opening balances affect the balance without inflating income.
- Transfers between two accounts within one organization. Both ledger movements and their totals commit atomically, with a linked transfer record. A rejected transfer saves neither side.
- Full-history account/organization balances and operating totals. Income minus expenses is net income; opening balances and transfers are excluded from operating results.
- Integer minor units throughout (100 cents per LKR), with safe-range and real calendar-date validation on client and server. Duplicate receipt/voucher references are rejected per account.
- Uncategorized income/expenses can be saved without a category and reviewed later.
- Visual forms and a guided keyboard command workspace support opening balances, receipts/payments, and transfers. Enable Blind mode in Settings to use guided commands.
- Blind mode supports Clearread spoken guidance with an ARIA fallback. See [Clearread setup](packages/react-app/CLEARREAD.md) to start the local bridge.
- Web and Tauri share accounts through sign-in. Use the same email/password on both; link your existing workspace from its original browser. See [shared sign-in](packages/react-app/AUTH.md).
- Transactions can be edited or deleted from visual table actions or Blind mode details. Transfers update or delete both movements together. Visual mode includes row filters, sortable columns, and column visibility; Blind mode supports queries such as `Type>Expense | Account>Commercial Bank`.
- The import dialog accepts receipt scan reports (`results`) and workbook transaction reports (`records`, `sourceFile`, `sourceSha256`). Transaction reports preview their rows before a confirmed bank-account import; reimporting the same source skips previously imported rows.

The ledger view loads the latest 1,000 recorded movements and says when history is truncated. Balances and operating totals use `@convex-dev/aggregate` and include every indexed movement, including older history. This is a cashbook; accrual receivables/payables, tax calculation, financial-year closing, and a full chart of accounts are not implemented.

Workspace access uses the existing random capability key in this browser's local storage. There is no user-login/account-sharing flow. Clearing the browser key does not delete server records but disconnects that browser from its workspace.

## Structure

- `apps/web`: Vite entry.
- `apps/tauri`: desktop shell using the web frontend.
- `apps/native-gpui`: independent Rust/GPUI app and data.
- `packages/react-app`: shared shadcn Base UI components and accounting UI.
- `packages/accounting`: shared, pure money/date/cashbook calculations.
- `convex/`: persistent ledger functions and schema.

Copied UI component attribution is in [THIRD_PARTY_NOTICES.md](packages/react-app/THIRD_PARTY_NOTICES.md).

## Verify

```sh
npm run lint
npm test
npm run test:convex
npx tsc --noEmit -p convex/tsconfig.json
npm run build
```

The backend tests cover reference conflicts, organization boundaries, signed openings, transfer rollback, and full-history totals beyond the visible ledger limit. Test runs use isolated in-memory Convex instances.

## Deploying the accounting backend

Use your intended development deployment for `npx convex dev --once`. Production deployment is a separate deliberate action. Installing a fresh backend or upgrading a deployment with existing entries also requires the idempotent aggregate backfill:

```sh
npx convex run migrations:run '{"fn":"migrations:backfillLedgerTotals"}'
```

Check completion with `npx convex run --component migrations lib:getStatus '{"names":["migrations:backfillLedgerTotals"]}'`. This backfill only builds aggregate indexes; it does not alter original ledger entries. New writes update the aggregates in the same transaction. It is safe to rerun.

Vercel can host the web build: install at repo root with `npm ci`, build with `npm run build:web`, and publish `apps/web/dist`. Set `VITE_CONVEX_URL` to the intended Convex backend.
