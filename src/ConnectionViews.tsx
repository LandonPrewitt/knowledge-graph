import { motion } from "motion/react";
import { useId, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from "react";

import { ArrowRightIcon } from "./components/icons/arrow-right";
import { BookOpenIcon } from "./components/icons/book-open";
import { ListIcon } from "./components/icons/list";
import { SquarePenIcon } from "./components/icons/square-pen";
import type { AnimatedIcon } from "./components/icons/types";
import { WaypointsIcon } from "./components/icons/waypoints";
import { Collapse } from "./components/ui/Collapse";
import { IconButton } from "./components/ui/IconButton";
import { connectionSentences } from "./engine/connectionSentences";
import type { GraphModel } from "./engine/graphModel";
import { cn } from "./lib/cn";
import { AttachmentsGallery, LinksList } from "./MediaControls";
import { contrast } from "./NodeFace";
import type { Attachment, ConnectionView, Direction, Relationship } from "./schema";

const views: { id: ConnectionView; label: string; icon: AnimatedIcon }[] = [
  { id: "list", label: "List", icon: ListIcon },
  { id: "paragraph", label: "Paragraph", icon: BookOpenIcon },
  { id: "diagram", label: "Diagram", icon: WaypointsIcon },
];

/** The element that holds a connection's explanation, so the map can scroll to it in any view. */
export const connectionAnchor = (index: number) => "edge-" + index;

const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-[-1px] focus-visible:outline-accent";
const colorVar = (color?: string) => ({ "--group-color": color }) as CSSProperties;

/** Chooses how every node's connections are shown. */
export function ConnectionViewSwitch({
  view,
  onChange,
}: {
  view: ConnectionView;
  onChange: (view: ConnectionView) => void;
}) {
  return (
    <div
      role="group"
      aria-label="Connection view"
      className="flex shrink-0 gap-0.5 rounded-card border border-line p-0.5 @max-[310px]:gap-0"
    >
      {views.map(({ id, label, icon }) => (
        <IconButton
          key={id}
          icon={icon}
          label={label}
          variant="ghost"
          size="sm"
          pressed={view === id}
          className="h-6 rounded-[5px] aria-pressed:bg-accent/18 @max-[310px]:w-6"
          onClick={() => onChange(id)}
        />
      ))}
    </div>
  );
}

type Row = {
  index: number;
  rel: Relationship;
  from: string;
  to: string;
  outgoing: boolean;
  other: { id: string; name: string; color?: string };
};

export type ConnectionViewsProps = {
  view: ConnectionView;
  ownerId: string;
  model: GraphModel;
  links: Relationship[];
  /** Indexes of the connections whose explanation is open. Shared by all views. */
  open: ReadonlySet<number>;
  onOpenChange: (index: number, open: boolean) => void;
  onExplore: (nodeId: string) => void;
  /** Leave out when the map is read-only. */
  onEdit?: (rel: Relationship) => void;
  onOpenAttachment: (attachments: Attachment[], index: number) => void;
};

/** A node's or group's connections as a list, as sentences or as a small diagram. */
export function ConnectionViews(props: ConnectionViewsProps) {
  const { view, ownerId, model, links, open, onOpenChange } = props;
  const box = useSmoothHeight(view);
  const uid = useId();
  const name = (id: string) => model.entityById.get(id)?.name ?? id;

  const rows = links.map((rel, index): Row => {
    const outgoing = rel.from === ownerId;
    const id = outgoing ? rel.to : rel.from;
    return {
      index,
      rel,
      from: name(rel.from),
      to: name(rel.to),
      outgoing,
      other: { id, name: name(id), color: model.entityById.get(id)?.color },
    };
  });
  const outgoing = rows.filter((row) => row.outgoing);
  const incoming = rows.filter((row) => !row.outgoing);

  /** What every button that opens a connection shares, whichever view it is in. */
  const toggle = ({ index }: Row) => ({
    type: "button" as const,
    "aria-expanded": open.has(index),
    "aria-controls": open.has(index) ? uid + index : undefined,
    onClick: () => onOpenChange(index, !open.has(index)),
  });
  const sentence = ({ from, rel, to }: Row) => `${from} ${rel.label} ${to}`;
  const details = (row: Row, className: string, textClass?: string, title?: ReactNode) => (
    <Collapse id={uid + row.index} open={open.has(row.index)} className={className}>
      {title}
      <Details {...props} row={row} textClass={textClass} />
    </Collapse>
  );

  function list() {
    const line = (row: Row) => (
      <div key={row.index} id={connectionAnchor(row.index)} className="border-t border-line first:border-t-0">
        <button
          {...toggle(row)}
          aria-label={sentence(row)}
          className={cn(
            "grid w-full cursor-pointer grid-cols-[22px_minmax(0,0.83fr)_minmax(0,1fr)] items-center gap-2.5 py-2 text-left",
            "font-sans text-[14.5px] leading-normal text-ink transition-colors hover:bg-transparent hover:text-accent aria-expanded:text-accent @[540px]:text-base",
            focusRing,
          )}
        >
          {row.outgoing ? (
            <>
              <DirectionBadge direction={row.rel.direction} />
              <ListLabel>{row.rel.label}</ListLabel>
              <b className="font-semibold wrap-anywhere">{row.other.name}</b>
            </>
          ) : (
            <>
              <b className="col-start-2 font-semibold wrap-anywhere">{row.other.name}</b>
              <span className="flex items-center gap-2.5">
                <ListLabel>{row.rel.label}</ListLabel>
                <DirectionBadge direction={row.rel.direction} />
              </span>
            </>
          )}
        </button>
        {details(row, "pb-3 pl-8", "font-sans text-sm leading-[1.6] @[540px]:text-base")}
      </div>
    );
    return (
      <>
        {outgoing.length > 0 && <div>{outgoing.map(line)}</div>}
        {incoming.length > 0 && <div className={cn(outgoing.length > 0 && "mt-3.5")}>{incoming.map(line)}</div>}
      </>
    );
  }

  function paragraph() {
    return connectionSentences(links, ownerId).map((block) => (
      <div key={block.kind} className="mb-3 last:mb-0">
        <p className="m-0 font-serif text-[17px] leading-[1.75] wrap-anywhere text-ink">
          {block.parts.map((part, i) => {
            if ("text" in part) return part.text;
            if ("owner" in part) return <b key={i} className="font-[550]">{name(ownerId)}</b>;
            const row = rows[part.link];
            return (
              // A button breaks lines as one box, so its punctuation has to be held next to it.
              <span key={i} className="inline-flex max-w-full items-baseline-last">
                <button
                  {...toggle(row)}
                  className={cn(
                    "min-w-0 cursor-pointer rounded-[2px] text-left leading-[1.4] font-semibold transition-colors",
                    "underline decoration-group decoration-2 underline-offset-4 hover:bg-group/22 aria-expanded:bg-group/22",
                    focusRing,
                  )}
                  style={colorVar(row.other.color)}
                >
                  {row.other.name}
                </button>
                {part.after}
              </span>
            );
          })}
        </p>
        {block.links.map((index) => {
          const row = rows[index];
          return (
            <div key={index} id={connectionAnchor(index)}>
              {details(
                row,
                "mt-3 border-l-[3px] border-line px-3.5 py-2.5",
                undefined,
                <Collapse open={open.size > 1} className="pb-1 font-sans text-[13px] leading-[1.4] text-muted">
                  <b className="font-semibold text-ink">{row.from}</b> {row.rel.label}{" "}
                  <b className="font-semibold text-ink">{row.to}</b>
                </Collapse>,
              )}
            </div>
          );
        })}
      </div>
    ));
  }

  function diagram() {
    const owner = model.entityById.get(ownerId);
    // Both halves read in the label's direction: “→ uses Attention” below, “Embeddings feed a →” above.
    const branch = (row: Row) => {
      const chip = (
        <span
          className={cn(
            "max-w-full rounded-card border-[1.5px] border-group px-[11px] py-[5px] font-sans text-[13.5px] leading-[1.3] font-semibold wrap-anywhere text-ink transition-colors",
            "bg-[color-mix(in_srgb,var(--group-color)_14%,var(--plane))] group-hover/branch:bg-[color-mix(in_srgb,var(--group-color)_30%,var(--plane))] group-aria-expanded/branch:bg-[color-mix(in_srgb,var(--group-color)_30%,var(--plane))]",
          )}
        >
          {row.other.name}
        </span>
      );
      const label = (
        <span
          className={cn(
            "min-w-0 py-1.5 font-serif text-sm leading-[1.3] wrap-anywhere text-muted transition-colors group-hover/branch:text-accent group-aria-expanded/branch:text-accent",
            row.outgoing ? "pl-1.5" : "flex-[1_1_96px]",
          )}
        >
          {row.rel.label}
        </span>
      );
      return (
        <div key={row.index} id={connectionAnchor(row.index)} className="relative py-1.5 pl-6">
          <Connector direction={row.rel.direction} outgoing={row.outgoing} />
          <button
            {...toggle(row)}
            aria-label={sentence(row)}
            className={cn(
              "group/branch flex w-full cursor-pointer flex-wrap items-start gap-x-2.5 rounded-card text-left hover:bg-transparent",
              focusRing,
            )}
            style={colorVar(row.other.color)}
          >
            {row.outgoing ? <>{label}{chip}</> : <>{chip}{label}</>}
          </button>
          {details(row, "pt-2 pb-3", "text-[15.5px] leading-[1.6]")}
        </div>
      );
    };
    const half = "ml-5 border-l-2 border-line py-0.5";
    return (
      <div className="pt-1.5">
        {incoming.length > 0 && <div className={half}>{incoming.map(branch)}</div>}
        <span
          className="inline-block max-w-full rounded-[9px] bg-group px-4 py-2 align-top font-sans text-[15px] font-bold wrap-anywhere"
          style={{ ...colorVar(owner?.color), color: contrast(owner?.color ?? "#ffffff") }}
        >
          {name(ownerId)}
        </span>
        {outgoing.length > 0 && <div className={half}>{outgoing.map(branch)}</div>}
      </div>
    );
  }

  return (
    <div ref={box}>
      <motion.div key={view} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.24 }}>
        {view === "list" ? list() : view === "paragraph" ? paragraph() : diagram()}
      </motion.div>
    </div>
  );
}

