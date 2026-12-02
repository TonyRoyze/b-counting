import { useState } from "react";
import { ChevronDown, Plus } from "lucide-react";
import { Button } from "../ui/button";
import { IconButton } from "../ui/icon-button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "../ui/collapsible";
import { AccountNavigation } from "./AccountNavigation";
import type { Organization } from "../accounting/workspace";

export function OrganizationGroup({
  organization,
  selected,
  selectedAccountId,
  search,
  onSwitch,
  onSelectAccount,
  onAddAccount,
}: {
  organization: Organization;
  selected: boolean;
  selectedAccountId: string | null;
  search: string;
  onSwitch: () => void;
  onSelectAccount: (id: string) => void;
  onAddAccount: () => void;
}) {
  const [expanded, setExpanded] = useState(selected);
  return (
    <Collapsible
      open={search.trim() ? true : expanded}
      onOpenChange={setExpanded}
    >
      <div
        className={`group/org flex min-w-0 items-center rounded-md ${selected ? "bg-secondary" : ""}`}
      >
        <CollapsibleTrigger
          render={
            <Button
              variant="ghost"
              className="min-w-0 flex-1 justify-start gap-2 px-2 font-normal"
            />
          }
          aria-label={organization.name}
          onClick={() => {
            if (!selected) {
              onSwitch();
              setExpanded(true);
            }
          }}
        >
          <ChevronDown className="size-3 shrink-0 text-muted-foreground transition-transform in-[[aria-expanded=false]]:-rotate-90" />
          <span className="min-w-0 truncate">{organization.name}</span>
        </CollapsibleTrigger>
        <IconButton
          label={`Add account to ${organization.name}`}
          size="icon-xs"
          className="mr-1 shrink-0 opacity-0 transition-opacity group-hover/org:opacity-100 group-focus-within/org:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100"
          onClick={() => {
            if (!selected) onSwitch();
            setExpanded(true);
            onAddAccount();
          }}
        >
          <Plus />
        </IconButton>
      </div>
      <CollapsibleContent className="pt-1 pl-5">
        <AccountNavigation
          organization={organization}
          selectedAccountId={selected ? selectedAccountId : null}
          search={search}
          onSelect={(id) => {
            if (!selected) onSwitch();
            onSelectAccount(id);
          }}
        />
      </CollapsibleContent>
    </Collapsible>
  );
}
