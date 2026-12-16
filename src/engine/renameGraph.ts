import type { DatasetBundle } from "../schema";

export function renameGraph(bundle: DatasetBundle, draft: string): DatasetBundle {
  const title = draft.trim();
  if (!title) throw new Error("Graph title is required.");
  return { ...bundle, subject: { ...bundle.subject, title } };
}
