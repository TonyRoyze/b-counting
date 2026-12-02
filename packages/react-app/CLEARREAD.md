# Clearread spoken guidance

Enable **Blind mode** in Settings to use Clearread for guided accounting commands.
The shared React UI supports both web and Tauri. Normal mode does not contact
Clearread. No extra npm packages are required.

The app uses Clearread for short prompts and for on-demand natural narration.
The companion update is included in [clearread-reading.patch](clearread-reading.patch).
For a Clearread checkout that predates the reading routes, apply it from the
Clearread project root with `patch -p1 < /path/to/b-counting/packages/react-app/clearread-reading.patch`.
The local companion checkout used to build this feature already contains it.

From `/home/chanaka/Projects/screen-reader`:

```sh
cargo build --release --features kokoro --locked
install -Dm644 ../b-counting/packages/react-app/clearread-bridge.service ~/.config/systemd/user/clearread-bridge.service
systemctl --user daemon-reload
systemctl --user enable clearread-bridge.service
systemctl --user restart clearread.service
```

The bridge now starts and stops with Clearread. The service assumes the Clearread checkout is in `~/Projects/screen-reader` and allows the packaged Linux Tauri origin and the two localhost development origins.

Run B Counting separately with `npm run dev:web`. The bridge listens only at
`http://127.0.0.1:17865`. Repeat `--origin` for each exact additional frontend
origin (for example, the Tauri development origin `http://localhost:1420`).
For a hosted build or packaged desktop app, use its actual `window.location.origin`.
Do not use wildcard origins. Allow browser local-network permission if requested.
If adding a content security policy, permit this endpoint in `connect-src`.

Prompts cover step changes, highlighted options, validation and save outcomes.
Opening a command menu announces its item count; moving through the
menu with arrow keys or hovering a row announces that item's label and position.
This includes Import receipts with AI, New transaction, New account, opening
balances, recent transactions, and Open organisation rows. Transaction history
shows and speaks descriptions with member names when available. Press Enter on a transaction to open its
details, then use the arrow keys to read individual fields, including the amount,
date, account, member and reference. Escape returns to the description list.

In recent transactions, filter with `Type>Expense`. Combine filters with `|`,
for example `Type>Expense | Account>Commercial Bank` or
`Member>Alex | Category>Membership fees`. Supported fields are Type, Account,
Category, Member, Reference, Description, Date and Amount. Date supports a date
or month prefix; Amount supports an exact LKR value or a range, such as
`Amount>100-500`. Type and text fields accept comma-separated alternatives.
Arrow keys read the matching rows; Enter opens details and Escape goes back.

The details menu includes Edit transaction and Delete transaction. Editing opens
a labelled form navigable with Tab. Delete opens a separate confirmation menu
with Cancel first; a transfer confirmation deletes both linked movements.
Selections are debounced. Typing does not trigger announcements. Ledger amounts,
member details and references are spoken when deliberately navigating an opened
transaction's details. Input values are not announced. Navigation can announce
organisation/account names and transaction descriptions.
Financial details remain available through the page's semantic controls and review
content with a normal screen reader.

If the bridge is missing, stopped, or blocked, announcements use a polite ARIA live
region instead. A successful Clearread announcement is not duplicated in that
region. Leaving Blind mode disposes the client and cancels pending selections;
leaving a reading view also stops narration owned by that session. The app does not start services,
install keyboard hooks, or modify system settings.

## Reading and navigation

Use **Read recent transactions**, enter a filter, and use Up or Down to choose a
movement. Enter opens its details. Escape restores the filter and selection.
Tab from the filter to **Read results summary**. Details and draft reviews offer
**Read transaction** and **Read review**. The text stays available under
**Reading text**. A key press interrupts narration and performs its usual action.
**Read again** restarts it. Reading a review leaves Save or Cancel up to the user.

**Open Ledger**, **Open Summary**, **Open Uncategorized**, **Open Members**, and
the individual account commands open the same workspace pages used for normal
accounting, including their filters, table settings and dialogs. **Return to
guided commands** keeps the active organisation. In guided Settings, turn on
**Screen reader only** to use the transcript without app-generated speech.

The bridge routes UI announcements to Clearread's fast voice. A natural read
uses `POST /v1/read` with a session name and text. The bridge acknowledges it
after the reader confirms Kokoro is ready. `POST /v1/stop` takes the session
name and cancels its reading. An unavailable natural engine leaves the
transcript available in the app. Existing bridges without these routes continue
to provide their original announcements and use the transcript for readings.
