import type { Relationship } from "../schema";

/** One piece of a sentence: plain words, the current node, or a connection shown as its other node. */
export type SentencePart =
  | { text: string }
  | { owner: true }
  /** `after` is punctuation that must stay on the same line as the name. */
  | { link: number; after: string };

/** Sentences that read as one block, with the connections they mention (indexes into the input). */
export type SentenceBlock = {
  kind: "outgoing" | "incoming" | "undirected";
  links: number[];
  parts: SentencePart[];
};

type Link = Pick<Relationship, "from" | "to" | "label" | "direction">;

/** What goes between the items of a list: "a and b", or "a, b, and c". */
function between(index: number, count: number) {
  const last = index === count - 1;
  return {
    before: index === 0 ? "" : last ? " and " : " ",
    comma: count > 2 && !last ? "," : "",
  };
}

/**
 * Writes a node's connections as sentences, using each label exactly as typed.
 *
 * A label reads from → to, so one-way connections make "Owner uses A, feeds B, and drives C."
 * and "A uses, B feeds, and C drives Owner." Two-way and undirected connections are often named by
 * a noun ("service trade-off") and would claim a direction in those lists, so each gets its own
 * sentence with the label in brackets.
 */
export function connectionSentences(links: Link[], ownerId: string): SentenceBlock[] {
  const oneWay = links.flatMap((link, i) => (link.direction === "one" ? [i] : []));
  const outgoing = oneWay.filter((i) => links[i].from === ownerId);
  const incoming = oneWay.filter((i) => links[i].from !== ownerId);
  const undirected = links.flatMap((link, i) => (link.direction === "one" ? [] : [i]));

  const blocks: SentenceBlock[] = [
    {
      kind: "outgoing",
      links: outgoing,
      parts: [
        { owner: true },
        { text: " " },
        ...outgoing.flatMap((link, i): SentencePart[] => {
          const { before, comma } = between(i, outgoing.length);
          return [
            { text: before + links[link].label.trim() + " " },
            { link, after: i === outgoing.length - 1 ? "." : comma },
          ];
        }),
      ],
    },
    {
      kind: "incoming",
      links: incoming,
      parts: [
        ...incoming.flatMap((link, i): SentencePart[] => {
          const { before, comma } = between(i, incoming.length);
          return [
            ...(before ? [{ text: before }] : []),
            { link, after: "" },
            { text: " " + links[link].label.trim() + comma },
          ];
        }),
        { text: " " },
        { owner: true },
        { text: "." },
      ],
    },
    {
      kind: "undirected",
      links: undirected,
      parts: undirected.flatMap((link, i): SentencePart[] => {
        const { from, direction, label } = links[link];
        const verb = direction === "both" ? "influence each other" : "are associated";
        const other: SentencePart = { link, after: "" };
        const [first, second]: SentencePart[] =
          from === ownerId ? [{ owner: true }, other] : [other, { owner: true }];
        return [
          ...(i ? [{ text: " " }] : []),
          first,
          { text: " and " },
          second,
          { text: ` ${verb} (${label.trim()}).` },
        ];
      }),
    },
  ];
  return blocks.filter((block) => block.links.length > 0);
}
