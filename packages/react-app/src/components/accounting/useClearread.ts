import { useCallback, useEffect, useRef, useState } from "react";
import { createClearread, type ClearreadClient } from "../../lib/clearread.mjs";

/** Mounted only by the explicitly enabled Blind mode workspace. */
export function useClearread(prompt: string, screenReaderOnly = false) {
  const client = useRef<ClearreadClient | null>(null);
  const latest = useRef(prompt);
  const [fallback, setFallback] = useState("");

  useEffect(() => {
    let mounted = true;
    // Create inside the effect: StrictMode replays setup after disposing the first client.
    if (screenReaderOnly) return;
    const reader = createClearread({
      app: "B Counting",
      enabled: true,
      fallback: (text) => { if (mounted && latest.current === text) setFallback(text); },
    });
    client.current = reader;
    return () => {
      mounted = false;
      client.current = null;
      reader.dispose();
    };
  }, [screenReaderOnly]);

  useEffect(() => {
    latest.current = prompt;
    setFallback(screenReaderOnly ? prompt : "");
    // Cancel an old option's debounce before announcing the next step.
    client.current?.setEnabled(true);
    void client.current?.announce(prompt);
  }, [prompt, screenReaderOnly]);

  const selection = useCallback((text: string, options?: { deduplicate?: boolean }) => {
    latest.current = text;
    setFallback("");
    client.current?.selection(text, options);
  }, []);
  return { fallback, selection, client };
}
