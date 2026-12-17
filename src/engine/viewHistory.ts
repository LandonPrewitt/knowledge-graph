export function viewHistory<T>() {
  const back: T[] = [];
  const forward: T[] = [];
  let current: T | undefined;
  let key: string | undefined;
  return {
    back, forward,
    visit(next: T, nextKey: string) {
      const changed = current !== undefined && key !== undefined && key !== nextKey;
      if (changed && current !== undefined) {
        back.push(current);
        forward.length = 0;
      }
      current = next;
      key = nextKey;
      return changed;
    },
    travel(direction: "back" | "forward", from: T) {
      const next = (direction === "back" ? back : forward).pop();
      if (next === undefined) return;
      (direction === "back" ? forward : back).push(from);
      // The restored render establishes the new key without recording another visit.
      key = undefined;
      return next;
    },
    reset() {
      back.length = forward.length = 0;
      current = undefined;
      key = undefined;
    },
    get current() { return current; },
  };
}
