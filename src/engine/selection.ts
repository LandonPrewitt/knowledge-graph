export type ShortcutKeyEvent = {
  key: string;
  repeat?: boolean;
  defaultPrevented?: boolean;
  isComposing?: boolean;
  altKey?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
  shiftKey?: boolean;
};

export type BackspaceDeleteState = {
  canDelete: boolean;
  isDragging: boolean;
  hasModal: boolean;
  isEditableTarget: boolean;
};

export function shouldTriggerBackspaceDelete(
  e: ShortcutKeyEvent,
  state: BackspaceDeleteState,
): boolean {
  return (
    e.key === "Backspace" &&
    !e.repeat &&
    !e.defaultPrevented &&
    !e.isComposing &&
    !e.altKey &&
    !e.ctrlKey &&
    !e.metaKey &&
    !e.shiftKey &&
    state.canDelete &&
    !state.isDragging &&
    !state.hasModal &&
    !state.isEditableTarget
  );
}

export function confirmDialogKeyAction(
  e: ShortcutKeyEvent,
  confirmKeys?: readonly string[],
): "confirm" | "cancel" | null {
  if (e.defaultPrevented || e.isComposing || e.repeat) return null;
  if (e.key === "Escape") return "cancel";
  if (
    confirmKeys?.includes(e.key) &&
    !e.altKey &&
    !e.ctrlKey &&
    !e.metaKey &&
    !e.shiftKey
  ) {
    return "confirm";
  }
  return null;
}

export function toggleConcept(first: string, second: string, id: string): [string, string] {
  if (id === first) return [second, ""];
  if (id === second) return [first, ""];
  if (!first) return [id, ""];
  return [first, second || id];
}

export function doubleClickTarget(
  first: string, current: string, count: number, eligible: boolean, mapMoved: boolean,
) {
  if (!eligible || count !== 2) return "";
  return mapMoved || first === current ? first : "";
}

export function isUnconnectedPair(
  first: string,
  second: string,
  relationships: ReadonlyArray<{ from: string; to: string }>,
): boolean {
  if (!first || !second || first === second) return false;
  return !relationships.some(
    (e) => (e.from === first && e.to === second) || (e.from === second && e.to === first),
  );
}
