import { useRef, useState, type ReactNode } from "react";
import {
  Building2,
  Info,
  Keyboard,
  Palette,
  RotateCcw,
  Search,
  Settings2,
  Wallet,
  X,
} from "lucide-react";
import {
  Dialog,
  DialogPopup,
  DialogTitle,
  DialogDescription,
} from "../ui/dialog";
import { Button } from "../ui/button";
import { IconButton } from "../ui/icon-button";
import { Input } from "../ui/input";
import { Switch } from "../ui/switch";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectPopup,
  SelectItem,
} from "../ui/select";
import { ToggleGroup, ToggleGroupItem } from "../ui/toggle-group";
import { Kbd } from "../ui/kbd";
import { homeShortcuts, shortcutLabel } from "../home/shortcuts";
import type { Theme } from "./AppearanceDialog";
import type { HomePreferences } from "./homePreferences";

type SettingsRow = {
  id: string;
  title: string;
  description: string;
  control: ReactNode;
};
type SettingsSection = {
  id: string;
  title: string;
  icon: typeof Settings2;
  group?: string;
  groups: { title: string; rows: SettingsRow[] }[];
};

function Choice({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <Select
      value={value}
      items={options}
      onValueChange={(next) => {
        if (next) onChange(next);
      }}
    >
      <SelectTrigger aria-label={label} className="w-full min-w-40 sm:w-48">
        <SelectValue />
      </SelectTrigger>
      <SelectPopup>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectPopup>
    </Select>
  );
}

