import { useEffect, useEffectEvent, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Command as CommandIcon,
  Building2,
  GitBranch,
  Mic,
  PanelLeft,
  PanelRight,
  Paperclip,
  Search,
  Settings2,
  ShieldOff,
  SquarePen,
  X,
} from "lucide-react";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Textarea } from "../ui/textarea";
import { IconButton } from "../ui/icon-button";
import { TooltipProvider } from "../ui/tooltip";
import { ScrollArea } from "../ui/scroll-area";
import {
  Dialog,
  DialogPopup,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "../ui/dialog";
import { Label } from "../ui/label";
import { type Theme } from "../settings/AppearanceDialog";

import { HomeCommandPalette, type HomeCommand } from "./HomeCommandPalette";
import { shortcutLabel } from "./shortcuts";
import { SettingsDialog } from "../settings/SettingsDialog";
import {
  defaultHomePreferences,
  type HomePreferences,
} from "../settings/homePreferences";
import { OrganizationSwitcher } from "./OrganizationSwitcher";
import { OrganizationAccounts } from "./OrganizationAccounts";

type Organization = {
  id: string;
  name: string;
  accounts: { id: string; title: string; text: string }[];
};

export default function HomeApp() {
  const [organizations, setOrganizations] = useState<Organization[]>([
    { id: "workspace", name: "My organization", accounts: [] },
  ]);
  const [organizationId, setOrganizationId] = useState("workspace");
  const [newAccountOpen, setNewAccountOpen] = useState(false);
  const [accountName, setAccountName] = useState("");
  const [accountId, setAccountId] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [detailsOpen, setDetailsOpen] = useState(true);
  const [search, setSearch] = useState("");
  const [prompt, setPrompt] = useState("");
  const [newOrganizationOpen, setNewOrganizationOpen] = useState(false);
  const [organizationName, setOrganizationName] = useState("");
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [preferences, setPreferences] = useState<HomePreferences>(
    defaultHomePreferences,
  );
  const [theme, setTheme] = useState<Theme>("light");
  const [attachments, setAttachments] = useState<string[]>([]);
  const [notice, setNotice] = useState("");
  const sidebarRef = useRef<HTMLElement>(null);
  const detailsRef = useRef<HTMLElement>(null);
  const sidebarToggleRef = useRef<HTMLButtonElement>(null);
  const detailsToggleRef = useRef<HTMLButtonElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const organizationSwitcherRef = useRef<HTMLButtonElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const organization = organizations.find(
    (item) => item.id === organizationId,
  )!;
  const account = organization.accounts.find((item) => item.id === accountId);
  const duplicateOrganizationName = organizations.some(
    (item) => item.name.toLowerCase() === organizationName.trim().toLowerCase(),
  );
  const switchOrganization = (id: string) => {
    setOrganizationId(id);
    setAccountId(null);
    setPrompt("");
    setAttachments([]);
    setNotice("");
    setSearch("");
  };
  const newAccount = () => {
    setAccountName("");
    setNewAccountOpen(true);
  };
  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const update = () =>
      document.documentElement.classList.toggle(
        "dark",
        theme === "dark" || (theme === "system" && media.matches),
      );
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, [theme]);
  useEffect(() => {
    document.documentElement.dataset.reduceMotion = String(
      preferences.reduceMotion,
    );
    return () => {
      delete document.documentElement.dataset.reduceMotion;
    };
  }, [preferences.reduceMotion]);
  const toggleSidebar = () => {
    if (sidebarOpen && sidebarRef.current?.contains(document.activeElement))
      sidebarToggleRef.current?.focus();
    setSidebarOpen((open) => !open);
  };
  const toggleDetails = () => {
    if (detailsOpen && detailsRef.current?.contains(document.activeElement))
      detailsToggleRef.current?.focus();
    setDetailsOpen((open) => !open);
  };
  const openSettings = () => {
    setPaletteOpen(false);
    setNewOrganizationOpen(false);
    setNewAccountOpen(false);
    setSettingsOpen(true);
  };
  const togglePalette = () => {
    setSettingsOpen(false);
    setNewOrganizationOpen(false);
    setNewAccountOpen(false);
    setPaletteOpen((open) => !open);
  };
  const onShortcut = useEffectEvent((event: KeyboardEvent) => {
    if (event.defaultPrevented || event.isComposing) return;
    const modifier = event.metaKey || event.ctrlKey;
    const key = event.key.toLowerCase();
    const isB = key === "b" || event.code === "KeyB";
    if (
      modifier &&
      !event.altKey &&
      ((key === "k" && !event.shiftKey) || (key === "p" && event.shiftKey))
    ) {
      event.preventDefault();
      if (event.repeat) return;
      togglePalette();
    } else if (
      modifier &&
      !event.altKey &&
      !event.shiftKey &&
      (key === "," || event.code === "Comma")
    ) {
      event.preventDefault();
      if (event.repeat) return;
      if (settingsOpen) setSettingsOpen(false);
      else openSettings();
    } else if (
      modifier &&
      isB &&
      !event.shiftKey &&
      !settingsOpen &&
      !newOrganizationOpen &&
      !newAccountOpen
    ) {
      event.preventDefault();
      if (event.repeat) return;
      setPaletteOpen(false);
      if (event.altKey) toggleDetails();
      else toggleSidebar();
    } else if (
      key === "escape" &&
      !modifier &&
      !event.altKey &&
      !paletteOpen &&
      !settingsOpen &&
      !newOrganizationOpen &&
      !newAccountOpen &&
      window.matchMedia("(max-width: 767px)").matches
    ) {
      if (sidebarOpen && sidebarRef.current?.contains(document.activeElement))
        sidebarToggleRef.current?.focus();
      setSidebarOpen(false);
    }
  });
  useEffect(() => {
    window.addEventListener("keydown", onShortcut);
    return () => window.removeEventListener("keydown", onShortcut);
  }, []);
  const commands: HomeCommand[] = [
    {
      id: "new-account",
      label: "New account",
      icon: SquarePen,
      run: newAccount,
    },
    {
      id: "new-organization",
      label: "Add organization",
      icon: Building2,
      run: () => setNewOrganizationOpen(true),
    },
    {
      id: "switch-organization",
      label: "Switch organization",
      icon: Building2,
      run: () => setDetailsOpen(true),
      focusAfterClose: () => organizationSwitcherRef.current,
    },
    {
      id: "settings",
      label: "Open settings",
      icon: Settings2,
      shortcut: shortcutLabel(","),
      run: openSettings,
    },
    {
      id: "left-sidebar",
      label: sidebarOpen ? "Close left sidebar" : "Open left sidebar",
      icon: PanelLeft,
      shortcut: shortcutLabel("B"),
      run: toggleSidebar,
    },
    {
      id: "right-sidebar",
      label: detailsOpen ? "Close right sidebar" : "Open right sidebar",
      icon: PanelRight,
      shortcut: shortcutLabel("Alt+B"),
      run: toggleDetails,
    },
    {
      id: "focus-composer",
      label: "Focus message composer",
      icon: SquarePen,
      focusAfterClose: () => composerRef.current,
      run: () => {},
    },
  ];
  return (
    <TooltipProvider>
      <div className="flex h-svh overflow-hidden bg-background text-foreground">
        {sidebarOpen && (
          <aside
            id="home-sidebar"
            ref={sidebarRef}
            aria-label="Workspace sidebar"
            className="fixed inset-y-0 left-0 z-30 flex w-64 shrink-0 flex-col border-r bg-sidebar shadow-xl md:static md:shadow-none"
          >
            <div className="home-titlebar flex h-14 shrink-0 items-center gap-2 px-3">
              <IconButton
                label="Toggle sidebar"
                shortcut={shortcutLabel("B")}
                aria-keyshortcuts="Control+B Meta+B"
                onClick={toggleSidebar}
              >
                <PanelLeft />
              </IconButton>
              <span className="flex-1 text-sm font-semibold">B Counting</span>
              <IconButton
                label="Previous account"
                disabled={
                  !account || organization.accounts.indexOf(account) === 0
                }
                onClick={() => {
                  if (account)
                    setAccountId(
                      organization.accounts[
                        organization.accounts.indexOf(account) - 1
                      ]!.id,
                    );
                }}
              >
                <ArrowLeft />
              </IconButton>
              <IconButton
                label="Next account"
                disabled={
                  !account ||
                  organization.accounts.indexOf(account) >=
                    organization.accounts.length - 1
                }
                onClick={() => {
                  if (account)
                    setAccountId(
                      organization.accounts[
                        organization.accounts.indexOf(account) + 1
                      ]!.id,
                    );
                }}
              >
                <ArrowRight />
              </IconButton>
            </div>
            <div className="flex items-center gap-1 px-3 py-3">
              <Search className="size-4 shrink-0 text-muted-foreground" />
              <Input
                unstyled
                type="search"
                aria-label="Search accounts"
                placeholder="Search"
                value={search}
                onValueChange={setSearch}
                className="min-w-0 flex-1"
              />
              <IconButton label="New account" onClick={newAccount}>
                <SquarePen />
              </IconButton>
            </div>
            <ScrollArea className="flex-1 px-2">
              <OrganizationAccounts
                key={organizationId}
                organization={organization}
                selectedId={accountId}
                search={search}
                preferences={preferences}
                onSelect={(id) => {
                  setAccountId(id);
                  setNotice("");
                }}
              />
            </ScrollArea>
            <div className="space-y-4 p-3">
              {preferences.showAccountCount && (
                <div className="flex items-center justify-between px-1 text-xs text-muted-foreground">
                  <span>Accounts</span>
                  <span>{organization.accounts.length}</span>
                </div>
              )}
              <div className="flex items-center gap-2">
                <IconButton
                  label="Appearance settings"
                  shortcut={shortcutLabel(",")}
                  aria-keyshortcuts="Control+, Meta+,"
                  onClick={openSettings}
                >
                  <Settings2 />
                </IconButton>
                <GitBranch className="size-4 text-muted-foreground" />
                <span className="ml-auto text-[10px] text-muted-foreground">
                  Local UI
                </span>
              </div>
            </div>
          </aside>
        )}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex h-14 shrink-0 items-center gap-3 px-5">
            <IconButton
              label="Open sidebar"
              ref={sidebarToggleRef}
              shortcut={shortcutLabel("B")}
              aria-keyshortcuts="Control+B Meta+B"
              aria-controls="home-sidebar"
              aria-expanded={sidebarOpen}
              onClick={toggleSidebar}
            >
              <PanelLeft />
            </IconButton>
            <span className="truncate text-sm text-muted-foreground">
              {organization.name}
            </span>
            <span className="text-muted-foreground">/</span>
            <h1 className="min-w-0 flex-1 truncate text-sm font-medium">
              {account?.title ?? "Accounts"}
            </h1>
            <IconButton
              label="Command palette"
              shortcut={shortcutLabel("K")}
              aria-keyshortcuts="Control+K Meta+K Control+Shift+P Meta+Shift+P"
              onClick={togglePalette}
            >
              <CommandIcon />
            </IconButton>
            <IconButton
              label="Toggle right panel"
              ref={detailsToggleRef}
              shortcut={shortcutLabel("Alt+B")}
              aria-keyshortcuts="Control+Alt+B Meta+Alt+B"
              aria-controls="home-right-panel"
              aria-expanded={detailsOpen}
              aria-pressed={detailsOpen}
              onClick={toggleDetails}
            >
              <PanelRight />
            </IconButton>
          </header>
          <main className="relative flex min-h-0 flex-1 flex-col overflow-auto">
            {detailsOpen && (
              <section
                id="home-right-panel"
                ref={detailsRef}
                aria-label="Organization details"
                className="mx-5 mt-3 w-auto self-end overflow-hidden rounded-2xl border bg-card text-sm sm:w-72"
              >
                <OrganizationSwitcher
                  organizations={organizations}
                  selectedId={organizationId}
                  onSwitch={switchOrganization}
                  onAdd={() => setNewOrganizationOpen(true)}
                  triggerRef={organizationSwitcherRef}
                />
              </section>
            )}
            <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center px-5 pb-16 md:pb-32">
              {account ? (
                <div className="mb-8 ml-auto max-w-xl whitespace-pre-wrap rounded-2xl bg-muted px-5 py-4 text-sm">
                  {account.text || "No notes for this account yet."}
                </div>
              ) : (
                <div className="mb-7 text-center">
                  <h2 className="text-2xl font-medium tracking-tight sm:text-3xl">
                    What would you like to do in {organization.name}?
                  </h2>
                  <p className="mt-3 text-sm text-muted-foreground">
                    Create an account to get started.
                  </p>
                </div>
              )}
              <form
                className="rounded-2xl border bg-card p-3 shadow-xs"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (!prompt.trim() || !account) return;
                  const text = prompt.trim();
                  setOrganizations((items) =>
                    items.map((item) =>
                      item.id === organizationId
                        ? {
                            ...item,
                            accounts: item.accounts.map((current) =>
                              current.id === account.id
                                ? {
                                    ...current,
                                    text: current.text
                                      ? `${current.text}\n\n${text}`
                                      : text,
                                  }
                                : current,
                            ),
                          }
                        : item,
                    ),
                  );
                  setPrompt("");
                  setAttachments([]);
                  setNotice(
                    "Account note kept for this session. No AI service is connected.",
                  );
                }}
              >
                <Textarea
                  unstyled
                  ref={composerRef}
                  aria-label="Message"
                  placeholder={
                    account
                      ? "Add a note for this account…"
                      : "Create or select an account to add a note…"
                  }
                  rows={2}
                  value={prompt}
                  onChange={(event) => setPrompt(event.target.value)}
                  className="w-full"
                />
                {attachments.length > 0 && (
                  <div className="flex flex-wrap gap-2 px-2 py-2">
                    {attachments.map((name, index) => (
                      <span
                        key={`${name}-${index}`}
                        className="flex items-center gap-1 rounded-md bg-muted px-2 py-1 text-xs"
                      >
                        {name}
                        <IconButton
                          label={`Remove ${name}`}
                          size="icon-tiny"
                          onClick={() =>
                            setAttachments((items) =>
                              items.filter((_, i) => i !== index),
                            )
                          }
                        >
                          <X />
                        </IconButton>
                      </span>
                    ))}
                  </div>
                )}
                <div className="mt-4 flex items-center gap-2">
                  <Input
                    type="file"
                    multiple
                    ref={fileInput}
                    aria-label="Attachments"
                    className="hidden"
                    onChange={(event) => {
                      setAttachments((names) => [
                        ...names,
                        ...Array.from(
                          event.target.files ?? [],
                          (file) => file.name,
                        ),
                      ]);
                      event.target.value = "";
                    }}
                  />
                  <IconButton
                    label="Attach files"
                    onClick={() => fileInput.current?.click()}
                  >
                    <Paperclip />
                  </IconButton>
                  <span className="flex-1" />
                  <span className="text-xs text-muted-foreground">
                    Select a model
                  </span>
                  <IconButton label="Voice input unavailable" disabled>
                    <Mic />
                  </IconButton>
                  <Button
                    type="submit"
                    size="icon-sm-pill"
                    aria-label="Save draft"
                    disabled={!prompt.trim() || !account}
                  >
                    <ArrowUp />
                  </Button>
                </div>
              </form>
              <div className="mt-3 flex justify-end gap-2 text-xs text-muted-foreground">
                <ShieldOff className="size-3.5" />
                UI only
              </div>
              <p
                role="status"
                className="mt-4 min-h-5 text-center text-xs text-muted-foreground"
              >
                {preferences.saveNotifications ? notice : ""}
              </p>
            </div>
          </main>
        </div>
      </div>
      <HomeCommandPalette
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        commands={commands}
      />
      <SettingsDialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        theme={theme}
        onThemeChange={setTheme}
        preferences={preferences}
        onPreferencesChange={setPreferences}
        sidebarOpen={sidebarOpen}
        detailsOpen={detailsOpen}
        onSidebarChange={setSidebarOpen}
        onDetailsChange={setDetailsOpen}
        onRestore={() => {
          setPreferences(defaultHomePreferences);
          setTheme("light");
          setSidebarOpen(true);
          setDetailsOpen(true);
        }}
        organizations={organizations}
        organizationId={organizationId}
        onSwitchOrganization={switchOrganization}
        onAddOrganization={() => setNewOrganizationOpen(true)}
        accounts={organization.accounts}
        onSelectAccount={(id) => setAccountId(id)}
        onAddAccount={newAccount}
      />
      <Dialog open={newAccountOpen} onOpenChange={setNewAccountOpen}>
        <DialogPopup className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>New account</DialogTitle>
            <DialogDescription>
              Add an account to {organization.name}. Accounts are kept for this
              session only.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const name = accountName.trim();
              if (
                !name ||
                organization.accounts.some(
                  (item) => item.title.toLowerCase() === name.toLowerCase(),
                )
              )
                return;
              const id = crypto.randomUUID();
              setOrganizations((items) =>
                items.map((item) =>
                  item.id === organizationId
                    ? {
                        ...item,
                        accounts: [
                          ...item.accounts,
                          { id, title: name, text: "" },
                        ],
                      }
                    : item,
                ),
              );
              setAccountId(id);
              setPrompt("");
              setAttachments([]);
              setNotice("");
              setNewAccountOpen(false);
            }}
          >
            <div className="space-y-2 px-6 pb-6">
              <Label htmlFor="home-account-name">Account name</Label>
              <Input
                id="home-account-name"
                value={accountName}
                onValueChange={setAccountName}
                placeholder="e.g. Cash or Bank"
                required
                maxLength={80}
              />
              {organization.accounts.some(
                (item) =>
                  item.title.toLowerCase() === accountName.trim().toLowerCase(),
              ) && (
                <p role="alert" className="text-xs text-destructive">
                  An account with this name already exists in this organization.
                </p>
              )}
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setNewAccountOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={
                  !accountName.trim() ||
                  organization.accounts.some(
                    (item) =>
                      item.title.toLowerCase() ===
                      accountName.trim().toLowerCase(),
                  )
                }
              >
                Create account
              </Button>
            </DialogFooter>
          </form>
        </DialogPopup>
      </Dialog>
      <Dialog open={newOrganizationOpen} onOpenChange={setNewOrganizationOpen}>
        <DialogPopup className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add organization</DialogTitle>
            <DialogDescription>
              Create an organization in this UI session.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              if (!organizationName.trim() || duplicateOrganizationName) return;
              const id = crypto.randomUUID();
              setOrganizations((items) => [
                ...items,
                { id, name: organizationName.trim(), accounts: [] },
              ]);
              setOrganizationId(id);
              setAccountId(null);
              setPrompt("");
              setAttachments([]);
              setNotice("");
              setOrganizationName("");
              setNewOrganizationOpen(false);
            }}
          >
            <div className="space-y-2 px-6 pb-6">
              <Label htmlFor="home-organization-name">Organization name</Label>
              <Input
                id="home-organization-name"
                value={organizationName}
                onValueChange={setOrganizationName}
                required
                maxLength={80}
                aria-invalid={duplicateOrganizationName}
                aria-describedby={
                  duplicateOrganizationName
                    ? "organization-name-error"
                    : undefined
                }
              />
              {duplicateOrganizationName && (
                <p
                  id="organization-name-error"
                  role="alert"
                  className="text-xs text-destructive"
                >
                  An organization with this name already exists.
                </p>
              )}
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setNewOrganizationOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={!organizationName.trim() || duplicateOrganizationName}
              >
                Add organization
              </Button>
            </DialogFooter>
          </form>
        </DialogPopup>
      </Dialog>
    </TooltipProvider>
  );
}
