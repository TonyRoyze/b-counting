export const homeShortcuts = [
  { label: "Command palette", keys: "K", alternative: "Shift+P" },
  { label: "Settings", keys: "," },
  { label: "Toggle left sidebar", keys: "B" },
  { label: "Toggle right sidebar", keys: "Alt+B" },
] as const;

export function shortcutLabel(keys: string) {
  const mac =
    typeof navigator !== "undefined" &&
    /Mac|iPhone|iPad/.test(navigator.platform);
  return `${mac ? "⌘" : "Ctrl"}+${keys.replace("Alt", mac ? "⌥" : "Alt")}`;
}
