import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { Button } from "../ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "../ui/collapsible";
import type { HomePreferences } from "../settings/homePreferences";

export function OrganizationAccounts({
  organization,
  selectedId,
  search,
  preferences,
  onSelect,
}: {
  organization: { name: string; accounts: { id: string; title: string }[] };
  selectedId: string | null;
  search: string;
  preferences: HomePreferences;
  onSelect: (id: string) => void;
}) {
  const [expanded, setExpanded] = useState(true);
  const accounts = organization.accounts
    .filter((account) =>
      account.title.toLowerCase().includes(search.toLowerCase()),
    )
    .sort((a, b) =>
      preferences.accountOrder === "name" ? a.title.localeCompare(b.title) : 0,
    );
  const initials = organization.name
    .trim()
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return (
    <Collapsible
      open={search.trim() ? true : expanded}
      onOpenChange={setExpanded}
    >
      <CollapsibleTrigger
        render={
          <Button
            variant="ghost"
            className="group h-10 w-full justify-start gap-3 px-2 font-normal"
          />
        }
        aria-label={`${organization.name} accounts`}
      >
        <span
          aria-hidden="true"
          className="flex size-5 shrink-0 items-center justify-center rounded-md bg-fuchsia-500/15 text-[9px] font-semibold text-fuchsia-700 dark:text-fuchsia-300"
        >
          {initials}
        </span>
        <span className="min-w-0 flex-1 truncate text-left text-sm">
          {organization.name}
        </span>
        <ChevronDown className="size-3 shrink-0 text-muted-foreground transition-transform group-aria-[expanded=false]:-rotate-90" />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <nav aria-label={`${organization.name} accounts`} className="pb-2 pl-7">
          {accounts.map((account) => (
            <Button
              key={account.id}
              variant="ghost"
              aria-label={account.title}
              aria-current={selectedId === account.id ? "page" : undefined}
              onClick={() => onSelect(account.id)}
              className={`mb-0.5 ${preferences.compactAccounts ? "h-8" : "h-10"} w-full justify-start rounded-md px-2 text-sm font-normal text-muted-foreground aria-[current=page]:bg-background aria-[current=page]:text-foreground`}
            >
              <span className="truncate">{account.title}</span>
            </Button>
          ))}
          {accounts.length === 0 && (
            <p className="px-2 py-2 text-xs leading-5 text-muted-foreground">
              {organization.accounts.length === 0
                ? "No accounts in this organization yet."
                : "No matching accounts."}
            </p>
          )}
        </nav>
      </CollapsibleContent>
    </Collapsible>
  );
}
