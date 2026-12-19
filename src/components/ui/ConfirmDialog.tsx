/**
 * ConfirmDialog: promise-based replacement for window.confirm.
 *
 * <ConfirmProvider> is mounted once (src/main.tsx). Anywhere below it,
 * `useConfirm()` returns `confirm(options)`, which opens an animated alert dialog
 * and resolves to true (confirmed) or false (cancelled, Escape, backdrop click).
 * Focus is trapped in the dialog and starts on Cancel for dangerous actions, on the
 * confirm button otherwise. Calls made while one is open wait their turn.
 *
 * @example
 *   const confirm = useConfirm();
 *   async function remove() {
 *     const ok = await confirm({
 *       title: `Delete “${entity.name}”?`,
 *       message: "Its relationships are removed too. This can't be undone.",
 *       confirmLabel: "Delete",
 *       danger: true,
 *     });
 *     if (ok) onSaveBundle(next);
 *   }
 */
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";

import { confirmDialogKeyAction } from "../../engine/selection";
import { CheckIcon } from "../icons/check";
import { TrashIcon } from "../icons/trash";
import { XIcon } from "../icons/x";
import { Button } from "./Button";
import { Dialog } from "./Dialog";

export interface ConfirmOptions {
  title: ReactNode;
  message?: ReactNode;
  /** Text of the confirming button. Default "Confirm" ("Delete" when danger). */
  confirmLabel?: string;
  /** Text of the cancelling button. Default "Cancel". */
  cancelLabel?: string;
  /** Destructive action: red confirm button, trash icon, focus starts on Cancel. */
  danger?: boolean;
  /** Smaller modal layout for quick keyboard confirmations. */
  compact?: boolean;
  /** Non-repeat keys that confirm while the dialog is open (e.g. ["Backspace", "Enter"]). */
  confirmKeys?: readonly string[];
}

export type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<ConfirmFn | null>(null);

/** Returns `confirm(options) => Promise<boolean>`. Requires <ConfirmProvider> above. */
export function useConfirm(): ConfirmFn {
  const confirm = useContext(ConfirmContext);
  if (!confirm) throw new Error("useConfirm() needs <ConfirmProvider> higher in the tree");
  return confirm;
}

interface Pending {
  options: ConfirmOptions;
  resolve: (ok: boolean) => void;
}

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [current, setCurrent] = useState<Pending | null>(null);
  const [open, setOpen] = useState(false);
  const queue = useRef<Pending[]>([]);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);

  const busy = useRef(false);
  const active = useRef<Pending | null>(null);

  const showNext = useCallback(() => {
    const next = queue.current.shift();
    if (!next) {
      busy.current = false;
      active.current = null;
      return;
    }
    active.current = next;
    setCurrent(next);
    setOpen(true);
  }, []);

  const confirm = useCallback<ConfirmFn>(
    (options) =>
      new Promise<boolean>((resolve) => {
        queue.current.push({ options, resolve });
        if (!busy.current) {
          busy.current = true;
          showNext();
        }
      }),
    [showNext],
  );

  const settle = useCallback((ok: boolean) => {
    const pending = active.current;
    if (!pending) return;
    active.current = null;
    pending.resolve(ok);
    setOpen(false);
    // Let the exit animation play before the next queued dialog (if any).
    window.setTimeout(showNext, queue.current.length ? 220 : 0);
  }, [showNext]);

  const confirmKeys = current?.options.confirmKeys;
  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      const focused =
        document.activeElement === cancelRef.current
          ? "cancel"
          : document.activeElement === confirmRef.current
            ? "confirm"
            : null;
      if (e.repeat) {
        if (
          confirmDialogKeyAction(
            {
              key: e.key,
              defaultPrevented: e.defaultPrevented,
              isComposing: e.isComposing,
              altKey: e.altKey,
              ctrlKey: e.ctrlKey,
              metaKey: e.metaKey,
              shiftKey: e.shiftKey,
            },
            confirmKeys,
            focused,
          )
        ) {
          e.preventDefault();
          e.stopPropagation();
        }
        return;
      }
      const action = confirmDialogKeyAction(e, confirmKeys, focused);
      if (!action) return;
      e.preventDefault();
      e.stopPropagation();
      if (action === "focus-cancel") cancelRef.current?.focus({ preventScroll: true });
      else if (action === "focus-confirm") confirmRef.current?.focus({ preventScroll: true });
      else settle(action === "confirm");
    }
    // Capture before focused buttons so arrow keys move focus and Enter/Backspace settle without double-triggering.
    window.addEventListener("keydown", onKeyDown, { capture: true });
    return () => window.removeEventListener("keydown", onKeyDown, { capture: true });
  }, [open, confirmKeys, settle]);

  const o = current?.options;
  const buttonSize = o?.compact ? "sm" : "md";
  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Dialog
        open={open && !!o}
        onClose={() => settle(false)}
        role="alertdialog"
        title={o?.title}
        description={o?.message}
        closeLabel={false}
        compact={o?.compact}
        initialFocus={o?.danger && !o?.confirmKeys?.includes("Enter") ? cancelRef : confirmRef}
        className={o?.compact ? undefined : "max-w-sm"}
      >
        <div className="flex justify-end gap-2">
          <Button ref={cancelRef} size={buttonSize} icon={XIcon} variant="ghost" onClick={() => settle(false)}>
            {o?.cancelLabel ?? "Cancel"}
          </Button>
          <Button
            ref={confirmRef}
            size={buttonSize}
            icon={o?.danger ? TrashIcon : CheckIcon}
            variant={o?.danger ? "danger" : "solid"}
            onClick={() => settle(true)}
          >
            {o?.confirmLabel ?? (o?.danger ? "Delete" : "Confirm")}
          </Button>
        </div>
      </Dialog>
    </ConfirmContext.Provider>
  );
}
