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
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";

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

  const showNext = useCallback(() => {
    const next = queue.current.shift();
    if (!next) {
      busy.current = false;
      return;
    }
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

  const settle = (ok: boolean) => {
    if (!current || !open) return;
    current.resolve(ok);
    setOpen(false);
    // Let the exit animation play before the next queued dialog (if any).
    window.setTimeout(showNext, queue.current.length ? 220 : 0);
  };

  const o = current?.options;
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
        initialFocus={o?.danger ? cancelRef : confirmRef}
        className="max-w-sm"
      >
        <div className="flex justify-end gap-2">
          <Button ref={cancelRef} icon={XIcon} variant="ghost" onClick={() => settle(false)}>
            {o?.cancelLabel ?? "Cancel"}
          </Button>
          <Button
            ref={confirmRef}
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
