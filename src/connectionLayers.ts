import type { ReactNode } from "react";

type Connection = { line: ReactNode; label: ReactNode };

// SVG paints in document order, so even the last arrow must precede the first label.
export function connectionLayers(connections: (Connection | null)[]) {
  const lines: ReactNode[] = [];
  const labels: ReactNode[] = [];
  for (const connection of connections) {
    if (!connection) continue;
    lines.push(connection.line);
    if (connection.label) labels.push(connection.label);
  }
  return [lines, labels];
}
