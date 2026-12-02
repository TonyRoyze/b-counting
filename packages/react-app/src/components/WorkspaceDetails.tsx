import { Building2, Plus, Wallet } from "lucide-react";
import { Separator } from "./ui/separator";
import { Button } from "./ui/button";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectPopup,
  SelectItem,
} from "./ui/select";
import {
  organizationBalance,
  money,
  type Organization,
} from "./accounting/workspace";

export function WorkspaceDetails({
  organizations,
  organization,
  onSwitch,
  onCreate,
}: {
  organizations: Organization[];
  organization: Organization;
  onSwitch: (id: string) => void;
  onCreate: () => void;
}) {
  return (
    <section
      aria-label="Workspace details"
      className="w-full overflow-hidden rounded-2xl border bg-card text-sm shadow-xs"
    >
      <div className="p-4">
        <p className="mb-3 text-[10px] font-medium uppercase tracking-[0.15em] text-muted-foreground">
          Organization
        </p>
        <Select
          value={organization.id}
          onValueChange={(value) => {
            if (value) onSwitch(value);
          }}
          items={organizations.map((org) => ({
            value: org.id,
            label: org.name,
          }))}
        >
          <SelectTrigger
            aria-label="Switch organization"
            className="h-auto min-h-11 border-transparent bg-muted/60 px-3 shadow-none"
          >
            <span className="flex size-7 shrink-0 items-center justify-center rounded-md border bg-background text-primary">
              <Building2 className="size-4" />
            </span>
            <SelectValue />
          </SelectTrigger>
          <SelectPopup alignItemWithTrigger={false}>
            {organizations.map((org) => (
              <SelectItem key={org.id} value={org.id}>
                {org.name}
              </SelectItem>
            ))}
          </SelectPopup>
        </Select>
        <Button
          variant="ghost-muted"
          size="sm"
          className="mt-2 w-full justify-start px-2 text-xs"
          onClick={onCreate}
        >
          <Plus /> New organization
        </Button>
      </div>
      <Separator />
      <dl className="space-y-4 p-4 text-xs">
        <div className="flex items-center justify-between">
          <dt className="text-muted-foreground">Base currency</dt>
          <dd>LKR · Sri Lankan rupee</dd>
        </div>
        <div className="flex items-center justify-between">
          <dt className="text-muted-foreground">Accounts</dt>
          <dd>{organization.accounts.length}</dd>
        </div>
        <div className="flex items-center justify-between">
          <dt className="text-muted-foreground">Transactions</dt>
          <dd>{organization.entries.length}</dd>
        </div>
      </dl>
      <Separator />
      <div className="flex items-center gap-3 p-4">
        <Wallet className="size-4 text-muted-foreground" />
        <span className="flex-1 text-xs text-muted-foreground">
          Total balance
        </span>
        <span className="text-sm font-medium tabular-nums">
          {money(organizationBalance(organization))}
        </span>
      </div>
    </section>
  );
}
