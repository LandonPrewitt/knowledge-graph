/**
 * Disclosure: a show/hide section with a smooth height animation. Replaces native
 * <details>/<summary> (whose open/close is instant and whose marker is a browser
 * triangle).
 *
 * The header is a real button (aria-expanded, aria-controls) holding `title` and a
 * chevron that turns when open. `actions` render beside the header button, not
 * inside it, so extra buttons there stay valid and clickable. `tools` are the same but
 * sit before the chevron and only show while the section is open. Works uncontrolled
 * (`defaultOpen`) or controlled (`open` + `onOpenChange`). Styling is minimal on
 * purpose; pass classes for the look of each place it is used.
 *
 * @example
 *   <Disclosure
 *     title={<>Connections <small>{count}</small></>}
 *     open={!!expanded.connections}
 *     onOpenChange={(open) => setExpanded((old) => ({ ...old, connections: open }))}
 *     actions={<IconButton icon={PlusIcon} label="Add connection" size="sm" variant="ghost" onClick={add} />}
 *   >
 *     {list}
 *   </Disclosure>
 */
import { useId, useState, type ReactNode } from "react";

import { cn } from "../../lib/cn";
import { ChevronDownIcon } from "../icons/chevron-down";
import { Collapse } from "./Collapse";

export interface DisclosureProps {
  title: ReactNode;
  children: ReactNode;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Controls shown at the end of the header row (outside the toggle button). */
  actions?: ReactNode;
  /**
   * Controls for the content, shown while it is open, between the title and the end chevron.
   * They lie over the toggle button, not inside it, so keep the title short.
   */
  tools?: ReactNode;
  className?: string;
  /** Classes for the header toggle button. */
  headerClassName?: string;
  /** Classes for the content wrapper. */
  contentClassName?: string;
  /** Put the chevron before the title instead of after it. */
  chevronStart?: boolean;
}

export function Disclosure({
  title,
  children,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  actions,
  tools,
  className,
  headerClassName,
  contentClassName,
  chevronStart = false,
}: DisclosureProps) {
  const id = useId();
  const [openState, setOpenState] = useState(defaultOpen);
  const open = openProp ?? openState;
  const toggle = () => {
    if (openProp === undefined) setOpenState(!open);
    onOpenChange?.(!open);
  };

  const chevron = (
    <ChevronDownIcon
      size={16}
      aria-hidden="true"
      className={cn("text-muted transition-transform duration-200", !open && "-rotate-90")}
    />
  );

  return (
    <div className={className} data-open={open || undefined}>
      {/* The tools share the toggle's grid cell, or take a row below it in a very narrow container. */}
      <div
        className={cn(
          "grid grid-cols-[minmax(0,1fr)_auto] items-center",
          !!tools && "transition-[grid-template-rows] duration-[240ms] @max-[270px]:grid-rows-[auto_0fr]",
          !!tools && open && "@max-[270px]:grid-rows-[auto_1fr]",
        )}
      >
        <button
          type="button"
          aria-expanded={open}
          aria-controls={open ? id : undefined}
          onClick={toggle}
          className={cn(
            "col-start-1 row-start-1 flex min-w-0 cursor-pointer items-center gap-2 text-left transition-colors",
            "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
            headerClassName,
          )}
        >
          {chevronStart && chevron}
          <span className="min-w-0 flex-1">{title}</span>
          {!chevronStart && chevron}
        </button>
        {tools && (
          <div
            inert={!open}
            className={cn(
              "col-start-1 row-start-1 mr-7 justify-self-end transition-opacity @max-[310px]:mr-[22px]",
              "@max-[270px]:col-span-full @max-[270px]:row-start-2 @max-[270px]:mr-0 @max-[270px]:min-h-0 @max-[270px]:overflow-hidden",
              !open && "opacity-0",
            )}
          >
            <div className="@max-[270px]:pb-2">{tools}</div>
          </div>
        )}
        {actions && <div className="col-start-2 row-start-1 ml-2 flex items-center gap-2">{actions}</div>}
      </div>
      <Collapse id={id} open={open} className={contentClassName}>
        {children}
      </Collapse>
    </div>
  );
}
