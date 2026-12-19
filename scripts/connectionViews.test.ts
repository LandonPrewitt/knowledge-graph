import assert from "node:assert/strict";
import test from "node:test";
import { connectionSentences } from "../src/engine/connectionSentences";
import { PreferencesSchema, type Direction } from "../src/schema";

type Triple = [from: string, label: string, to: string, direction?: Direction];

/** The sentences as a reader sees them, with the current node in capitals. */
function read(owner: string, triples: Triple[]) {
  const links = triples.map(([from, label, to, direction = "one"]) => ({ from, label, to, direction }));
  return connectionSentences(links, owner).map((block) =>
    block.parts
      .map((part) => {
        if ("text" in part) return part.text;
        if ("owner" in part) return owner.toUpperCase();
        const { from, to } = links[part.link];
        return (from === owner ? to : from) + part.after;
      })
      .join(""),
  );
}

test("one, two and many outgoing connections read as one sentence", () => {
  const out: Triple[] = [["t", "uses", "Attention"], ["t", "feeds", "Loss"], ["t", "powers an", "LLM"], ["t", "has", "Layers"]];
  assert.deepEqual(read("t", out.slice(0, 1)), ["T uses Attention."]);
  assert.deepEqual(read("t", out.slice(0, 2)), ["T uses Attention and feeds Loss."]);
  assert.deepEqual(read("t", out.slice(0, 3)), ["T uses Attention, feeds Loss, and powers an LLM."]);
  assert.deepEqual(read("t", out), ["T uses Attention, feeds Loss, powers an LLM, and has Layers."]);
});

test("one, two and many incoming connections end at the current node", () => {
  const into: Triple[] = [["Position", "adds order to", "t"], ["Embeddings", "feed a", "t"], ["Residuals", "cross a", "t"]];
  assert.deepEqual(read("t", into.slice(0, 1)), ["Position adds order to T."]);
  assert.deepEqual(read("t", into.slice(0, 2)), ["Position adds order to and Embeddings feed a T."]);
  assert.deepEqual(read("t", into), ["Position adds order to, Embeddings feed a, and Residuals cross a T."]);
});

test("outgoing comes first and every connection keeps its own index", () => {
  const links = [
    { from: "a", label: "feeds", to: "t", direction: "one" as const },
    { from: "t", label: "uses", to: "b", direction: "one" as const },
    // The same two nodes again: a second connection, not a repeat.
    { from: "t", label: "trains", to: "b", direction: "one" as const },
  ];
  assert.deepEqual(
    connectionSentences(links, "t").map(({ kind, links }) => [kind, links]),
    [["outgoing", [1, 2]], ["incoming", [0]]],
  );
  assert.deepEqual(connectionSentences([], "t"), []);
});

test("two-way and undirected connections never read as one-way claims", () => {
  assert.deepEqual(
    read("w", [["w", "updates", "Model"], ["w", "training feedback", "Loss", "both"], ["Latency", " trade-off ", "w", "none"]]),
    ["W updates Model.", "W and Loss influence each other (training feedback). Latency and W are associated (trade-off)."],
  );
});

test("preferences saved before connection views still load, and the choice is kept", () => {
  const old = { version: 1, theme: "dark", expandedSections: { connections: true }, panelWidth: 400 };
  const loaded = PreferencesSchema.parse(old);
  assert.equal(loaded.connectionView, "list");
  assert.equal(loaded.theme, "dark");
  assert.deepEqual(loaded.expandedSections, { connections: true });
  assert.equal(PreferencesSchema.parse({ ...old, connectionView: "diagram" }).connectionView, "diagram");
  const unknown = PreferencesSchema.parse({ ...old, connectionView: "timeline" });
  assert.deepEqual([unknown.connectionView, unknown.theme], ["list", "dark"]);
});
