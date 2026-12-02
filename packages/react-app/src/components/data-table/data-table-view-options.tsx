"use client";

import { useState } from "react";
import { GripVertical, Search, Settings2 } from "lucide-react";
import { Sortable, SortableDragHandle, SortableItem } from "@/components/custom/sortable";
import { useDataTable } from "@/components/data-table/data-table-provider";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

export function DataTableViewOptions() {
  const { table, enableColumnOrdering } = useDataTable();
  const [search, setSearch] = useState("");
  const query = search.trim().toLowerCase();
  const columns = table.getAllLeafColumns();
  const order = [...new Set([...table.state.columnOrder, ...columns.map(column => column.id)])];
  const options = columns
    .filter(column => column.getCanHide())
    .sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
  const visibleOptions = options.filter(column =>
    (column.columnDef.meta?.label || column.id).toLowerCase().includes(query)
  );
  const canReorder = enableColumnOrdering && !query;

  return (
    <Popover onOpenChange={open => { if (!open) setSearch(""); }}>
      <PopoverTrigger render={<Button variant="outline" size="icon" aria-label="Visible columns" />}>
        <Settings2 className="size-4" />
      </PopoverTrigger>
      <PopoverContent side="bottom" align="end" className="w-64 max-w-[calc(100vw-2rem)] gap-0 p-0">
        <div className="relative border-b p-2">
          <Search aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 z-10 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            size="sm"
            type="search"
            aria-label="Search columns"
            value={search}
            onValueChange={setSearch}
            placeholder="Search columns…"
            className="pl-7"
          />
        </div>
        <div className="max-h-[min(20rem,45dvh)] overflow-y-auto overscroll-contain p-1" role="group" aria-label="Columns">
          {!visibleOptions.length && <p className="px-3 py-2 text-sm text-muted-foreground">No columns found.</p>}
          <Sortable
            value={visibleOptions.map(column => ({ id: column.id }))}
            onValueChange={items => {
              const movable = new Set(visibleOptions.map(column => column.id));
              const reordered = items.map(item => item.id);
              let index = 0;
              table.setColumnOrder(order.map(id => movable.has(id) ? reordered[index++] : id));
            }}
          >
            {visibleOptions.map(column => {
              const label = column.columnDef.meta?.label || column.id;
              return (
                <SortableItem key={column.id} value={column.id} className="flex min-h-9 items-center rounded-md pr-1 hover:bg-muted focus-within:bg-muted">
                  <Label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 px-2 py-2 text-sm">
                    <Checkbox checked={column.getIsVisible()} onCheckedChange={checked => column.toggleVisibility(checked)} />
                    <span className="min-w-0 break-words">{label}</span>
                  </Label>
                  {canReorder && (
                    <SortableDragHandle variant="ghost" size="icon" aria-label={`Reorder ${label}`} className="size-7 shrink-0 text-muted-foreground">
                      <GripVertical className="size-4" aria-hidden="true" />
                    </SortableDragHandle>
                  )}
                </SortableItem>
              );
            })}
          </Sortable>
        </div>
      </PopoverContent>
    </Popover>
  );
}
