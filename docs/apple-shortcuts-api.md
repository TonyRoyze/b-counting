# Apple Shortcuts transaction API

For bank alert SMS messages, call `POST <your Convex deployment URL>/shortcuts/bank-sms`.
It parses supported LKR debit and credit alert formats, then records an expense
(for debits) or income (for credits) in the selected organization and account.
The merchant, sender, or transfer label becomes the transaction description.
Amounts with cents are converted to the ledger's integer minor units.

## Authentication

In B Counting, open **Settings → Apple Shortcuts API → Create key**. Copy the
key immediately; it is only shown once. The server stores a SHA-256 hash. If
you lose it, create another key and revoke the old one from the same screen.
The screen also shows the organization and account IDs to use below.

## Bank SMS request

```http
POST https://<deployment>.convex.site/shortcuts/bank-sms
Authorization: Bearer <secret>
Content-Type: application/json
```

```json
{
  "organizationId": "<Convex organization id>",
  "accountId": "<Convex account id>",
  "message": "Card xxxxx Debited LKR 1,127.66 UBER 852 2026-11-21 00:50:23 Avl Bal xxxxx",
  "category": "Bank SMS"
}
```

`organizationId`, `accountId`, and the original `message` are required.
`category` is optional and defaults to `Bank SMS`. The endpoint supports card
and account debit and credit alerts with LKR / Rs. amounts to two decimal
places, ISO (`2026-11-21`), numeric (`14/11/2026`), and named (`22 Nov 2026`)
dates. It rejects non-transaction messages (such as OTPs) and duplicate SMS
text. Success returns HTTP 201 with
`{ "ok": true, "entryId": "...", "kind": "expense" | "income", "amount": 112766, "date": "2026-11-21", "description": "UBER 852" }`.

Errors return a non-2xx status and `{ "error": "..." }`.

## Shortcut actions

Create a personal automation with the **Message** trigger, optionally filtered
by sender. Add **Get Contents of URL** with the endpoint above, method `POST`,
headers `Authorization: Bearer <key>` and `Content-Type: application/json`,
and a JSON body containing your organization ID, account ID, and the message
trigger input. The endpoint extracts amount/date/merchant from the original
bank SMS, so no SMS text parsing actions are needed in Shortcuts.
