"use client";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/custom/accordion";
import { useDataTable } from "@/components/data-table/data-table-provider";
import * as React from "react";
import { DataTableFilterCheckbox } from "./data-table-filter-checkbox";
import { DataTableFilterInput } from "./data-table-filter-input";
import { DataTableFilterResetButton } from "./data-table-filter-reset-button";
import { DataTableFilterSlider } from "./data-table-filter-slider";
import { DataTableFilterTimerange } from "./data-table-filter-timerange";

// FIXME: use @container (especially for the slider element) to restructure elements

// TODO: only pass the columns to generate the filters!
// https://tanstack.com/table/latest/docs/framework/react/examples/filters

// Pluggable filter registry — extend by adding entries
export const FILTER_COMPONENTS: Record<string, React.ComponentType<any>> = {
  checkbox: DataTableFilterCheckbox,
  input: DataTableFilterInput,
  slider: DataTableFilterSlider,
  timerange: DataTableFilterTimerange,
};

export function DataTableFilterControls() {
  const { filterFields } = useDataTable();
  const [isMounted, setIsMounted] = React.useState(false);

  React.useEffect(() => {
    const timer = setTimeout(() => setIsMounted(true), 0);
    return () => clearTimeout(timer);
  }, []);

  return (
    <Accordion
      type="multiple"
      className={
        isMounted
          ? undefined
          : "[&_[data-slot=accordion-content]]:!animate-none"
      }
      defaultValue={filterFields
        ?.filter(({ defaultOpen }) => defaultOpen)
        ?.map(({ value }) => value as string)}
    >
      {filterFields?.map((field) => {
        const value = field.value as string;
        const FilterComponent = FILTER_COMPONENTS[field.type];
        if (!FilterComponent) return null;
        return (
          <TableFilterSection key={value} value={value} label={field.label}
            alias={value !== field.label.toLowerCase() && !field.commandDisabled ? value : undefined}
            reset={<DataTableFilterResetButton {...field} />}>
            <FilterComponent {...field} />
          </TableFilterSection>
        );
      })}
    </Accordion>
  );
}

export function TableFilterSection({ value, label, alias, reset, children }: {
  value: string;
  label: string;
  alias?: string;
  reset?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <AccordionItem value={value} className="-mx-2 px-2">
      <AccordionTrigger className="w-full items-center gap-2 px-2 py-0 hover:no-underline">
        <div className="flex w-full items-center justify-between gap-2 py-3 pr-2">
          <div className="flex min-w-0 items-center gap-2">
            <span className="text-sm font-medium">{label}</span>
            {alias && <span className="text-muted-foreground truncate font-mono text-[10px]">{alias}</span>}
          </div>
          {reset}
        </div>
      </AccordionTrigger>
      <AccordionContent><div className="p-1">{children}</div></AccordionContent>
    </AccordionItem>
  );
}
