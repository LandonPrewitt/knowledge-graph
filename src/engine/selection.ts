export function toggleConcept(first: string, second: string, id: string): [string, string] {
  if (id === first) return [second, ""];
  if (id === second) return [first, ""];
  if (!first) return [id, ""];
  return [first, second || id];
}
