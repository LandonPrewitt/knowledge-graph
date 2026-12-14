import { Panels } from "./Panels";
import Split from "./Split";
import { hashtag } from "./tags";
import {
  Branches,
  EditTags,
  useCategories,
  matchesTag,
  paths,
} from "./Categories";
import { explanations } from "./course";
import { useJourney } from "./Journey";
import { Fragment, useEffect, useRef, useState } from "react";
import { catalog, nodes, index, edges } from "./concepts";
import "./graph.css";
type Point = { x: number; y: number };
const palette = [
  "#54c8ed",
  "#de9cff",
  "#ffc26d",
  "#91a6ff",
  "#65eac1",
  "#fc91a5",
  "#b2dc77",
  "#f59e77",
];
const symbols = { one: "→", both: "↔", none: "—" };
const layout = [
  [0, 0],
  [1, 0],
  [0, 1],
  [2, 1],
  [1, 1],
  [0.43, 2],
  [1.57, 2],
  [2, 0],
];
const anchors = [
  "Dataset",
  "Machine learning",
  "Tokens",
  "Transformer",
  "LLM",
  "Fine-tuning",
  "KV cache",
  "Evaluation",
];
const lessons: Record<string, number> = {
  "KV cache": 0,
  Quantization: 1,
  "Fine-tuning": 2,
  Distillation: 3,
  GRPO: 4,
  "Mixture of experts": 5,
  Pretraining: 6,
  LLM: -1,
};
const centers = layout.map(([x, y]) => ({
  x: (x - 1) * 1220,
  y: (y - 1) * 820,
}));
const points = new Map<string, Point>();
catalog.forEach(([, items], g) => {
  const center = centers[g];
  points.set(anchors[g], center);
  const others = items.filter(([n]) => n !== anchors[g]);
  others.forEach(([n], i) => {
    const angle = (i / others.length) * Math.PI * 2 - Math.PI / 2;
    points.set(n, {
      x: center.x + 452 * Math.cos(angle),
      y: center.y + 271 * Math.sin(angle),
    });
  });
});
const related = (name: string) =>
  edges.filter((e) => e.from === name || e.to === name);
