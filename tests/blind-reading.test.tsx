import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { ReadingControls } from "../packages/react-app/src/components/accounting/ReadingControls";
import { describeResults } from "../packages/react-app/src/components/accounting/narration";
import { initialOrganizations, type Entry } from "../packages/react-app/src/components/accounting/workspace";
import { AppSidebarLayout } from "../packages/react-app/src/components/AppSidebarLayout";

vi.mock("../packages/react-app/src/components/accounting/useWorkspace", () => ({ useWorkspace: () => ({ organizations: initialOrganizations, loading: false }) }));

afterEach(() => { localStorage.clear(); vi.unstubAllGlobals(); });

it("counts linked transfers once and labels a truncated summary", () => {
  const entry = { amount: 1200, id: "a", kind: "transfer-out", transferId: "pair" } as Entry;
  const result = describeResults({ ...initialOrganizations[0], entriesTruncated: true }, [entry, { ...entry, id: "b", kind: "transfer-in" }, { ...entry, id: "c", kind: "opening", amount: -200 }], "");
  expect(result.replaceAll(/\s/g, " ")).toMatch(/Loaded recent movements only.*3 matching ledger movements.*Income 0 Sri Lankan rupees.*Expenses 0 Sri Lankan rupees.*1 transfer totalling 12 Sri Lankan rupees.*Opening balances minus 2 Sri Lankan rupees/);
});

it("routes an explicit reading and cancels the same session on navigation", async () => {
  const fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ accepted: true }) });
  vi.stubGlobal("fetch", fetch);
  const user = userEvent.setup();
  render(<ReadingControls label="Read transaction" text="Income of twelve rupees." />);
  await user.click(screen.getByRole("button", { name: "Read transaction" }));
  await user.tab();
  await waitFor(() => expect(fetch.mock.calls.map(([url]) => url.split("/").pop())).toEqual(["read", "stop"]));
  expect(JSON.parse(fetch.mock.calls[0][1].body).app).toBe(JSON.parse(fetch.mock.calls[1][1].body).app);
});

it("lets a screen reader read the focused transcript without a bridge", async () => {
  localStorage.setItem("b-counting-reader-only", "true");
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  render(<ReadingControls label="Read review" text="Ready to transfer." />);
  await userEvent.click(screen.getByRole("button", { name: "Read review" }));
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("heading", { name: "Reading text" })));
  expect(fetch).not.toHaveBeenCalled();
});

it("opens the shared summary from commands and returns with Blind mode enabled", async () => {
  localStorage.setItem("b-counting-blind-mode", "true");
  localStorage.setItem("b-counting-reader-only", "true");
  const user = userEvent.setup();
  render(<AppSidebarLayout />);
  await user.type(screen.getByRole("combobox"), "Open Summary");
  await user.keyboard("{Enter}");
  expect(screen.getByRole("button", { name: "Read account summary" })).toBeTruthy();
  await user.click(screen.getByRole("button", { name: "Return to guided commands" }));
  expect(screen.getByRole("heading", { name: "Commands" })).toBeTruthy();
  expect(localStorage.getItem("b-counting-blind-mode")).toBe("true");
});

it("keeps a refused natural read available as a focused transcript", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 503 }));
  render(<ReadingControls label="Read review" text="Ready to transfer." />);
  await userEvent.click(screen.getByRole("button", { name: "Read review" }));
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("heading", { name: "Reading text" })));
  expect(screen.getByRole("status").textContent).toContain("Natural voice unavailable");
});
