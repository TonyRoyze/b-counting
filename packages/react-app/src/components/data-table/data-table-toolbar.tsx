"use client";

import { useDataTable } from "@/components/data-table/data-table-provider";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import {
  Tooltip,
  TooltipPopup as TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useMediaQuery } from "@/hooks/use-media-query";
import { useHotKey } from "@/hooks/use-hot-key";
import { formatCompactNumber } from "@/lib/format";
import { useControls } from "@/components/controls";
import { PanelRightClose, PanelRightOpen } from "lucide-react";
import { DataTableFilterControlsDrawer } from "./data-table-filter-controls-drawer";
import { DataTableResetButton } from "./data-table-reset-button";
import { DataTableViewOptions } from "./data-table-view-options";
import { TOOLTIP_DELAY } from "./ui-compat";

interface DataTableToolbarProps {
  controls?: React.ReactNode;
  renderActions?: () => React.ReactNode;
}

export function DataTableToolbar({ controls, renderActions }: DataTableToolbarProps) {
  const { table, columnFilters, totalRows, filterRows } =
    useDataTable();
  const { open, setOpen } = useControls();
  const desktop = useMediaQuery("(min-width: 640px)");
  useHotKey(() => { if (desktop) setOpen(prev => !prev); }, "b", { shift: true });
  const rows = {
    total: totalRows ?? table.getCoreRowModel().rows.length,
    filtered: filterRows ?? table.getFilteredRowModel().rows.length,
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <TooltipProvider {...TOOLTIP_DELAY}>
          <Tooltip>
            <TooltipTrigger render={<Button variant="ghost" aria-label={open ? "Hide filters" : "Show filters"} aria-expanded={open} onClick={() => setOpen((prev) => !prev)} className="hidden gap-2 sm:flex" />}>{open ? (
                                        <>
                                          <PanelRightClose className="h-4 w-4" />
                                          <span>Hide filters</span>
                                        </>
                                      ) : (
                                        <>
                                          <PanelRightOpen className="h-4 w-4" />
                                          <span>Show filters</span>
                                        </>
                                      )}</TooltipTrigger>
            <TooltipContent side="right">
              <p className="text-nowrap">
                Toggle controls with{" "}
                <Kbd className="text-muted-foreground group-hover:text-accent-foreground ml-1">
                  <span className="mr-1">⌘/Ctrl+Shift+</span>
                  <span>B</span>
                </Kbd>
              </p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
        <div className="block sm:hidden">
          <DataTableFilterControlsDrawer controls={controls} />
        </div>
        <div>
          <p className="text-muted-foreground hidden text-sm sm:block">
            <span className="font-mono font-medium">
              {formatCompactNumber(rows.filtered)}
            </span>{" "}
            of{" "}
            <span className="font-mono font-medium">
              {formatCompactNumber(rows.total)}
            </span>{" "}
            row(s) <span className="sr-only sm:not-sr-only">filtered</span>
          </p>
          <p className="text-muted-foreground block text-sm sm:hidden">
            <span className="font-mono font-medium">
              {formatCompactNumber(rows.filtered)}
            </span>{" "}
            row(s)
          </p>
        </div>
      </div>
      <div className="ml-auto flex items-center gap-2">
        {columnFilters.length ? <DataTableResetButton /> : null}
        {renderActions?.()}
        <DataTableViewOptions />
      </div>
    </div>
  );
}
