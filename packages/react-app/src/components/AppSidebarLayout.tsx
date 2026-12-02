import { ReceiptImportDialog } from "./accounting/ReceiptImportDialog";
import { TransferDialog } from "./accounting/TransferDialog";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Building2,
  Landmark,
  Plus,
  Receipt,
  Settings2,
  PanelLeft,
  List,
  ChartNoAxesCombined,
} from "lucide-react";
import {
  HomeCommandPalette,
  type HomeCommand,
} from "./home/HomeCommandPalette";
import { CommandWorkspace } from "./accounting/CommandWorkspace";
import { Switch } from "./ui/switch";
import { Label } from "./ui/label";
import { Button } from "./ui/button";
import { Sidebar } from "./Sidebar";
import { WorkspacePageHeader } from "./WorkspacePageHeader";
import { useWorkspace } from "./accounting/useWorkspace";
import { MembersPage } from "./members/MembersPage";
import { AccountingWorkspace } from "./ledger/AccountingWorkspace";
import { CreateWorkspaceItemDialog } from "./accounting/CreateWorkspaceItemDialog";
import { OpeningBalanceDialog } from "./accounting/OpeningBalanceDialog";
import { EntryDialog } from "./accounting/EntryDialog";
import { EditTransactionDialog, DeleteTransactionDialog } from "./accounting/EditTransactionDialog";
import { accountOpeningBalance, type Entry } from "./accounting/workspace";

import { AppearanceDialog, type Theme } from "./settings/AppearanceDialog";
import { ShortcutKeyManager } from "./settings/ShortcutKeyManager";
import type { WorkspaceView } from "./sidebar/OrganizationNavigation";
import { Sheet, SheetPopup, SheetTitle } from "./ui/sheet";
import { TooltipProvider } from "./ui/tooltip";

