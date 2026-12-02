import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { Kbd } from "@/components/ui/kbd";
import {
  Tooltip,
  TooltipPopup as TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useHotKey } from "@/hooks/use-hot-key";
import { useMediaQuery } from "@/hooks/use-media-query";
import { VisuallyHidden } from "@radix-ui/react-visually-hidden";
import { FilterIcon } from "lucide-react";
import React from "react";
import { DataTableFilterControls } from "./data-table-filter-controls";
import { TOOLTIP_DELAY } from "./ui-compat";

export function DataTableFilterControlsDrawer({ controls }: { controls?: React.ReactNode }) {
  const triggerButtonRef = React.useRef<HTMLButtonElement>(null);
  const isMobile = useMediaQuery("(width < 640px)");

  useHotKey(() => {
    triggerButtonRef.current?.click();
  }, "b", { shift: true });

  return (
    <Drawer>
      <TooltipProvider {...TOOLTIP_DELAY}>
        <Tooltip>
          <TooltipTrigger render={<DrawerTrigger render={<Button aria-label="Open filter drawer" ref={isMobile ? triggerButtonRef : null} variant="ghost" size="icon" className="h-9 w-9" />} />}><FilterIcon className="h-4 w-4" /></TooltipTrigger>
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
      <DrawerContent className="max-h-[calc(100dvh-4rem)]">
        <VisuallyHidden>
          <DrawerHeader>
            <DrawerTitle>Filters</DrawerTitle>
            <DrawerDescription>Adjust your table filters</DrawerDescription>
          </DrawerHeader>
        </VisuallyHidden>
        <div className="flex-1 overflow-y-auto px-4">
          {controls ?? <DataTableFilterControls />}
        </div>
        <DrawerFooter>
          <DrawerClose render={<Button variant="outline" className="w-full" />}>Close
                              </DrawerClose>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}
