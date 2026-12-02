import { Landmark, Wallet } from "lucide-react";
import { Button } from "../ui/button";
import {
  accountBalance,
  money,
  type Organization,
} from "../accounting/workspace";

export function AccountNavigation({
  organization,
  selectedAccountId,
  search,
  onSelect,
}: {
  organization: Organization;
  selectedAccountId: string | null;
  search: string;
  onSelect: (id: string) => void;
}) {
  const accounts = organization.accounts.filter((account) =>
    account.name.toLowerCase().includes(search.toLowerCase().trim()),
  );
  return (
    <nav aria-label="Accounts" className="space-y-1">
      {accounts.map((account) => {
        const Icon = account.kind === "bank" ? Landmark : Wallet;
        return (
          <Button
            key={account.id}
            variant="ghost"
            className="h-auto min-h-12 w-full justify-start px-3 py-2 aria-[current=page]:bg-background aria-[current=page]:shadow-xs"
            aria-label={`${account.name}, ${account.kind} account`}
            aria-current={selectedAccountId === account.id ? "page" : undefined}
            onClick={() => onSelect(account.id)}
          >
            <Icon className="size-4 text-muted-foreground" />
            <span className="min-w-0 flex-1 text-left">
              <span className="block truncate text-sm font-normal">
                {account.name}
              </span>
              <span className="block text-[11px] font-normal text-muted-foreground">
                {account.kind === "cash" ? "Cash account" : "Bank account"}
              </span>
            </span>
            <span className="text-[11px] font-normal tabular-nums text-muted-foreground">
              {money(accountBalance(organization, account.id))}
            </span>
          </Button>
        );
      })}
      {accounts.length === 0 && (
        <p className="px-3 py-3 text-xs text-muted-foreground">
          {search
            ? "No matching accounts."
            : "Add an account to start your ledger."}
        </p>
      )}
    </nav>
  );
}