export function SettingsDialog({
  open,
  onOpenChange,
  theme,
  onThemeChange,
  preferences,
  onPreferencesChange,
  sidebarOpen,
  detailsOpen,
  onSidebarChange,
  onDetailsChange,
  onRestore,
  organizations,
  organizationId,
  onSwitchOrganization,
  onAddOrganization,
  accounts,
  onSelectAccount,
  onAddAccount,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  theme: Theme;
  onThemeChange: (theme: Theme) => void;
  preferences: HomePreferences;
  onPreferencesChange: (preferences: HomePreferences) => void;
  sidebarOpen: boolean;
  detailsOpen: boolean;
  onSidebarChange: (open: boolean) => void;
  onDetailsChange: (open: boolean) => void;
  onRestore: () => void;
  organizations: { id: string; name: string }[];
  organizationId: string;
  onSwitchOrganization: (id: string) => void;
  onAddOrganization: () => void;
  accounts: { id: string; title: string }[];
  onSelectAccount: (id: string) => void;
  onAddAccount: () => void;
}) {
  const [active, setActive] = useState("general");
  const [search, setSearch] = useState("");
  const [feedback, setFeedback] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const mobileSearchRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const toggle = (
    id: Exclude<keyof HomePreferences, "accountOrder">,
    title: string,
  ) => (
    <Switch
      aria-label={title}
      checked={Boolean(preferences[id])}
      onCheckedChange={(value) =>
        onPreferencesChange({ ...preferences, [id]: value })
      }
    />
  );
  const sections: SettingsSection[] = [
    {
      id: "general",
      title: "General",
      icon: Settings2,
      groups: [
        {
          title: "Sidebar",
          rows: [
            {
              id: "sidebar",
              title: "Account sidebar",
              description: "Show your organization’s accounts on the left.",
              control: (
                <Switch
                  aria-label="Account sidebar"
                  checked={sidebarOpen}
                  onCheckedChange={onSidebarChange}
                />
              ),
            },
            {
              id: "account-order",
              title: "Account order",
              description: "Choose how accounts are ordered in the sidebar.",
              control: (
                <Choice
                  label="Account order"
                  value={preferences.accountOrder}
                  options={[
                    { value: "created", label: "Creation order" },
                    { value: "name", label: "Name (A–Z)" },
                  ]}
                  onChange={(value) =>
                    onPreferencesChange({
                      ...preferences,
                      accountOrder: value as HomePreferences["accountOrder"],
                    })
                  }
                />
              ),
            },
            {
              id: "account-count",
              title: "Account count",
              description:
                "Show the number of accounts at the bottom of the sidebar.",
              control: toggle("showAccountCount", "Account count"),
            },
            {
              id: "organization-panel",
              title: "Organization panel",
              description: "Show the organization switcher on the right.",
              control: (
                <Switch
                  aria-label="Organization panel"
                  checked={detailsOpen}
                  onCheckedChange={onDetailsChange}
                />
              ),
            },
          ],
        },
        {
          title: "Notifications",
          rows: [
            {
              id: "save-notifications",
              title: "Save confirmations",
              description:
                "Show a confirmation after adding a note to an account.",
              control: toggle("saveNotifications", "Save confirmations"),
            },
          ],
        },
      ],
    },
    {
      id: "appearance",
      title: "Appearance",
      icon: Palette,
      groups: [
        {
          title: "Theme",
          rows: [
            {
              id: "theme",
              title: "Color theme",
              description:
                "Choose a light or dark workspace, or follow your system.",
              control: (
                <ToggleGroup
                  aria-label="Color theme"
                  value={[theme]}
                  onValueChange={(values) => {
                    if (values[0]) onThemeChange(values[0] as Theme);
                  }}
                >
                  <ToggleGroupItem value="light">Light</ToggleGroupItem>
                  <ToggleGroupItem value="dark">Dark</ToggleGroupItem>
                  <ToggleGroupItem value="system">System</ToggleGroupItem>
                </ToggleGroup>
              ),
            },
          ],
        },
        {
          title: "Display",
          rows: [
            {
              id: "compact-accounts",
              title: "Compact account rows",
              description:
                "Fit more accounts into the sidebar with smaller rows.",
              control: toggle("compactAccounts", "Compact account rows"),
            },
            {
              id: "reduce-motion",
              title: "Reduce motion",
              description: "Turn off interface animations and transitions.",
              control: toggle("reduceMotion", "Reduce motion"),
            },
          ],
        },
      ],
    },
    {
      id: "keybindings",
      title: "Keybindings",
      icon: Keyboard,
      groups: [
        {
          title: "Keyboard shortcuts",
          rows: homeShortcuts.map((shortcut) => ({
            id: `shortcut-${shortcut.keys}`,
            title: shortcut.label,
            description:
              shortcut.label === "Command palette"
                ? `Also opens with ${shortcutLabel("Shift+P")}. Use ↑/↓ and Enter to run commands.`
                : "Use Ctrl on Windows/Linux or Command on macOS.",
            control: (
              <Kbd variant="outline">{shortcutLabel(shortcut.keys)}</Kbd>
            ),
          })),
        },
      ],
    },
    {
      id: "organizations",
      title: "Organizations",
      icon: Building2,
      group: "Workspace",
      groups: [
        {
          title: "Your organizations",
          rows: [
            ...organizations.map((organization) => ({
              id: organization.id,
              title: organization.name,
              description:
                organization.id === organizationId
                  ? "Current organization"
                  : "Switch to this organization’s accounts.",
              control: (
                <Button
                  variant={
                    organization.id === organizationId
                      ? ("secondary" as const)
                      : ("outline" as const)
                  }
                  disabled={organization.id === organizationId}
                  onClick={() => onSwitchOrganization(organization.id)}
                >
                  {organization.id === organizationId ? "Selected" : "Switch"}
                </Button>
              ),
            })),
            {
              id: "add-organization",
              title: "Add organization",
              description:
                "Keep another set of accounts in a separate workspace.",
              control: (
                <Button
                  variant="outline"
                  onClick={() => {
                    onOpenChange(false);
                    onAddOrganization();
                  }}
                >
                  Add organization
                </Button>
              ),
            },
          ],
        },
      ],
    },
    {
      id: "accounts",
      title: "Accounts",
      icon: Wallet,
      groups: [
        {
          title: "Organization accounts",
          rows: [
            ...accounts.map((account) => ({
              id: account.id,
              title: account.title,
              description: "Open this account and its notes.",
              control: (
                <Button
                  variant="outline"
                  onClick={() => {
                    onOpenChange(false);
                    onSelectAccount(account.id);
                  }}
                >
                  Open account
                </Button>
              ),
            })),
            {
              id: "add-account",
              title: "New account",
              description: accounts.length
                ? "Add another account to this organization."
                : "Your organization has no accounts yet. Create one to get started.",
              control: (
                <Button
                  variant="outline"
                  onClick={() => {
                    onOpenChange(false);
                    onAddAccount();
                  }}
                >
                  New account
                </Button>
              ),
            },
          ],
        },
      ],
    },
    {
      id: "about",
      title: "About",
      icon: Info,
      group: "Application",
      groups: [
        {
          title: "B Counting",
          rows: [
            {
              id: "version",
              title: "Version",
              description: "Accounting workspace for web and desktop.",
              control: (
                <span className="text-sm text-muted-foreground">0.1.0</span>
              ),
            },
            {
              id: "session",
              title: "Session workspace",
              description:
                "Organizations, accounts, notes, and preferences are kept for this session. Reloading restores the defaults.",
              control: (
                <span className="text-xs text-muted-foreground">
                  UI preview
                </span>
              ),
            },
          ],
        },
      ],
    },
  ];
  const query = search.trim().toLowerCase();
  const filtered = sections
    .map((section) => ({
      ...section,
      groups: section.groups
        .map((group) => ({
          ...group,
          rows: group.rows.filter(
            (row) =>
              !query ||
              `${section.title} ${group.title} ${row.title} ${row.description}`
                .toLowerCase()
                .includes(query),
          ),
        }))
        .filter((group) => group.rows.length),
    }))
    .filter((section) => section.groups.length);
  const visible = query
    ? filtered
    : sections.filter((section) => section.id === active);
  const navigate = (id: string) => {
    setActive(id);
    setSearch("");
    scrollRef.current?.scrollTo?.({ top: 0 });
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPopup
        showCloseButton={false}
        bottomStickOnMobile={false}
        className="fixed inset-0 flex h-dvh w-screen max-h-none! max-w-none! flex-row overflow-hidden rounded-none! border-0!"
        onKeyDown={(event) => {
          const target = event.target as HTMLElement;
          if (
            event.key === "/" &&
            !event.ctrlKey &&
            !event.metaKey &&
            !event.altKey &&
            !target.closest("input, textarea, [contenteditable=true]")
          ) {
            event.preventDefault();
            (window.matchMedia("(max-width: 639px)").matches
              ? mobileSearchRef.current
              : searchRef.current
            )?.focus();
          }
        }}
      >
        <DialogTitle className="sr-only">Settings</DialogTitle>
        <DialogDescription className="sr-only">
          Customize the workspace, appearance, and keyboard controls.
        </DialogDescription>
        <aside
          aria-label="Settings navigation"
          className="flex w-16 shrink-0 flex-col border-r bg-sidebar sm:w-60 lg:w-70"
        >
          <div className="relative m-2 hidden items-center gap-2 rounded-lg px-2 sm:flex">
            <Search className="pointer-events-none size-4 shrink-0 text-muted-foreground" />
            <Input
              ref={searchRef}
              aria-label="Search settings"
              placeholder="Search"
              unstyled
              value={search}
              onValueChange={setSearch}
              className="min-w-0 flex-1"
            />
            <Kbd>/</Kbd>
          </div>
          <nav
            aria-label="Settings sections"
            className="flex-1 space-y-1 overflow-auto px-2 py-2 sm:py-0"
          >
            {filtered.map((section) => (
              <div key={section.id}>
                {section.group && (
                  <p className="hidden px-2 pt-6 pb-2 text-xs text-muted-foreground sm:block">
                    {section.group}
                  </p>
                )}
                <Button
                  variant="ghost"
                  aria-label={section.title}
                  aria-current={
                    !query && active === section.id ? "page" : undefined
                  }
                  onClick={() => navigate(section.id)}
                  className="h-10 w-full justify-center gap-3 px-3 font-normal aria-[current=page]:bg-accent sm:justify-start"
                >
                  <section.icon className="size-4 shrink-0" />
                  <span className="hidden sm:inline">{section.title}</span>
                </Button>
              </div>
            ))}
          </nav>
        </aside>
        <div className="flex min-w-0 flex-1 flex-col bg-background">
          <header className="flex min-h-14 shrink-0 flex-wrap items-center gap-3 border-b px-4 py-2 sm:px-6">
            <div className="flex flex-1 items-center gap-3 text-sm">
              <span>Settings</span>
              <span className="text-muted-foreground">/</span>
              <span>
                {query
                  ? "Search results"
                  : sections.find((section) => section.id === active)?.title}
              </span>
            </div>
            <Button
              variant="ghost"
              size="sm"
              aria-label="Restore defaults"
              onClick={() => {
                onRestore();
                setFeedback("Defaults restored.");
              }}
            >
              <RotateCcw />
              <span className="hidden sm:inline">Restore defaults</span>
            </Button>
            <IconButton
              label="Close settings"
              onClick={() => onOpenChange(false)}
            >
              <X />
            </IconButton>
          </header>
          <div className="border-b px-4 py-2 sm:hidden">
            <Input
              ref={mobileSearchRef}
              aria-label="Search settings"
              placeholder="Search settings…"
              value={search}
              onValueChange={setSearch}
            />
          </div>
          <div
            ref={scrollRef}
            className="min-h-0 flex-1 overflow-y-auto px-4 py-7 sm:px-8 lg:px-9"
          >
            <div className="mx-auto max-w-5xl space-y-10">
              {visible.map((section) => (
                <div key={section.id} className="space-y-10">
                  {section.groups.map((group) => (
                    <section key={group.title} aria-label={group.title}>
                      <h2 className="px-4 pb-4 text-base font-semibold">
                        {group.title}
                      </h2>
                      <div className="divide-y overflow-hidden rounded-xl border">
                        {group.rows.map((row) => (
                          <div
                            key={row.id}
                            className="flex min-h-20 flex-col items-start justify-between gap-4 px-4 py-4 sm:flex-row sm:items-center sm:gap-8"
                          >
                            <div className="min-w-0 flex-1">
                              <h3 className="text-sm font-medium">
                                {row.title}
                              </h3>
                              <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                                {row.description}
                              </p>
                            </div>
                            <div className="shrink-0">{row.control}</div>
                          </div>
                        ))}
                      </div>
                    </section>
                  ))}
                </div>
              ))}
              {visible.length === 0 && (
                <p className="py-12 text-center text-sm text-muted-foreground">
                  No settings match “{search}”.
                </p>
              )}
              <p role="status" className="px-4 text-xs text-muted-foreground">
                {feedback}
              </p>
            </div>
          </div>
        </div>
      </DialogPopup>
    </Dialog>
  );
}
