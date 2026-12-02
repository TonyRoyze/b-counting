# Receipt scanner

Shared by GPUI and the Tauri host for `packages/react-app`. ZIP validation,
local PDF/OCR extraction, Codex classification, and report validation live here.

In the React accounting workspace, choose **Import with AI**, select a WhatsApp
ZIP export containing one `_chat.txt` and linked PDF/JPEG/PNG receipts, then
review and add each result. The command palette and blind mode also expose the
import. Each transaction requires a category and receipt/voucher reference.
Original attachments can be added during review; they are not attached automatically.

ZIP scanning requires the desktop app, Poppler (`pdftotext`, `pdftoppm`),
Tesseract, and an installed, signed-in Codex CLI (`CODEX_CLI_PATH` can override
its location). OCR runs locally. Extracted receipt text and filtered financial
chat messages go to Codex. No ledger entry is created until confirmed.

The web app accepts saved `finance-scan-*.json` reports with the same review
flow. Browsers cannot run the local OCR tools or Codex CLI.

Run scanner tests with `cargo test --manifest-path packages/receipt-scanner/Cargo.toml`.