export function AppSidebarLayout({ onSignOut }: { onSignOut?: () => Promise<void> } = {}) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const {
    organizations,
    loading,
    shortcutKeys,
    registerShortcutKey,
    revokeShortcutKey,
    addOrganization,
    addAccount,
    setOpeningBalance,
    addEntry,
    transfer,
    upload,
    importTransactions,
    updateEntry,
    deleteEntry,
  } = useWorkspace({ loadShortcutKeys: settingsOpen });
  const [blindMode, setBlindMode] = useState(
    () => localStorage.getItem("b-counting-blind-mode") === "true",
  );
  const [fullWorkspace, setFullWorkspace] = useState(false);
  const changeBlindMode = (enabled: boolean) => {
    localStorage.setItem("b-counting-blind-mode", String(enabled));
    setBlindMode(enabled);
    setFullWorkspace(false);
    setSettingsOpen(false);
    setPaletteOpen(false);
  };
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [error, setError] = useState("");
  const [organizationId, setOrganizationId] = useState("personal");
  const [accountId, setAccountId] = useState<string | null>(null);
  const [createKind, setCreateKind] = useState<
    "organization" | "account" | null
  >(null);
  const [transferOpen, setTransferOpen] = useState(false);
  const [openingBalanceAccountId, setOpeningBalanceAccountId] = useState<
    string | null
  >(null);
  const [importOpen, setImportOpen] = useState(false);
  const [entryOpen, setEntryOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<Entry | null>(null);
  const [deletingEntry, setDeletingEntry] = useState<Entry | null>(null);
  const organization =
    organizations.find((item) => item.id === organizationId) ??
    organizations[0];
  const account = organization?.accounts.find((item) => item.id === accountId);
  const [view, setView] = useState<WorkspaceView>("ledger");
  const workspaceHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (blindMode && fullWorkspace) workspaceHeading.current?.focus();
  }, [blindMode, fullWorkspace, view, organization?.id, accountId]);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [theme, setTheme] = useState<Theme>("system");
  const toggleSidebar = useCallback(() => {
    if (window.matchMedia("(max-width: 767px)").matches)
      setMobileOpen((open) => !open);
    else setSidebarOpen((open) => !open);
  }, []);

  useEffect(() => {
    const listener = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (blindMode && !fullWorkspace) return;
        if (!createKind && !entryOpen && !importOpen && !transferOpen && !openingBalanceAccountId && !settingsOpen && !editingEntry && !deletingEntry)
          setPaletteOpen((open) => !open);
        return;
      }
      if (
        (event.metaKey || event.ctrlKey) &&
        !event.shiftKey &&
        !event.altKey &&
        event.key.toLowerCase() === "b"
      ) {
        event.preventDefault();
        toggleSidebar();
      }
    };
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, [
    toggleSidebar,
    createKind,
    entryOpen,
    importOpen,
    transferOpen,
    openingBalanceAccountId,
    settingsOpen,
    blindMode,
    fullWorkspace,
    editingEntry,
    deletingEntry,
  ]);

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

  const navigate = (next: WorkspaceView) => {
    setView(next);
    setAccountId(null);
    setMobileOpen(false);
  };
  const commands: HomeCommand[] = [
    ...(onSignOut ? [{ id: "sign-out", label: "Sign out", icon: Settings2, run: () => { void onSignOut().catch(() => setError("Could not sign out. Try again.")); } }] : []),
    ...(organization?.accounts.length >= 2
      ? [
          {
            id: "transfer",
            label: "Transfer between accounts",
            icon: Landmark,
            run: () => setTransferOpen(true),
          },
        ]
      : []),
    ...(organization?.accounts.length
      ? [
          {
            id: "opening-balance",
            label: account
              ? `${accountOpeningBalance(organization, account.id) ? "Edit" : "Set"} opening balance for ${account.name}`
              : "Set or edit opening balance",
            description:
              "Adjust an existing account's opening balance without affecting income or expenses",
            icon: Landmark,
            run: () =>
              setOpeningBalanceAccountId(
                account?.id ?? organization.accounts[0]!.id,
              ),
          },
          {
            id: "import",
            label: "Import receipts with AI",
            icon: Receipt,
            run: () => setImportOpen(true),
          },
          {
            id: "entry",
            label: `New transaction in ${account?.name ?? organization.name}`,
            description:
              "Record an expense, income or membership fee collection",
            icon: Receipt,
            run: () => setEntryOpen(true),
          },
        ]
      : []),
    {
      id: "account",
      label: "New account",
      description: "Add a cash or bank account to this organisation",
      icon: Landmark,
      run: () => setCreateKind("account"),
    },
    {
      id: "organization",
      label: "New organisation",
      icon: Building2,
      run: () => setCreateKind("organization"),
    },
    {
      id: "ledger",
      label: "View all transactions",
      icon: List,
      run: () => navigate("ledger"),
    },
    {
      id: "summary",
      label: "View account summary",
      icon: ChartNoAxesCombined,
      run: () => navigate("summary"),
    },
    {
      id: "sidebar",
      label: "Toggle sidebar",
      shortcut: "Ctrl / ⌘ B",
      icon: PanelLeft,
      run: toggleSidebar,
    },
    {
      id: "blind-mode",
      label: "Enable blind mode",
      description: "Open guided commands and spoken reading controls",
      icon: Settings2,
      run: () => changeBlindMode(true),
    },
    {
      id: "settings",
      label: "Appearance settings",
      icon: Settings2,
      run: () => setSettingsOpen(true),
    },
    ...organizations.flatMap((org) => [
      {
        id: `org-${org.id}`,
        label: `Open ${org.name}`,
        icon: Building2,
        run: () => {
          setOrganizationId(org.id);
          setAccountId(null);
          setView("ledger");
        },
      },
      ...org.accounts.map((a) => ({
        id: `account-${a.id}`,
        label: `${a.name} · ${org.name}`,
        icon: Plus,
        run: () => {
          setOrganizationId(org.id);
          setAccountId(a.id);
          setView("ledger");
        },
      })),
    ]),
  ];
  const sidebarProps = {
    onOpenCommands: () => setPaletteOpen(true),
    organizations,
    onSwitch: (id: string) => {
      setOrganizationId(id);
      setAccountId(null);
    },
    onAddOrganization: () => setCreateKind("organization"),
    view,
    organization,
    selectedAccountId: accountId,
    onSelectAccount: (id: string) => {
      setAccountId(id);
      setView("ledger");
      setMobileOpen(false);
    },
    onAddAccount: () => setCreateKind("account"),
    onNavigate: navigate,
    onSettings: () => setSettingsOpen(true),
  };
  if (blindMode && !fullWorkspace)
    return (
      <CommandWorkspace
        organizations={organizations}
        initialOrgId={organization?.id}
        onWorkspace={(id, destination, selectedAccount) => {
          setOrganizationId(id);
          navigate(destination);
          setAccountId(selectedAccount ?? null);
          setFullWorkspace(true);
        }}
        loading={loading}
        onDisable={() => changeBlindMode(false)}
        addOrganization={addOrganization}
        addAccount={addAccount}
        setOpeningBalance={setOpeningBalance}
        addEntry={addEntry}
        upload={upload}
        transfer={transfer}
        importTransactions={importTransactions}
        updateEntry={updateEntry}
        deleteEntry={deleteEntry}
        onSignOut={onSignOut}
      />
    );
  if (!organization)
    return (
      <div className="p-8 space-y-4">
        <h1 className="text-2xl font-semibold">B Counting</h1>
        {onSignOut && <Button variant="ghost" onClick={() => void onSignOut().catch(() => setError("Could not sign out. Try again."))}>Sign out</Button>}
        <p>
          {loading
            ? "Loading your books…"
            : "Create your first organisation to start keeping accounts."}
        </p>
        {error && <p role="alert">{error}</p>}
        {!loading && (
          <Button
            onClick={async () => {
              try {
                await addOrganization("Lions Club");
              } catch (e) {
                setError(
                  e instanceof Error
                    ? e.message
                    : "Could not create organisation",
                );
              }
            }}
          >
            Create Lions Club organisation
          </Button>
        )}
      </div>
    );
  return (
    <TooltipProvider>
      <a
        href="#workspace"
        className="sr-only fixed left-4 top-4 z-50 rounded-md bg-primary px-4 py-2 text-primary-foreground focus:not-sr-only"
      >
        Skip to content
      </a>
      <div className="flex h-svh min-h-0 overflow-hidden bg-background text-foreground">
        {sidebarOpen && (
          <aside
            aria-label="Main sidebar"
            className="hidden w-64 shrink-0 border-r md:block"
          >
            <Sidebar {...sidebarProps} onClose={() => setSidebarOpen(false)} />
          </aside>
        )}
        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetPopup side="left" className="w-72 p-0" showCloseButton={false}>
            <SheetTitle className="sr-only">Navigation</SheetTitle>
            <Sidebar {...sidebarProps} onClose={() => setMobileOpen(false)} />
          </SheetPopup>
        </Sheet>
        <div className="flex min-w-0 flex-1 flex-col">
          {blindMode && <Button variant="outline" onClick={() => setFullWorkspace(false)}>Return to guided commands</Button>}
          <WorkspacePageHeader
            headingRef={workspaceHeading}
            organizationName={organization.name}
            accountName={account?.name}
            view={view}
            onToggleSidebar={toggleSidebar}
            onSettings={() => setSettingsOpen(true)}
            onSignOut={onSignOut ? async () => { try { await onSignOut(); } catch { setError("Could not sign out. Try again."); } } : undefined}
          />
          {error && (
            <p role="alert" className="px-5 text-destructive">
              {error}
            </p>
          )}
          <main
            id="workspace"
            tabIndex={-1}
            className="relative flex min-h-0 flex-1 flex-col overflow-auto outline-none"
          >
            <div className="mx-auto flex w-full max-w-[1600px] flex-col-reverse items-stretch gap-8 px-5 py-7 lg:flex-row lg:items-start lg:px-8">
              {view === "members" ? <MembersPage key={organization.id} organizationId={organization.id} blindMode={blindMode} /> : <AccountingWorkspace
                blindMode={blindMode}
                key={`${organizationId}-${accountId}-${view}`}
                organization={organization}
                accountId={accountId}
                view={view}
                onImport={() => setImportOpen(true)}
                onNewEntry={() => setEntryOpen(true)}
                onAddAccount={() => setCreateKind("account")}
                onTransfer={() => setTransferOpen(true)}
                onOpeningBalance={(id) => setOpeningBalanceAccountId(id)}
                onEditEntry={setEditingEntry}
                onDeleteEntry={setDeletingEntry}
              />}
            </div>
          </main>
        </div>
      </div>
      {createKind && (
        <CreateWorkspaceItemDialog
          kind={createKind}
          names={
            createKind === "organization"
              ? organizations.map((item) => item.name)
              : organization.accounts.map((item) => item.name)
          }
          onClose={() => setCreateKind(null)}
          onCreate={async (name, kind, openingBalance, openingDate) => {
            try {
              if (createKind === "organization") {
                const id = await addOrganization(name);
                setOrganizationId(id);
                setAccountId(null);
              } else
                await addAccount(
                  organization.id,
                  name,
                  kind,
                  openingBalance,
                  openingDate,
                );
              setCreateKind(null);
              setError("");
            } catch (e) {
              setError(e instanceof Error ? e.message : "Could not save");
              throw e;
            }
          }}
        />
      )}
      {transferOpen && (
        <TransferDialog
          accounts={organization.accounts}
          initialAccountId={accountId}
          onClose={() => setTransferOpen(false)}
          onCreate={async (input) => {
            await transfer(organization.id, input);
            setTransferOpen(false);
          }}
        />
      )}
      {openingBalanceAccountId && (
        <OpeningBalanceDialog
          key={openingBalanceAccountId}
          organization={organization}
          initialAccountId={openingBalanceAccountId}
          onClose={() => setOpeningBalanceAccountId(null)}
          onSave={async (targetAccountId, amount, date) => {
            await setOpeningBalance(
              organization.id,
              targetAccountId,
              amount,
              date,
            );
            setOpeningBalanceAccountId(null);
          }}
        />
      )}
      {importOpen && <ReceiptImportDialog key={organization.id} accounts={organization.accounts} accountId={accountId} upload={upload} onClose={() => setImportOpen(false)} onImportTransactions={importTransactions ? (bankId, report) => importTransactions(organization.id, bankId, report) : undefined} onCreate={async (entry) => { await addEntry(organization.id, entry); }} />}
      {editingEntry && <EditTransactionDialog key={editingEntry.id} entry={editingEntry} accounts={organization.accounts} onSave={updateEntry} onClose={() => setEditingEntry(null)} />}
      {deletingEntry && <DeleteTransactionDialog key={deletingEntry.id} entry={deletingEntry} onDelete={() => deleteEntry(deletingEntry.id)} onClose={() => setDeletingEntry(null)} />}
      {entryOpen && (
        <EntryDialog
          accounts={organization.accounts}
          accountId={accountId}
          upload={upload}
          onClose={() => setEntryOpen(false)}
          onCreate={async (entry) => {
            await addEntry(organization.id, entry);
            setEntryOpen(false);
          }}
        />
      )}
      <HomeCommandPalette
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        commands={commands}
      />
      <AppearanceDialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        theme={theme}
        onThemeChange={setTheme}
        title="Settings"
      >
        <ShortcutKeyManager
          organizations={organizations}
          keys={shortcutKeys}
          onCreateKey={registerShortcutKey}
          onRevokeKey={revokeShortcutKey}
        />
        <div className="mt-6 flex items-center justify-between gap-4 border-t pt-5">
          <div>
            <Label htmlFor="blind-mode">Blind mode</Label>
            <p
              id="blind-mode-help"
              className="mt-1 text-sm text-muted-foreground"
            >
              Start in guided commands with keyboard navigation and optional spoken summaries.
            </p>
          </div>
          <Switch
            id="blind-mode"
            checked={blindMode}
            onCheckedChange={changeBlindMode}
            aria-describedby="blind-mode-help"
          />
        </div>
      </AppearanceDialog>
    </TooltipProvider>
  );
}
