import type { ComponentProps } from "react";
import { Button } from "./button";
import { Kbd } from "./kbd";
import { Tooltip, TooltipPopup, TooltipTrigger } from "./tooltip";

export function IconButton({
  label,
  shortcut,
  ...props
}: ComponentProps<typeof Button> & { label: string; shortcut?: string }) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost-muted"
            size="icon-sm"
            aria-label={label}
            {...props}
          />
        }
      />
      <TooltipPopup>
        <span className="inline-flex items-center gap-3">
          {label}
          {shortcut && <Kbd>{shortcut}</Kbd>}
        </span>
      </TooltipPopup>
    </Tooltip>
  );
}
