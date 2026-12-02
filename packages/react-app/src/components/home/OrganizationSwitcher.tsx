import { Building2, Plus } from "lucide-react";
import type { Ref } from "react";
import { Button } from "../ui/button";
import { Separator } from "../ui/separator";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectPopup,
  SelectItem,
} from "../ui/select";

export function OrganizationSwitcher({
  organizations,
  selectedId,
  onSwitch,
  onAdd,
  triggerRef,
}: {
  organizations: { id: string; name: string }[];
  selectedId: string;
  onSwitch: (id: string) => void;
  onAdd: () => void;
  triggerRef?: Ref<HTMLButtonElement>;
}) {
  return (
    <>
      <div className="px-4 pt-4 pb-2">
        <h2 className="mb-3 text-xs font-medium text-muted-foreground">
          Organizations
        </h2>
        <Select
          value={selectedId}
          items={organizations.map((organization) => ({
            value: organization.id,
            label: organization.name,
          }))}
          onValueChange={(value) => {
            if (value) onSwitch(value);
          }}
        >
          <SelectTrigger
            ref={triggerRef}
            aria-label="Switch organization"
            className="min-h-11 w-full border-transparent bg-muted/50 shadow-none"
          >
            <Building2 className="size-4 shrink-0 text-muted-foreground" />
            <SelectValue />
          </SelectTrigger>
          <SelectPopup alignItemWithTrigger={false}>
            {organizations.map((organization) => (
              <SelectItem key={organization.id} value={organization.id}>
                {organization.name}
              </SelectItem>
            ))}
          </SelectPopup>
        </Select>
      </div>
      <Button
        variant="ghost-muted"
        className="mx-2 mb-2 justify-start text-xs"
        onClick={onAdd}
      >
        <Plus />
        Add organization
      </Button>
      <Separator />
      <p className="px-4 py-4 text-xs text-muted-foreground">
        {organizations.length}{" "}
        {organizations.length === 1 ? "organization" : "organizations"}
      </p>
    </>
  );
}
