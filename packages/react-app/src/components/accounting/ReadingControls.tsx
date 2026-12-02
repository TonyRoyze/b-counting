import { useEffect, useRef, useState, type RefObject } from "react";
import { createClearread, type ClearreadClient } from "../../lib/clearread.mjs";
import { Button } from "../ui/button";

export function ReadingControls({ label, text, sharedClient }: { label: string; text: string; sharedClient?: RefObject<ClearreadClient | null> }) {
  const reader = useRef<ClearreadClient | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const version = useRef(0);
  const [opened, setOpened] = useState(false);
  const [status, setStatus] = useState("");
  useEffect(() => {
    setOpened(false);
    setStatus("");
    const client = sharedClient ? sharedClient.current : createClearread({ app: "B Counting", enabled: true });
    reader.current = client;
    const stop = () => { version.current++; (sharedClient ?? reader).current?.stop(); };
    document.addEventListener("keydown", stop, true);
    document.addEventListener("pointerdown", stop, true);
    window.addEventListener("blur", stop);
    return () => {
      stop();
      if (!sharedClient) client?.dispose();
      reader.current = null;
      document.removeEventListener("keydown", stop, true);
      document.removeEventListener("pointerdown", stop, true);
      window.removeEventListener("blur", stop);
    };
  }, [text, sharedClient]);
  async function read() {
    const current = ++version.current;
    setOpened(true);
    setStatus("");
    const quiet = localStorage.getItem("b-counting-reader-only") === "true";
    if (!quiet && await (sharedClient ?? reader).current?.read(text)) return;
    if (version.current !== current) return;
    if (!quiet) setStatus("Natural voice unavailable. Text is ready to read.");
    requestAnimationFrame(() => { if (version.current === current) heading.current?.focus(); });
  }
  return <section aria-label="Reading controls" className="space-y-2 border-t p-4">
    <Button variant="outline" onClick={() => void read()}>{opened ? "Read again" : label}</Button>
    {opened && <><Button variant="ghost" onClick={() => { version.current++; (sharedClient ?? reader).current?.stop(); setStatus("Reading stopped."); }}>Stop reading</Button>
      <h2 tabIndex={-1} ref={heading}>Reading text</h2><p>{text}</p></>}
    <p role="status">{status}</p>
  </section>;
}
