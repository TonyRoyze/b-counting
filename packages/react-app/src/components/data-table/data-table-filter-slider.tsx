"use client";

import { useDataTable } from "@/components/data-table/data-table-provider";
import { money } from "../accounting/workspace";
import { FilterRange } from "./filter-range";
import type { DataTableSliderFilterField } from "./types";

export function DataTableFilterSlider<TData>({
  value,
  label,
  min: defaultMin,
  max: defaultMax,
  unit,
}: DataTableSliderFilterField<TData>) {
  const id = value as string;
  const { table, columnFilters, getFacetedMinMaxValues } = useDataTable();
  const column = table.getColumn(id);
  const filter = columnFilters.find(item => item.id === id)?.value;
  const range = typeof filter === "number" ? [filter, filter] : Array.isArray(filter) ? filter : undefined;
  const [domainMin, domainMax] = unit === "LKR"
    ? [defaultMin, defaultMax]
    : getFacetedMinMaxValues?.(table, id) ?? column?.getFacetedMinMaxValues() ?? [defaultMin, defaultMax];
  const min = Math.min(domainMin, range?.[0] ?? domainMin);
  const max = Math.max(domainMax, range?.[1] ?? domainMax);

  return (
    <FilterRange
      label={label}
      min={min}
      max={max}
      value={range ?? [min, max]}
      format={unit === "LKR" ? money : value => unit ? `${value.toLocaleString()} ${unit}` : value.toLocaleString()}
      onChange={([low, high]) => column?.setFilterValue(low === min && high === max ? undefined : [low, high])}
    />
  );
}
