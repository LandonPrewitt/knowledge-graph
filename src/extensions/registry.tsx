import type { ReactNode } from "react";
import {
  MlLlmLabView,
  mlLlmConceptLessons,
  mlLlmTabs,
} from "./ml-llm/Lab";

export type ExtensionTab = {
  id: string;
  label: string;
  prefix?: string;
};

export type SubjectExtension = {
  id: string;
  tabs: ExtensionTab[];
  conceptToTab: Record<string, string>;
  renderTab: (tabId: string, onSelectTab: (tabId: string) => void) => ReactNode;
};

const extensions: Record<string, SubjectExtension> = {
  "ml-llm": {
    id: "ml-llm",
    tabs: mlLlmTabs,
    conceptToTab: mlLlmConceptLessons,
    renderTab: (tabId, onSelectTab) => (
      <MlLlmLabView tabId={tabId} onSelectTab={onSelectTab} />
    ),
  },
};

export function getExtension(id?: string): SubjectExtension | undefined {
  return id ? extensions[id] : undefined;
}