const ListLabel = ({ children }: { children: ReactNode }) => (
  <span className="min-w-0 flex-1 text-[13.5px] leading-[1.35] wrap-anywhere text-muted @[540px]:text-[15px]">
    {children}
  </span>
);

/** The explanation of one connection and everything attached to it. */
function Details({
  row: { rel, other },
  textClass,
  model,
  onExplore,
  onEdit,
  onOpenAttachment,
}: ConnectionViewsProps & { row: Row; textClass?: string }) {
  const explanation = rel.explanation.trim();
  return (
    <>
      <p className={cn("m-0 font-serif text-base leading-[1.65] wrap-anywhere", explanation ? "text-ink" : "text-muted", textClass)}>
        {explanation || "No explanation yet."}
      </p>
      {rel.attachments.length > 0 && (
        <AttachmentsGallery
          slug={model.subject.slug}
          attachments={rel.attachments}
          compact
          onOpen={(index) => onOpenAttachment(rel.attachments, index)}
        />
      )}
      {rel.sources.length > 0 && <LinksList links={rel.sources} compact />}
      <div className="mt-1.5 flex items-center gap-1">
        <IconButton
          icon={ArrowRightIcon}
          label={"Explore " + other.name}
          variant="ghost"
          size="sm"
          className="text-accent"
          onClick={() => onExplore(other.id)}
        />
        {onEdit && (
          <IconButton
            icon={SquarePenIcon}
            label="Edit relationship"
            variant="ghost"
            size="sm"
            className="text-accent"
            onClick={() => onEdit(rel)}
          />
        )}
      </div>
    </>
  );
}