function neighborhood(name: string) {
  const coords = new Map([[name, { x: 0, y: 0 }]]);
  for (const sign of [-1, 1]) {
    const names = related(name)
      .filter((e) => (sign === 1 ? e.from === name : e.to === name))
      .map((e) => (sign === 1 ? e.to : e.from));
    names.forEach((n, i) =>
      coords.set(n, { x: sign * 580, y: (i - (names.length - 1) / 2) * 119 }),
    );
  }
  return coords;
}
function fit(coords: Point[], w: number, h: number, extra = 0) {
  if (!coords.length) coords = [...points.values()];
  const xx = coords.map((p) => p.x),
    yy = coords.map((p) => p.y);
  const x1 = Math.min(...xx),
    x2 = Math.max(...xx),
    y1 = Math.min(...yy),
    y2 = Math.max(...yy);
  const k = Math.min(
    1.6,
    (w - 32) / (x2 - x1 + 324 + extra),
    (h - 36) / (y2 - y1 + 206 + extra),
  );
  return { k, x: (w - k * (x1 + x2)) / 2, y: (h - k * (y1 + y2 - 40)) / 2 };
}
function lines(name: string) {
  if (name.length <= 20) return [name];
  const at = name.lastIndexOf(" ", 18);
  return at < 0 ? [name] : [name.slice(0, at), name.slice(at + 1)];
}
export default function Graph({ go }: { go: (n: number) => void }) {
  const [surface, bindSurface] = useState<HTMLDivElement | null>(null);
  const [size, resize] = useState({ w: 1200, h: 830 });
  const [cam, move] = useState({ x: 0, y: 0, k: 1 });
  const [chosen, choose] = useState("LLM"),
    [focus, isolate] = useState(false),
    [group, setGroup] = useState(-1),
    [query, search] = useState("");
  const [tag, setTag] = useState("");
  const library = useCategories();
  const { tree } = library,
    { tags } = tree;
  const tagged = nodes.filter((n) => matchesTag(tree, n.name, tag));
  const [armed, arm] = useState("");
  const previousView = useRef<{ cam: typeof cam; name: string } | null>(null);
  const [hover, peek] = useState("");
  const history = useRef<ReturnType<typeof snapshot>[]>([]);
  const restoreScroll = useRef<number | null>(null);
  function snapshot() {
    return {
      chosen,
      tag,
      cam,
      focus,
      armed,
      group,
      previous: previousView.current,
      scroll: inspector.current?.scrollTop ?? 0,
    };
  }
  function remember() {
    if (chosen || tag) history.current.push(snapshot());
  }
  const last = history.current.at(-1);
  function back() {
    const prior = history.current.pop();
    if (!prior) return;
    restoreScroll.current = prior.scroll;
    setTag(prior.tag);
    choose(prior.chosen);
    move(prior.cam);
    isolate(prior.focus);
    arm(prior.armed);
    setGroup(prior.group);
    peek("");
    search("");
    previousView.current = prior.previous;
  }
  const drag = useRef<{
    x: number;
    y: number;
    offset: Point;
    moved: boolean;
  } | null>(null);
  const inspector = useRef<HTMLDivElement>(null);
  const sectionKey = "kg:ml-llm:sections";
  const [expanded, setExpanded] = useState<Record<string, boolean>>(() => {
    try {
      const { tags, definition, ...preferences } = JSON.parse(
        localStorage.getItem(sectionKey) || "{}",
      );
      return preferences;
    } catch {
      return {};
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(sectionKey, JSON.stringify(expanded));
    } catch {}
  }, [expanded]);
  const [comparing, setComparing] = useState(false);
  const [variant, setVariant] = useState(1);
  const [demoSections, setDemoSections] = useState<Record<string, boolean>>({});
  function section(
    id: string,
    title: string,
    content: React.ReactNode,
    count?: number,
  ) {
    const states = comparing ? demoSections : expanded,
      update = comparing ? setDemoSections : setExpanded;
    return (
      <details
        data-kind={id}
        className="fold"
        key={id}
        open={!!states[id]}
        onToggle={(e) => {
          const el = e.currentTarget;
          if (!el.isConnected || el.open === !!states[id]) return;
          const value = el.open;
          update((old) => ({ ...old, [id]: value }));
        }}
      >
        <summary>
          {title}
          {count !== undefined && <small>{count}</small>}
        </summary>
        <div>{content}</div>
      </details>
    );
  }
  function explain(key: string) {
    const panel = inspector.current;
    const row = document.getElementById(key) as HTMLDetailsElement | null;
    if (!panel || !row) return;
    const parent = row.closest<HTMLDetailsElement>(".fold");
    if (parent) parent.open = true;
    row.open = true;
    panel.scrollTop +=
      row.getBoundingClientRect().top - panel.getBoundingClientRect().top - 14;
  }
  const concept = explanations.get(chosen)!;
  const selected = index.get(chosen)!,
    links = related(chosen),
    coords = focus ? neighborhood(chosen) : points;
  const filterKey = "kg:ml-llm:selected-links";
  const [onlySelected, restrict] = useState(() => {
    try {
      return localStorage.getItem(filterKey) === "true";
    } catch {
      return false;
    }
  });
  const visible = focus ? links : onlySelected ? (tag ? [] : links) : edges;
  const active = tag
    ? ""
    : (!armed && !focus && !onlySelected && hover) || chosen;
  const accent = palette[index.get(active || chosen)?.g ?? 4];
  const neighbors = new Set(related(active).flatMap((e) => [e.from, e.to]));
  const subset = (g: number) =>
    nodes.filter((n) => g < 0 || n.g === g).map((n) => points.get(n.name)!);
  const frame = (ps: Point[], pad = 0) => move(fit(ps, size.w, size.h, pad));
  function overview(g = -1) {
    arm("");
    previousView.current = null;
    setTag("");
    peek("");
    if (g >= 0) choose(anchors[g]);
    isolate(false);
    setGroup(g);
    search("");
    frame(subset(g), g < 0 ? 110 : 48);
  }
  function deselect() {
    if (focus) {
      if (previousView.current) move(previousView.current.cam);
      else frame(subset(-1), 110);
    }
    previousView.current = null;
    arm("");
    choose("");
    peek("");
    isolate(false);
    setTag("");
    setGroup(-1);
    search("");
  }
  function pick(n: string) {
    if (focus || armed === n) {
      open(n);
      return;
    }
    if (tag || n !== chosen) remember();
    setTag("");
    search("");
    peek("");
    choose(n);
    arm(n);
  }
  function leaveFocus() {
    const view = previousView.current;
    if (view?.name === chosen) {
      isolate(false);
      move(view.cam);
      arm(chosen);
      peek("");
      previousView.current = null;
    } else open(chosen, false);
  }
  function open(n: string, local = true, record = true) {
    if (local && !focus) previousView.current = { cam, name: chosen };
    arm(local ? "" : n);
    setTag("");
    if (record && (tag || chosen !== n)) remember();
    peek("");
    choose(n);
    isolate(local);
    setGroup(-1);
    search("");
    if (local) frame([...neighborhood(n).values()]);
    else {
      const p = points.get(n)!;
      move({ x: size.w / 2 - p.x * 1.1, y: size.h / 2 - p.y * 1.1, k: 1.1 });
    }
  }
  function zoom(f: number, px = size.w / 2, py = size.h / 2) {
    move((c) => {
      const k = Math.max(0.075, Math.min(3.5, c.k * f));
      return {
        k,
        x: px - ((px - c.x) * k) / c.k,
        y: py - ((py - c.y) * k) / c.k,
      };
    });
  }
  const view = useRef({ focus, chosen, group, tag, tree });
  view.current = { focus, chosen, group, tag, tree };
  useEffect(() => {
    const el = surface;
    if (!el) return;
    let prior: { w: number; h: number } | undefined;
    const observer = new ResizeObserver(() => {
      const w = el.clientWidth,
        h = el.clientHeight;
      if (w < 80 || h < 80) return;
      resize({ w, h });
      const { focus, chosen, group, tag, tree } = view.current;
      const ps = focus
        ? [...neighborhood(chosen).values()]
        : tag
          ? nodes
              .filter((n) => matchesTag(tree, n.name, tag))
              .map((n) => points.get(n.name)!)
          : subset(group);
      const pad = focus ? 0 : tag ? 120 : group < 0 ? 110 : 48;
      const next = fit(ps, w, h, pad),
        old = prior;
      if (!old) move(next);
      else {
        const before = fit(ps, old.w, old.h, pad);
        const factor = next.k / before.k;
        const adjust = (c: typeof cam) => ({
          x: w / 2 + (c.x - old.w / 2) * factor,
          y: h / 2 + (c.y - old.h / 2) * factor,
          k: c.k * factor,
        });
        move(adjust);
        if (previousView.current)
          previousView.current.cam = adjust(previousView.current.cam);
        for (const prior of history.current) {
          prior.cam = adjust(prior.cam);
          if (prior.previous)
            prior.previous = {
              ...prior.previous,
              cam: adjust(prior.previous.cam),
            };
        }
      }
      prior = { w, h };
    });
    observer.observe(el);
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoom(
        Math.exp(-e.deltaY * (e.deltaMode ? 0.04 : 0.0016)),
        e.clientX - r.left,
        e.clientY - r.top,
      );
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => {
      observer.disconnect();
      el.removeEventListener("wheel", wheel);
    };
  }, [surface]);
  const matches = nodes
    .filter((n) =>
      (
        n.name +
        " " +
        n.group +
        " " +
        n.definition +
        " " +
        tags[n.name].map(hashtag).join(" ")
      )
        .toLowerCase()
        .includes(query.toLowerCase()),
    )
    .sort(
      (a, b) =>
        +b.name.toLowerCase().includes(query.toLowerCase()) -
        +a.name.toLowerCase().includes(query.toLowerCase()),
    );
  const journey = useJourney(tag ? "" : chosen, (n) => {
    open(n, true, false);
    if (inspector.current) inspector.current.scrollTop = 0;
  });
  function filterBy(t: string) {
    remember();
    overview();
    setTag(t);
    frame(
      nodes
        .filter((n) => matchesTag(tree, n.name, t))
        .map((n) => points.get(n.name)!),
      120,
    );
  }
  function panelTop(label: string) {
    const destination = last && (last.tag ? hashtag(last.tag) : last.chosen);
    return (
      <div className="row termGroup">
        {destination && (
          <button
            className="tagBack"
            title={"Back to " + destination}
            aria-label={"Back to " + destination}
            onClick={() => {
              if (last?.tag) setComparing(false);
              back();
            }}
          >
            <span aria-hidden="true">←</span>
            <span>{destination}</span>
          </button>
        )}
        <small>
          {tag ? (
            label
          ) : (
            <button
              className="groupBrowse"
              title={"Browse " + paths.get(chosen)?.join(" → ")}
              onClick={() => {
                setComparing(false);
                filterBy("@" + label);
              }}
            >
              {label} ▾
            </button>
          )}
        </small>
      </div>
    );
  }
  function changeSample(n: string) {
    if (chosen !== n) {
      remember();
      choose(n);
    }
  }
  function termPanel(style: number) {
    const pieces = [
      panelTop(selected.group),
      <h2>{chosen}</h2>,
      <div className="tagGrid" role="group" aria-label="Tags">
        {tags[chosen].map((t) => (
          <button
            key={t}
            aria-pressed={tag === t}
            onClick={() => {
              setComparing(false);
              filterBy(t);
            }}
          >
            {hashtag(t)}
          </button>
        ))}
        <EditTags key={chosen} name={chosen} library={library} />
      </div>,
      <p className="termDefinition">{selected.definition}</p>,
      section("question", concept.question, <p>{concept.answer}</p>),
      section(
        "source",
        "Official resource",
        <a
          className="resource"
          rel="noopener noreferrer"
          target="_blank"
          href={selected.url}
        >
          Explore {chosen} ↗<small>{selected.source}</small>
        </a>,
      ),
      chosen in lessons &&
        section(
          "lesson",
          "Interactive lesson",
          <button className="jump" onClick={() => go(lessons[chosen])}>
            Try the interactive lesson →
          </button>,
        ),
      journey.aside && section("check", "Chapter check", journey.aside),

      section(
        "connections",
        "Connections",
        <>
          <div className="directions">
            → One way　 ↔ Two ways　 — Association
          </div>
          {links.map(({ from, verb, to, detail, direction = "one" }, i) => {
            const other = from === chosen ? to : from;
            return (
              <details
                key={from + to}
                id={comparing ? undefined : "edge-" + i}
                className="relation"
              >
                <summary>
                  <b>{from}</b>{" "}
                  <span>
                    {symbols[direction]} {verb} {symbols[direction]}
                  </span>{" "}
                  <b>{to}</b>
                </summary>
                <p>{detail}</p>

                <button
                  className="jump"
                  onClick={() =>
                    comparing ? changeSample(other) : open(other)
                  }
                >
                  Explore {other} →
                </button>
              </details>
            );
          })}
        </>,
        links.length,
      ),
    ];
    const order = [
      [0, 1, 3, 2, 4, 8, 5, 6, 7],
      [0, 1, 3, 2, 8, 4, 5, 6, 7],
      [0, 1, 3, 2, 4, 5, 6, 8, 7],
      [0, 1, 3, 2, 5, 6, 4, 8, 7],
    ][style];
    return order.map((i) => <Fragment key={i}>{pieces[i]}</Fragment>);
  }
  const accentStyle = {
    "--group-color":
      palette[
        tag.startsWith("@") && tagged.length ? tagged[0].g : (selected?.g ?? 4)
      ],
  } as React.CSSProperties;
  if (comparing)
    return (
      <Panels
        accentStyle={accentStyle}
        chosen={chosen}
        select={changeSample}

        render={termPanel}
        close={() => setComparing(false)}
        preview={(i) => {
          setVariant(i);
          setComparing(false);
        }}
      />
    );
  const dot = cam.k * 42;
  return (
    <div className="atlas">
      <div className="atlasHead">
        <div>
          <h1>Machine learning map</h1>
          <span>
            {nodes.length} concepts · {edges.length} relationships
          </span>
        </div>
        <button
          className="mapBtn"
          onClick={() => {
            setTag("");
            if (!chosen) choose("LLM");
            setComparing(true);
          }}
        >
          Compare panels
        </button>
        {journey.start}
        <div className="find">
          <input
            aria-label="Search concepts"
            placeholder="Search concepts or #tags…"
            value={query}
            onChange={(e) => search(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && matches[0]) open(matches[0].name);
              if (e.key === "Escape") search("");
            }}
          />
          {query && (
            <div className="results">
              {matches.length
                ? matches.map((n) => (
                    <button key={n.name} onClick={() => open(n.name)}>
                      {n.name}
                      <small>
                        {query.startsWith("#")
                          ? tags[n.name]
                              .map(hashtag)
                              .filter((t) => t.startsWith(query.toLowerCase()))
                              .join(" ")
                          : n.group}
                      </small>
                    </button>
                  ))
                : "No match. Try “weights” or “text”."}
            </div>
          )}
        </div>
        <button
          className="mapBtn linkSwitch"
          role="switch"
          aria-checked={onlySelected}
          title="Show only links touching the selected term on the full map"
          onClick={() => {
            restrict(!onlySelected);
            peek("");
            try {
              localStorage.setItem(filterKey, String(!onlySelected));
            } catch {}
          }}
        >
          <i aria-hidden="true" />
          Selected links only
        </button>
        <button className="mapBtn" onClick={() => overview()}>
          Fit all
        </button>
        <button
          className="mapBtn"
          disabled={!chosen && !tag}
          onClick={() =>
            tag ? deselect() : focus ? leaveFocus() : open(chosen)
          }
        >
          {tag
            ? tag.startsWith("@")
              ? "Clear group"
              : "Clear tag"
            : focus
              ? "Locate in map"
              : "Focus connections"}
        </button>
      </div>
      {journey.nav}
      <Split guide={journey.on}>
        <div
          ref={bindSurface}
          className="space"
          style={{
            backgroundSize:
              Math.max(13, dot) + "px " + Math.max(13, dot) + "px",
            backgroundPosition: cam.x + "px " + cam.y + "px",
          }}
        >
          <svg
            width="100%"
            height="100%"
            role="group"
            aria-label="Interactive knowledge graph"
            onPointerDown={(e) => {
              if (e.button !== 0) return;
              drag.current = {
                x: e.clientX,
                y: e.clientY,
                offset: cam,
                moved: false,
              };
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              const d = drag.current;
              if (!d) return;
              const x = e.clientX - d.x,
                y = e.clientY - d.y;
              if (Math.hypot(x, y) > 4) d.moved = true;
              if (d.moved)
                move((c) => ({ ...c, x: d.offset.x + x, y: d.offset.y + y }));
            }}
            onPointerCancel={() => (drag.current = null)}
            onPointerUp={(e) => {
              if (!drag.current?.moved) {
                const node = document
                  .elementFromPoint(e.clientX, e.clientY)
                  ?.closest("[data-concept],[data-cluster],[data-link]");
                if (node?.hasAttribute("data-link"))
                  explain(node.getAttribute("data-link")!);
                else if (node?.hasAttribute("data-concept"))
                  pick(node.getAttribute("data-concept")!);
                else if (node)
                  filterBy(
                    "@" + catalog[Number(node.getAttribute("data-cluster"))][0],
                  );
                else deselect();
              }
              drag.current = null;
            }}
          >
            <defs>
              {["dim", "lit"].map((v, i) => (
                <marker
                  key={v}
                  id={v}
                  markerWidth={Math.min(26, (i ? 10 : 5.5) / cam.k)}
                  markerHeight={Math.min(26, (i ? 10 : 5.5) / cam.k)}
                  viewBox="0 0 16 16"
                  refX="15"
                  refY="8"
                  orient="auto-start-reverse"
                  markerUnits="userSpaceOnUse"
                >
                  <path
                    d="M0 0L16 8L0 16L3 8Z"
                    fill={i ? accent : "var(--muted)"}
                  />
                </marker>
              ))}
            </defs>
            <g transform={`translate(${cam.x} ${cam.y}) scale(${cam.k})`}>
              {!focus &&
                centers.map(({ x, y }, g) => (
                  <g key={g} transform={`translate(${x} ${y})`}>
                    <rect
                      x="-587"
                      y="-390"
                      width="1174"
                      height="752"
                      rx="100"
                      fill={palette[g]}
                      fillOpacity=".04"
                      stroke={palette[g]}
                      strokeOpacity=".24"
                      strokeWidth="2"
                    />
                    <text
                      textAnchor="middle"
                      data-cluster={g}
                      y="-330"
                      fill="var(--ink)"
                      fontSize={Math.min(52, Math.max(31, 18 / cam.k))}
                      fontWeight="600"
                    >
                      {catalog[g][0]}
                    </text>
                  </g>
                ))}
              {[...visible]
                .sort(
                  (a, b) =>
                    Number(a.from === active || a.to === active) -
                    Number(b.from === active || b.to === active),
                )
                .map(({ from, to, verb, direction = "one" }, i) => {
                  const lit = from === active || to === active;
                  const marker = lit ? "url(#lit)" : "url(#dim)";
                  const caption = verb + " " + symbols[direction];
                  const a = coords.get(from)!,
                    b = coords.get(to)!,
                    dx = b.x - a.x,
                    dy = b.y - a.y;
                  const t = 1 / Math.max(Math.abs(dx) / 111, Math.abs(dy) / 34);
                  const x = focus ? a.x + 111 : a.x + dx * t,
                    y = focus ? a.y : a.y + dy * t,
                    u = focus ? b.x - 111 : b.x - dx * t,
                    v = focus ? b.y : b.y - dy * t;
                  const mx = (x + u) / 2,
                    my = (y + v) / 2;
                  const label = focus;
                  const linkId =
                    "edge-" +
                    links.findIndex((e) => e.from === from && e.to === to);
                  return (
                    <g key={i} pointerEvents="none">
                      <path
                        d={
                          focus
                            ? `M${x} ${y} C${mx} ${y} ${mx} ${v} ${u} ${v}`
                            : `M${x} ${y}L${u} ${v}`
                        }
                        fill="none"
                        stroke={lit ? accent : "var(--muted)"}
                        strokeWidth={lit ? 1.45 : 0.8}
                        vectorEffect="non-scaling-stroke"
                        strokeDasharray={
                          direction === "none" ? "6 5" : undefined
                        }
                        opacity={
                          tag
                            ? 0.07
                            : lit
                              ? 0.88
                              : index.get(from)!.g === index.get(to)!.g
                                ? 0.29
                                : 0.13
                        }
                        markerStart={direction === "both" ? marker : undefined}
                        markerEnd={direction === "none" ? undefined : marker}
                      />
                      {label && (
                        <g
                          transform={`translate(${mx} ${my})`}
                          data-link={linkId}
                          style={{ "--edge": accent } as React.CSSProperties}
                          pointerEvents="all"
                          role="button"
                          tabIndex={0}
                          aria-label={"Explain " + from + " " + verb + " " + to}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              explain(linkId);
                            }
                          }}
                        >
                          <rect
                            x={-caption.length * 4.1 - 9}
                            y="-14"
                            stroke={accent}
                            strokeWidth="1.5"
                            width={caption.length * 8.2 + 18}
                            height="28"
                            rx="8"
                            fill="var(--plane)"
                          />
                          <text
                            textAnchor="middle"
                            y="5"
                            fontSize="15"
                            fill="var(--ink)"
                            fontWeight="600"
                          >
                            {caption}
                          </text>
                        </g>
                      )}
                    </g>
                  );
                })}
              {nodes.map(({ name, g, group: cat }) => {
                const p = coords.get(name);
                if (!p) return null;
                if(surface && (cam.x+(p.x+111)*cam.k<0||cam.x+(p.x-111)*cam.k>size.w||cam.y+(p.y+34)*cam.k<0||cam.y+(p.y-34)*cam.k>size.h))return null;
                const current = tag
                    ? matchesTag(tree, name, tag)
                    : name === active,
                  words = lines(name);
                return (
                  <g
                    key={name}
                    transform={`translate(${p.x} ${p.y})`}
                    onPointerEnter={() => peek(name)}
                    onPointerLeave={() => peek("")}
                    role="button"
                    tabIndex={0}
                    aria-label={name}
                    opacity={
                      tag
                        ? current
                          ? 1
                          : 0.2
                        : !active || current || neighbors.has(name)
                          ? 1
                          : 0.31
                    }
                    data-concept={name}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        pick(name);
                      }
                    }}
                  >
                    <title>
                      {name} · {cat} · {tags[name].map(hashtag).join(" ")}
                    </title>
                    <rect
                      x="-109"
                      y="-32"
                      width="218"
                      height="64"
                      rx="15"
                      fill="var(--plane)"
                    />
                    <rect
                      className="chip"

                      x="-109"
                      y="-32"
                      width="218"
                      height="64"
                      rx="15"
                      fill={palette[g]}
                      fillOpacity={current ? 0.95 : 0.13}
                      stroke={palette[g]}
                      strokeWidth={current ? 5 : neighbors.has(name) ? 3 : 1.6}
                    />
                    {words.map((w, j) => (
                      <text
                        key={j}
                        textAnchor="middle"
                        y={6 + (j - (words.length - 1) / 2) * 20}
                        fontWeight={current ? 700 : 550}
                        fontSize={w.length > 18 ? 17 : 19}
                        fill={current ? "#11191d" : "var(--ink)"}
                      >
                        {w}
                      </text>
                    ))}
                  </g>
                );
              })}
            </g>
          </svg>
          <div className="tools">
            <button onClick={() => zoom(0.78)} aria-label="Zoom out">
              −
            </button>
            <button
              onClick={() =>
                tag
                  ? frame(
                      tagged.map((n) => points.get(n.name)!),
                      120,
                    )
                  : focus
                    ? open(chosen)
                    : overview(group)
              }
              aria-label="Fit view"
            >
              {Math.round(cam.k * 100)}%
            </button>
            <button onClick={() => zoom(1.28)} aria-label="Zoom in">
              +
            </button>
          </div>
          <div className="hint">
            {hover
              ? hover + " · " + index.get(hover)?.group
              : "Click to select · Click again to focus · Scroll to zoom"}
          </div>
        </div>
        <div
          style={accentStyle}
          className={"inspector variant" + variant}
          ref={(el) => {
            inspector.current = el;
            if (el && restoreScroll.current !== null) {
              el.scrollTop = restoreScroll.current;
              restoreScroll.current = null;
            }
          }}
          key={tag || chosen}
        >
          {!chosen && !tag ? (
            <>
              <small>Map overview</small>
              <h2>Explore a term</h2>
              <p>
                Choose a term to see its definition and links. Select it again
                to focus on its neighbors.
              </p>
              <div className="byTag">
                {catalog.map(([label]) => (
                  <button
                    className="tagItem"
                    key={label}
                    onClick={() => filterBy("@" + label)}
                  >
                    {label} →
                  </button>
                ))}
              </div>
            </>
          ) : tag ? (
            <>
              {panelTop("Matching concepts · " + tagged.length)}
              <h2 className="branchName">{hashtag(tag)}</h2>
              <Branches tag={tag} tree={tree} visit={filterBy} pick={pick} />
              {!tagged.length && <p>No terms currently carry this tag.</p>}
              <div className="byTag">
                {tagged.map((n) => (
                  <button
                    key={n.name}
                    className="tagItem"
                    onClick={() => pick(n.name)}
                  >
                    {n.name} →<small>{n.group}</small>
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>{termPanel(variant)}</>
          )}
        </div>
      </Split>
      <div className="legend">
        {catalog.map(([name, items], i) => (
          <button
            key={name}
            aria-pressed={group === i || tag === "@" + name}
            onClick={() => filterBy("@" + name)}
          >
            <i style={{ background: palette[i] }} />
            {name} <small>{items.length}</small>
          </button>
        ))}
      </div>
    </div>
  );
}

