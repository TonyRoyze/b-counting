import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import HomeApp from "../packages/react-app/src/components/home/HomeApp";

async function createAccount(
  user: ReturnType<typeof userEvent.setup>,
  name: string,
) {
  await user.click(screen.getByRole("button", { name: "New account" }));
  const dialog = await screen.findByRole("dialog", { name: "New account" });
  await user.type(within(dialog).getByLabelText("Account name"), name);
  await user.click(
    within(dialog).getByRole("button", { name: "Create account" }),
  );
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
}

describe("standalone home UI", () => {
  it("opens the composer directly without requesting backend services", () => {
    const fetch = vi.spyOn(globalThis, "fetch");
    try {
      render(<HomeApp />);
      expect(
        screen.getByRole("heading", {
          name: "What would you like to do in My organization?",
        }),
      ).toBeTruthy();
      expect(screen.getByRole("textbox", { name: "Message" })).toBeTruthy();
      expect(screen.queryByText("No computer connected")).toBeNull();
      expect(fetch).not.toHaveBeenCalled();
    } finally {
      fetch.mockRestore();
    }
  });

  it("creates local organizations and keeps a draft in its organization", async () => {
    const user = userEvent.setup();
    render(<HomeApp />);
    await user.click(
      within(
        screen.getByRole("region", { name: "Organization details" }),
      ).getByRole("button", { name: "Add organization", exact: true }),
    );
    const dialog = await screen.findByRole("dialog", {
      name: "Add organization",
    });
    await user.type(
      within(dialog).getByLabelText("Organization name"),
      "Test Parrot",
    );
    await user.click(
      within(dialog).getByRole("button", { name: "Add organization" }),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(
      screen.getByRole("heading", {
        name: "What would you like to do in Test Parrot?",
      }),
    ).toBeTruthy();
    await createAccount(user, "Cash");
    await user.type(
      screen.getByRole("textbox", { name: "Message" }),
      "Cash account note",
    );
    await user.click(screen.getByRole("button", { name: "Save draft" }));
    expect(screen.getByRole("status").textContent).toContain(
      "No AI service is connected",
    );
    await createAccount(user, "Bank");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Bank");
    await user.click(screen.getByRole("button", { name: "Cash" }));
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Cash");
    expect(screen.getByText("Cash account note")).toBeTruthy();
  });
  it("opens, searches, and runs the command palette with the keyboard", async () => {
    const user = userEvent.setup();
    render(<HomeApp />);
    const composer = screen.getByRole("textbox", { name: "Message" });
    await user.click(composer);
    await user.type(composer, "Keep this draft");
    await user.keyboard("{Control>}k{/Control}");
    const palette = await screen.findByRole("dialog", {
      name: "Command palette",
    });
    const search = within(palette).getByRole("combobox", {
      name: "Search commands",
    });
    expect(document.activeElement).toBe(search);
    await user.type(search, "settings");
    expect(
      await within(palette).findByRole("option", { name: /Open settings/ }),
    ).toBeTruthy();
    await user.keyboard("{Enter}");
    expect(
      await screen.findByRole("dialog", { name: "Settings" }),
    ).toBeTruthy();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect((composer as HTMLTextAreaElement).value).toBe("Keep this draft");
  });

  it("supports palette aliases, no results, navigation, and Escape", async () => {
    const user = userEvent.setup();
    render(<HomeApp />);
    fireEvent.keyDown(window, { key: "P", ctrlKey: true, shiftKey: true });
    let palette = await screen.findByRole("dialog", {
      name: "Command palette",
    });
    await user.type(within(palette).getByRole("combobox"), "not a command");
    expect(await screen.findByText("No matching commands.")).toBeTruthy();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    fireEvent.keyDown(window, { key: "k", metaKey: true });
    palette = await screen.findByRole("dialog", { name: "Command palette" });
    await user.type(within(palette).getByRole("combobox"), "sidebar");
    await user.keyboard("{ArrowDown}{Enter}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    const leftVisible =
      screen.queryByRole("complementary", { name: "Workspace sidebar" }) !==
      null;
    const rightVisible =
      screen.queryByRole("region", { name: "Organization details" }) !== null;
    expect(leftVisible !== rightVisible).toBe(true);
  });

  it("opens settings with Ctrl or Command comma and exposes shortcut hints", async () => {
    const user = userEvent.setup();
    render(<HomeApp />);
    fireEvent.keyDown(window, { key: ",", ctrlKey: true });
    let settings = await screen.findByRole("dialog", { name: "Settings" });
    await user.click(
      within(settings).getByRole("button", {
        name: "Keybindings",
        exact: true,
      }),
    );
    expect(
      within(settings).getByRole("region", { name: "Keyboard shortcuts" }),
    ).toBeTruthy();
    await user.click(
      within(settings).getByRole("button", { name: "Appearance", exact: true }),
    );
    await user.click(within(settings).getByRole("button", { name: "Dark" }));
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    fireEvent.keyDown(window, { key: ",", ctrlKey: true });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    fireEvent.keyDown(window, { key: ",", metaKey: true });
    settings = await screen.findByRole("dialog", { name: "Settings" });
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(
      screen.getByRole("region", { name: "Organization details" }),
    ).toBeTruthy();
  });

  it("toggles each sidebar independently without changing a typed draft", async () => {
    const user = userEvent.setup();
    render(<HomeApp />);
    const composer = screen.getByRole("textbox", { name: "Message" });
    await user.type(composer, "Unsaved draft");
    fireEvent.keyDown(window, { key: "b", ctrlKey: true });
    expect(
      screen.queryByRole("complementary", { name: "Workspace sidebar" }),
    ).toBeNull();
    expect(
      screen.getByRole("region", { name: "Organization details" }),
    ).toBeTruthy();
    fireEvent.keyDown(window, { key: "b", ctrlKey: true, altKey: true });
    expect(
      screen.queryByRole("region", { name: "Organization details" }),
    ).toBeNull();
    fireEvent.keyDown(window, { key: "b", metaKey: true });
    expect(
      screen.getByRole("complementary", { name: "Workspace sidebar" }),
    ).toBeTruthy();
    fireEvent.keyDown(window, {
      key: "∫",
      code: "KeyB",
      metaKey: true,
      altKey: true,
    });
    expect(
      screen.getByRole("region", { name: "Organization details" }),
    ).toBeTruthy();
    expect((composer as HTMLTextAreaElement).value).toBe("Unsaved draft");
    await user.click(
      screen.getByRole("searchbox", { name: "Search accounts" }),
    );
    fireEvent.keyDown(window, { key: "b", ctrlKey: true });
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Open sidebar" }),
    );
  });

  it("ignores repeated, composing, and unrelated modified sidebar keys", () => {
    render(<HomeApp />);
    fireEvent.keyDown(window, { key: "b", ctrlKey: true, shiftKey: true });
    fireEvent.keyDown(window, { key: "b", ctrlKey: true, repeat: true });
    fireEvent.keyDown(window, { key: "b", ctrlKey: true, isComposing: true });
    expect(
      screen.getByRole("complementary", { name: "Workspace sidebar" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("region", { name: "Organization details" }),
    ).toBeTruthy();
  });
  it("focuses the composer after running its palette command", async () => {
    const user = userEvent.setup();
    render(<HomeApp />);
    await user.click(screen.getByRole("button", { name: "Command palette" }));
    const palette = await screen.findByRole("dialog", {
      name: "Command palette",
    });
    await user.type(within(palette).getByRole("combobox"), "Focus message");
    await user.keyboard("{Enter}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole("textbox", { name: "Message" }),
      ),
    );
  });
  it("switches organizations from the right box and scopes accounts to the selection", async () => {
    const user = userEvent.setup();
    render(<HomeApp />);
    const sidebar = screen.getByRole("complementary", {
      name: "Workspace sidebar",
    });
    const organizationPanel = screen.getByRole("region", {
      name: "Organization details",
    });
    await createAccount(user, "Cash");
    await user.type(
      screen.getByRole("textbox", { name: "Message" }),
      "First organization draft",
    );
    await user.click(screen.getByRole("button", { name: "Save draft" }));
    await user.click(
      within(organizationPanel).getByRole("button", {
        name: "Add organization",
      }),
    );
    const dialog = await screen.findByRole("dialog", {
      name: "Add organization",
    });
    const name = within(dialog).getByLabelText("Organization name");
    await user.type(name, "my organization");
    expect(within(dialog).getByRole("alert").textContent).toContain(
      "already exists",
    );
    expect(
      (
        within(dialog).getByRole("button", {
          name: "Add organization",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    await user.clear(name);
    await user.type(name, "Studio");
    await user.click(
      within(dialog).getByRole("button", { name: "Add organization" }),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(
      screen.getByRole("heading", {
        name: "What would you like to do in Studio?",
      }),
    ).toBeTruthy();
    expect(
      within(sidebar).queryByRole("button", {
        name: "Cash",
      }),
    ).toBeNull();
    expect(within(organizationPanel).getByText("2 organizations")).toBeTruthy();
    await user.click(
      within(organizationPanel).getByRole("combobox", {
        name: "Switch organization",
      }),
    );
    await user.click(
      await screen.findByRole("option", { name: "My organization" }),
    );
    expect(within(sidebar).getByRole("button", { name: "Cash" })).toBeTruthy();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "Accounts",
    );
    expect(
      (screen.getByRole("textbox", { name: "Message" }) as HTMLTextAreaElement)
        .value,
    ).toBe("");
    await user.click(within(sidebar).getByRole("button", { name: "Cash" }));
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Cash");
  });
  it("searches settings and focuses search with the slash key", async () => {
    const user = userEvent.setup();
    render(<HomeApp />);
    fireEvent.keyDown(window, { key: ",", ctrlKey: true });
    const settings = await screen.findByRole("dialog", { name: "Settings" });
    const navigation = within(settings).getByRole("complementary", {
      name: "Settings navigation",
    });
    await user.click(
      within(navigation).getByRole("button", { name: "General" }),
    );
    await user.keyboard("/");
    const search = within(navigation).getByRole("textbox", {
      name: "Search settings",
    });
    expect(document.activeElement).toBe(search);
    await user.type(search, "reduce motion");
    const motion = within(settings).getByRole("switch", {
      name: "Reduce motion",
    });
    await user.click(motion);
    expect(document.documentElement.dataset.reduceMotion).toBe("true");
    await user.clear(search);
    await user.type(search, "nothing-matches-this");
    expect(within(settings).getByText(/No settings match/)).toBeTruthy();
  });

  it("applies account ordering from settings and restores defaults without clearing accounts", async () => {
    const user = userEvent.setup();
    render(<HomeApp />);
    await createAccount(user, "Zulu");
    await createAccount(user, "Alpha");
    fireEvent.keyDown(window, { key: ",", ctrlKey: true });
    const settings = await screen.findByRole("dialog", { name: "Settings" });
    await user.click(
      within(settings).getByRole("combobox", { name: "Account order" }),
    );
    await user.click(await screen.findByRole("option", { name: "Name (A–Z)" }));
    await user.click(
      within(settings).getByRole("button", { name: "Close settings" }),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    const names = () =>
      within(screen.getByRole("complementary", { name: "Workspace sidebar" }))
        .getAllByRole("button")
        .map((button) => button.textContent)
        .filter((name) => name === "Alpha" || name === "Zulu");
    expect(names()).toEqual(["Alpha", "Zulu"]);
    fireEvent.keyDown(window, { key: ",", ctrlKey: true });
    const reopened = await screen.findByRole("dialog", { name: "Settings" });
    await user.click(
      within(reopened).getByRole("switch", { name: "Account sidebar" }),
    );
    await user.click(
      within(reopened).getByRole("switch", { name: "Organization panel" }),
    );
    await user.click(
      within(reopened).getByRole("button", { name: "Restore defaults" }),
    );
    expect(within(reopened).getByRole("status").textContent).toBe(
      "Defaults restored.",
    );
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(
      screen.getByRole("complementary", { name: "Workspace sidebar" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("region", { name: "Organization details" }),
    ).toBeTruthy();
    expect(names()).toEqual(["Zulu", "Alpha"]);
  });
  it("groups accounts beneath a collapsible organization row", async () => {
    const user = userEvent.setup();
    render(<HomeApp />);
    await createAccount(user, "Cash");
    const sidebar = screen.getByRole("complementary", {
      name: "Workspace sidebar",
    });
    const group = within(sidebar).getByRole("button", {
      name: "My organization accounts",
    });
    expect(group.getAttribute("aria-expanded")).toBe("true");
    expect(
      within(sidebar).getByRole("navigation", {
        name: "My organization accounts",
      }),
    ).toBeTruthy();
    await user.click(group);
    expect(group.getAttribute("aria-expanded")).toBe("false");
    await waitFor(() =>
      expect(
        within(sidebar).queryByRole("button", { name: "Cash" }),
      ).toBeNull(),
    );
    await user.click(group);
    expect(
      await within(sidebar).findByRole("button", { name: "Cash" }),
    ).toBeTruthy();
    await user.click(group);
    await user.type(
      within(sidebar).getByRole("searchbox", { name: "Search accounts" }),
      "Cash",
    );
    expect(
      await within(sidebar).findByRole("button", { name: "Cash" }),
    ).toBeTruthy();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Cash");
  });
});
