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
