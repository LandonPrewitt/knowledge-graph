import { useRef, useState } from "react";
import { Combobox } from "./components/ui/Combobox";
import type { TaxonomyTree } from "./engine/graphModel";
import { parentTagLookup } from "./engine/tagLookup";

export function ParentTagsInput({ tree, entityId, value, onChange, ...props }: {
  tree: TaxonomyTree;
  entityId?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  className: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [cursor, setCursor] = useState(value.length);
  const lookup = parentTagLookup(tree, entityId, value, cursor);
  const trackCursor = () => setCursor(input.current?.selectionStart ?? value.length);
  return (
    <Combobox
      {...props}
      ref={input}
      aria-label="Parent tags"
      value={value}
      openOnFocus
      filter={false}
      options={lookup.options}
      onClick={trackCursor}
      onKeyUp={trackCursor}
      onChange={(text) => {
        trackCursor();
        onChange(text);
      }}
      onSelect={({ value: tag }) => {
        const next = lookup.replace(tag);
        setCursor(next.length);
        onChange(next);
      }}
    />
  );
}