/** One arrow, an arrow at both ends, or a plain dash. Static, because it isn't a button itself. */
function DirectionBadge({ direction }: { direction: Direction }) {
  return (
    <span aria-hidden="true" className="grid size-[22px] flex-none place-items-center rounded-full bg-accent/18 text-accent">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {direction === "one" && <path d="M5 12h14M12 5l7 7-7 7" />}
        {direction === "both" && <path d="M2 12h20M17 7l5 5-5 5M7 7l-5 5 5 5" />}
        {direction === "none" && <path d="M5 12h14" />}
      </svg>
    </span>
  );
}

/** The short line from the diagram's trunk to a node, with arrowheads where the connection points. */
function Connector({ direction, outgoing }: { direction: Direction; outgoing: boolean }) {
  const toNode = direction === "both" || (direction === "one" && outgoing);
  const toTrunk = direction === "both" || (direction === "one" && !outgoing);
  return (
    <svg aria-hidden="true" width="24" height="8" viewBox="0 0 24 8" className="absolute top-[18px] -left-px text-accent">
      <path
        d={`M${toTrunk ? 6 : 0} 4H${toNode ? 17 : 24}`}
        className="stroke-line"
        strokeWidth="2"
        strokeDasharray={direction === "none" ? "4 3" : undefined}
      />
      {toNode && <path d="M16 0l7 4-7 4Z" fill="currentColor" />}
      {toTrunk && <path d="M7 0L0 4l7 4Z" fill="currentColor" />}
    </svg>
  );
}

/** Glides a box from its old height to its new one when `key` changes what is inside. */
function useSmoothHeight(key: string) {
  const box = useRef<HTMLDivElement>(null);
  const height = useRef(0);
  const last = useRef(key);
  useLayoutEffect(() => {
    const el = box.current!;
    const watch = new ResizeObserver(() => {
      height.current = el.offsetHeight;
    });
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  useLayoutEffect(() => {
    if (last.current === key) return;
    last.current = key;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const el = box.current!;
    const animation = el.animate(
      [
        { height: height.current + "px", overflow: "clip" },
        { height: el.offsetHeight + "px", overflow: "clip" },
      ],
      { duration: 240, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
    );
    return () => animation.cancel();
  }, [key]);
  return box;
}
