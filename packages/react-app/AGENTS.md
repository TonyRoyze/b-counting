# React UI conventions

These instructions apply to the React UI shared by the web and Tauri apps.

- Use shadcn components from `src/components/ui` for interactive controls. Compose these controls in feature components instead of writing parallel button, input, modal, tooltip, or menu implementations or installing another component library.
- Match T3 Code's shadcn Base UI style (`base-mira`, configured in `components.json`). Use Base UI's `render` composition API rather than Radix `asChild`.
- Keep reusable primitives in `components/ui/`, workspace compositions at `components/`, and feature-specific pieces in folders such as `components/sidebar/`, `components/ledger/`, and `components/settings/`. Add feature folders as needed; do not copy T3 Code's unrelated coding-agent application logic.
- Both app targets consume this package. Keep Tauri-specific integration in `apps/tauri`.
- Preserve `LICENSE-T3CODE` and `THIRD_PARTY_NOTICES.md` for copied code, recording upstream revisions and adaptations when importing more components.
- Use semantic HTML for layout and content. GPUI is a separate Rust/native UI and is outside this package's shadcn requirement.
