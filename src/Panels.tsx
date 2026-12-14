import { useState, type ReactNode } from "react";
import type { GraphModel } from "./engine/graphModel";
import "./panels.css";

export const designs = [
  ["Reader", "Classic layout", "Georgia · 15px · Compact pills"],
  ["Folio", "Default · Numbered sections", "Georgia · 15px · Tight leading"],
  ["Herbarium", "Centered layout", "Georgia · 15px · Open spacing"],
  ["Study cards", "Grouped actions", "Georgia · 15px · Two-column tools"],
];

export function Panels({
  model,
  accentStyle,
  chosenId,
  select,
  render,
  preview,
  close,
}: {
  model: GraphModel;
  accentStyle: React.CSSProperties;
  chosenId: string;
  select: (conceptId: string) => void;
  render: (variant: number) => ReactNode;
  preview: (i: number) => void;
  close: () => void;
}) {
  const [width, resize] = useState(415);
  return (
    <div className="studio" style={accentStyle}>
      <div className="studioTop">
        <div>
          <h1>Compare side panels</h1>
          <p>
            B is the default. Compare layouts with the same term and panel
            width.
          </p>
        </div>
        <label>
          Concept
          <select value={chosenId} onChange={(e) => select(e.target.value)}>
            {model.groups.map((group) => (
              <optgroup key={group.id} label={group.name}>
                {group.concepts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        <label>
          Panel width · {width}px
          <input
            type="range"
            min="285"
            max="580"
            step="5"
            value={width}
            onChange={(e) => resize(+e.target.value)}
          />
        </label>
        <button className="mapBtn" onClick={close}>
          ← Back to map
        </button>
      </div>
      <div
        className="samples"
        style={{ "--panel": width + "px" } as React.CSSProperties}
      >
        {designs.map(([name, description, type], i) => (
          <div className="sample" key={i}>
            <div className="sampleHead">
              <div className="letter">{"ABCD"[i]}</div>
              <div>
                <strong>{name}</strong>
                <small>{description}</small>
              </div>
              <button className="sampleTry" onClick={() => preview(i)}>
                Try on map ↗
              </button>
            </div>
            <div className={"inspector variant" + i} key={chosenId}>
              {render(i)}
            </div>
            <div className="spec">{type}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
