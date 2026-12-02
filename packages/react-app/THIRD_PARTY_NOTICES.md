# T3 Code UI components

The components in `src/components/ui/` (except the local `icon-button.tsx` composition) are copied from [T3 Code](https://github.com/pingdotgg/t3code/tree/2dd6cddbc3fc20a4c8a330dc7361750cccfe35e3/apps/web/src/components/ui) at commit `2dd6cddbc3fc20a4c8a330dc7361750cccfe35e3`. T3 Code is Copyright (c) 2026 T3 Tools Inc., MIT licensed; the full license is in [LICENSE-T3CODE](LICENSE-T3CODE).

Local adaptations: `~/` import aliases become `@/`; the tooltip's Electron native-titlebar offset is zero for our browser/Tauri targets. Theme tokens are supplied by B-Counting. Feature components outside `ui/` are B-Counting compositions, not copies of T3 Code's application logic.

`autocomplete.tsx` and `command.tsx` were imported from T3 Code revision `2c61677d59bf28730779a578a7b543528f0ca683`. Imports use `@/`; the command dialog's native-titlebar inset is zero for browser/Tauri. No T3 runtime dependencies are used.

## OpenStatus data table

The [OpenStatus data-table-filters registry](https://data-table.openstatus.dev/llms.txt) supplied the table components, utilities, and infinite example through shadcn. The example uses Vite and an in-browser mock transport. The ledger and member tables use the registry's in-memory adapter with live Convex data. The [upstream MIT license](LICENSE-OPENSTATUS) applies to the imported code.
