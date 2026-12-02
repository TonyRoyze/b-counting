import { useRef } from "react";
import type { LucideIcon } from "lucide-react";
import { AutocompleteEmpty } from "../ui/autocomplete";
import {
  Command,
  CommandDialog,
  CommandDialogPopup,
  CommandFooter,
  CommandInput,
  CommandItem,
  CommandList,
  CommandPanel,
  CommandShortcut,
} from "../ui/command";
import { DialogTitle, DialogDescription } from "../ui/dialog";
import { Kbd } from "../ui/kbd";

export interface HomeCommand {
  id: string;
  label: string;
  icon: LucideIcon;
  shortcut?: string;
  description?: string;
  run: () => void;
  focusAfterClose?: () => HTMLElement | null;
}

export function HomeCommandPalette({
  open,
  onOpenChange,
  commands,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  commands: HomeCommand[];
}) {
  const focusAfterClose = useRef<(() => HTMLElement | null) | undefined>(
    undefined,
  );
  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandDialogPopup
        className="max-w-[670px] max-h-[min(520px,80vh)] overflow-hidden bg-popover! [--command-content-inset:1rem] dark:bg-[#262626]! dark:border-white/10"
        finalFocus={() => {
          const target = focusAfterClose.current?.();
          focusAfterClose.current = undefined;
          return target ?? true;
        }}
      >
        <DialogTitle className="sr-only">Command palette</DialogTitle>
        <DialogDescription className="sr-only">
          Search commands. Use the arrow keys to choose a command and Enter to
          run it.
        </DialogDescription>
        <Command
          items={commands}
          itemToStringValue={(command) => (command as HomeCommand).label}
        >
          <CommandInput
            aria-label="Search commands"
            placeholder="Search commands, organisations and accounts…"
          />
          <CommandPanel className="flex min-h-0 flex-1 flex-col rounded-none pb-2">
            <p className="px-4 pb-1 pt-4 text-xs text-muted-foreground">Actions</p>
            <AutocompleteEmpty className="py-8">
              No matching commands.
            </AutocompleteEmpty>
            <CommandList aria-label="Commands" className="max-h-[350px] overflow-y-auto px-1.5! py-0!">
              {(command: HomeCommand) => (
                <CommandItem
                  className="min-h-9 gap-3 rounded-sm px-2.5 py-2 text-sm data-highlighted:bg-[#dce9e5]! dark:data-highlighted:bg-[#374e49]!"
                  key={command.id}
                  value={command}
                  onClick={() => {
                    focusAfterClose.current = command.focusAfterClose;
                    onOpenChange(false);
                    command.run();
                  }}
                >
                  <command.icon className="size-4 shrink-0" />
                  <span className="min-w-0 flex-1"><span className="block">{command.label}</span>{command.description && <span className="mt-0.5 block text-xs text-muted-foreground">{command.description}</span>}</span>
                  {command.shortcut && (
                    <CommandShortcut className="font-mono text-xs tracking-normal text-foreground">{command.shortcut}</CommandShortcut>
                  )}
                </CommandItem>
              )}
            </CommandList>
          </CommandPanel>
        </Command>
        <CommandFooter className="justify-start gap-4 px-4 text-sm text-foreground">
          <span>
            <Kbd>↑</Kbd> <Kbd>↓</Kbd> Navigate
          </span>
          <span>
            <Kbd>Enter</Kbd> Select
          </span>
          <span>
            <Kbd>Esc</Kbd> Close
          </span>
        </CommandFooter>
      </CommandDialogPopup>
    </CommandDialog>
  );
}
