import type { TaxonomyTree } from "./graphModel";
import { toSlug } from "../schema";

export function parseParentTags(text: string) {
  return text.split(/[,\s]+/).map(tag => tag.replace(/^#/, "")).filter(Boolean);
}

export function parentTagLookup(tree: TaxonomyTree, entityId: string | undefined, text: string, cursor: number) {
  const before = text.slice(0, cursor).replace(/[^,\s]*$/, "");
  const after = text.slice(cursor).replace(/^[^,\s]*/, "");
  const query = toSlug(text.slice(before.length, cursor));
  const entered = new Set(parseParentTags(text).map(toSlug));
  const options = tree.suggestionIds.filter(tag =>
    tag.includes(query) && !entered.has(tag) &&
    (!entityId || (tag !== entityId && !tree.ancestors(tag).includes(entityId)))
  );
  return { options, replace: (tag: string) => before + tag + after };
}
