import { Accordion } from "../custom/accordion";
import { TableFilterSection } from "../data-table/data-table-filter-controls";
import { FilterRange } from "../data-table/filter-range";
import { money } from "../accounting/workspace";
import { useId } from "react";
import { Checkbox } from "../ui/checkbox";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Select, SelectTrigger, SelectValue, SelectPopup, SelectItem } from "../ui/select";
import type { RowFilters } from "../accounting/transactionFilters";
import type { Organization } from "../accounting/workspace";

export function TransactionFilters({ filters, onChange, organization, amountMax }: { filters: RowFilters; onChange: (filters: RowFilters) => void; organization: Organization; amountMax: number }) {
  const id = useId();
  const minimum = filters.min ? Math.round(Number(filters.min) * 100) : 0;
  const maximum = filters.max ? Math.round(Number(filters.max) * 100) : Math.max(amountMax, minimum);
  const sliderMax = Math.max(amountMax, maximum);
  const group = (
    key: "types" | "accounts" | "categories",
    title: string,
    options: { value: string; label: string }[],
  ) => (
    <TableFilterSection value={key} label={title}>
      <div className="max-h-40 space-y-2 overflow-auto">
        {options.map(option => (
          <Label key={option.value} className="flex cursor-pointer items-center gap-2 text-xs">
            <Checkbox checked={filters[key].includes(option.value)} onCheckedChange={checked => {
              const selected = checked
                ? [...filters[key], option.value]
                : filters[key].filter(value => value !== option.value);
              onChange({ ...filters, [key]: selected });
            }} />
            {option.label}
          </Label>
        ))}
      </div>
    </TableFilterSection>
  );
  const input = (key: "from" | "to" | "member" | "reference", label: string, type = "text") => (
    <div className="space-y-2">
      <Label htmlFor={`${id}-${key}`} className="text-xs">{label}</Label>
      <Input size="sm" id={`${id}-${key}`} type={type} value={filters[key]}
        onValueChange={value => onChange({ ...filters, [key]: value })} />
    </div>
  );
  return <div role="region" aria-label="Transaction filters" className="px-2">
    <Accordion type="multiple">
      {group("types", "Type", [{ value: "income", label: "Income" }, { value: "expense", label: "Expense" }, { value: "opening", label: "Opening balance" }, { value: "transfer-in", label: "Transfer in" }, { value: "transfer-out", label: "Transfer out" }])}
      {group("accounts", "Account", organization.accounts.map(account => ({ value: account.id, label: account.name })))}
      {group("categories", "Category", [...new Set(organization.entries.map(entry => entry.category))].sort().map(category => ({ value: category, label: category || "Uncategorized" })))}
      <TableFilterSection value="date" label="Date">
        <div className="space-y-3">{input("from", "From date", "date")}{input("to", "To date", "date")}</div>
      </TableFilterSection>
      <TableFilterSection value="amount" label="Amount">
        <FilterRange label="Amount" min={0} max={sliderMax} format={money}
          value={[minimum, maximum]}
          onChange={([min, max]) => onChange({ ...filters, min: min ? String(min / 100) : "", max: max === sliderMax ? "" : String(max / 100) })} />
      </TableFilterSection>
      <TableFilterSection value="member" label="Member">{input("member", "Member contains")}</TableFilterSection>
      <TableFilterSection value="reference" label="Receipt / Voucher">{input("reference", "Reference contains")}</TableFilterSection>
      <TableFilterSection value="attachments" label="Attachments">
        <Select value={filters.attachments} onValueChange={value => onChange({ ...filters, attachments: value ?? "all" })}>
          <SelectTrigger aria-label="Attachments"><SelectValue /></SelectTrigger>
          <SelectPopup><SelectItem value="all">All transactions</SelectItem><SelectItem value="with">With attachment</SelectItem><SelectItem value="without">Without attachment</SelectItem></SelectPopup>
        </Select>
      </TableFilterSection>
    </Accordion>
  </div>;
}
