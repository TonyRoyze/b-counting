import { Button } from "./ui/button";
import { useState } from "react";
import { PanelLeftClose, Search, Settings2 } from "lucide-react";
import { IconButton } from "./ui/icon-button";
import { Input } from "./ui/input";
import { Kbd } from "./ui/kbd";
import { ScrollArea } from "./ui/scroll-area";
import { OrganizationGroup } from "./sidebar/OrganizationGroup";
import type { Organization } from "./accounting/workspace";
import {
  OrganizationNavigation,
  type WorkspaceView,
} from "./sidebar/OrganizationNavigation";

export function Sidebar({
  onOpenCommands,
  organizations,
  onSwitch,
  onAddOrganization,
  view,
  onNavigate,
  onClose,
  onSettings,
  organization,
  selectedAccountId,
  onSelectAccount,
  onAddAccount,
}: {
  onOpenCommands: () => void;
  organizations: Organization[];
  onSwitch: (id: string) => void;
  onAddOrganization: () => void;
  organization: Organization;
  selectedAccountId: string | null;
  onSelectAccount: (id: string) => void;
  onAddAccount: () => void;
  view: WorkspaceView;
  onNavigate: (view: WorkspaceView) => void;
  onClose: () => void;
  onSettings: () => void;
}) {
  const [search, setSearch] = useState("");
  return (
    <div className="flex h-full min-h-0 flex-col bg-sidebar text-sidebar-foreground">
      <div className="sidebar-titlebar flex h-14 shrink-0 items-center gap-2 border-b border-sidebar-border/50 px-3">
        <span className="flex size-6 items-center justify-center rounded-md bg-primary text-xs font-semibold text-primary-foreground">
          B
        </span>
        <span className="flex-1 text-sm font-semibold tracking-tight">
          B Counting
        </span>
        <IconButton label="Close sidebar" onClick={onClose}>
          <PanelLeftClose />
        </IconButton>
      </div>
      <Button
        variant="outline"
        onClick={onOpenCommands}
        className="mx-3 mt-4 justify-start gap-2 text-muted-foreground"
      >
        <Search className="size-4" />
        Search commands…<Kbd className="ml-auto">⌘ / Ctrl K</Kbd>
      </Button>
      <div className="relative mx-3 my-4">
        <Search
          className="pointer-events-none absolute left-2 top-2 z-10 size-4 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          type="search"
          aria-label="Search pages"
          placeholder="Search pages & accounts"
          value={search}
          onValueChange={setSearch}
          unstyled
          className="w-full rounded-md bg-transparent pl-6 focus-within:bg-background"
        />
      </div>
      <ScrollArea className="flex-1 px-2">
        <OrganizationNavigation
          view={view}
          onNavigate={onNavigate}
          search={search}
          accountSelected={selectedAccountId !== null}
          uncategorizedCount={
            organization.entries.filter((entry) => !entry.category).length
          }
        />
        <div className="mt-5 space-y-2">
          <p className="px-2 text-xs text-muted-foreground">Organisations</p>
          {organizations.map((org) => (
            <OrganizationGroup
              key={org.id}
              organization={org}
              selected={org.id === organization.id}
              selectedAccountId={selectedAccountId}
              search={search}
              onSwitch={() => onSwitch(org.id)}
              onSelectAccount={onSelectAccount}
              onAddAccount={onAddAccount}
            />
          ))}
          <Button variant="ghost" onClick={onAddOrganization}>
            + Add organisation
          </Button>
        </div>
      </ScrollArea>
      <div className="space-y-3 p-3">
        <div className="flex items-center justify-between">
          <IconButton label="Appearance settings" onClick={onSettings}>
            <Settings2 />
          </IconButton>
          <span className="flex items-center gap-1 text-muted-foreground">
            <Kbd>Ctrl / ⌘</Kbd>
            <Kbd>B</Kbd>
          </span>
        </div>
      </div>
    </div>
  );
}
