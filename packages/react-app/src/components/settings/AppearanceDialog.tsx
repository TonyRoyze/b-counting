import type { ReactNode } from "react";
import { Laptop, Moon, Sun } from "lucide-react";
import {
  Dialog,
  DialogPopup,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "../ui/dialog";
import { ToggleGroup, ToggleGroupItem } from "../ui/toggle-group";

export type Theme = "light" | "dark" | "system";
export function AppearanceDialog({
  open,
  onOpenChange,
  theme,
  onThemeChange,
  title = "Appearance",
  children,
}: {
  title?: string;
  children?: ReactNode;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  theme: Theme;
  onThemeChange: (theme: Theme) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPopup className="max-h-[calc(100dvh-2rem)] max-sm:max-h-[calc(100dvh-3rem)] overflow-hidden sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            Make this workspace feel like yours.
          </DialogDescription>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-6">
          <p id="theme-label" className="mb-3 text-sm font-medium">
            Theme
          </p>
          <ToggleGroup
            aria-labelledby="theme-label"
            value={[theme]}
            onValueChange={(value) => {
              if (value[0]) onThemeChange(value[0] as Theme);
            }}
            className="w-full"
          >
            <ToggleGroupItem value="light" className="flex-1">
              <Sun />
              Light
            </ToggleGroupItem>
            <ToggleGroupItem value="dark" className="flex-1">
              <Moon />
              Dark
            </ToggleGroupItem>
            <ToggleGroupItem value="system" className="flex-1">
              <Laptop />
              System
            </ToggleGroupItem>
          </ToggleGroup>
          {children}
        </div>
      </DialogPopup>
    </Dialog>
  );
}
