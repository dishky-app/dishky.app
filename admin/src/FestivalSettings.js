// Festival theme picker (Diwali / Halloween / Christmas) for the user panel.
// Saved inside the global `theme` document as `festival` (PATCH merges, so the
// colour tokens are untouched) and pushed live to open user-panel sessions.

import React from "react";
import { CustomDatePicker } from "./components/CustomDatePicker";
import "./FestivalSettings.css";

export const FESTIVAL_DEFAULTS = {
  festival: "none", intensity: "normal",
  corners: true, edges: true, buttons: true, cards: true, motion: true,
  autoStart: "", autoEnd: "",
};

const FESTIVALS = [
  { id: "none", name: "No festival", emoji: "🎨", tag: "Plain user panel", tags: [], blurb: "Plain user panel — no decorations." },
  { id: "diwali", name: "Diwali", emoji: "🪔", tag: "Festival of lights", tags: ["Diya row", "Anar fountain", "Chakra spinner", "Diya buttons", "Rangoli cards"],
    blurb: "A row of flickering diyas along the bottom, an anar fountain and a spinning chakra. A lit diya sits on wide buttons (one throws gold sparks every 15 seconds) and a few cards get a rangoli corner." },
  { id: "halloween", name: "Halloween", emoji: "🎃", tag: "Spooky season", tags: ["Pumpkins", "Flying bats", "Ghost", "Bat buttons", "Cobweb cards"],
    blurb: "Glowing pumpkins, flying bats, a moon and a floating ghost. A bat peeks out of one button every 15 seconds; a few cards get a cobweb." },
  { id: "christmas", name: "Christmas", emoji: "🎄", tag: "Winter holidays", tags: ["Tree", "Snowman", "Snowfall", "Santa buttons", "Santa-hat cards"],
    blurb: "A decorated tree, a snowman and gentle snowfall. Santa pops up from one button every 15 seconds; a few cards wear a Santa hat." },
];

const INTENSITY = [
  { id: "subtle", label: "Subtle", hint: "Fewest pieces" },
  { id: "normal", label: "Normal", hint: "Balanced" },
  { id: "festive", label: "Festive", hint: "Most pieces" },
];

const PARTS = [
  { key: "corners", label: "Page decorations", hint: "Bottom-of-page pieces and flying bats" },
  { key: "edges", label: "Side drift", hint: "Sparks, motes or snow drifting along the sides" },
  { key: "buttons", label: "Button effects", hint: "Diya · peeking bat · peeking Santa (1 button / 15 s)" },
  { key: "cards", label: "Card decorations", hint: "Up to 3 random cards at a time" },
  { key: "motion", label: "Animation", hint: "Turn off for static decorations" },
];

export const normalizeFestival = (v) => ({ ...FESTIVAL_DEFAULTS, ...(v && typeof v === "object" ? v : {}) });

export default function FestivalSettings({ value, onChange, dirty }) {
  // Fully controlled — the page header's "Save & Apply" is the single place that saves & broadcasts.
  const cfg = normalizeFestival(value);
  const set = (patch) => onChange?.({ ...cfg, ...patch });
  const badRange = cfg.autoStart && cfg.autoEnd && cfg.autoEnd < cfg.autoStart;
  const active = cfg.festival !== "none";

  const current = FESTIVALS.find((x) => x.id === cfg.festival) || FESTIVALS[0];
  const idx = Math.max(0, INTENSITY.findIndex((i) => i.id === cfg.intensity));

  return (
    <div className="ts-section fs-section">
      <div className="fs-head">
        <div>
          <div className="ts-section-title fs-title">Festival Theme</div>
          <p className="fs-lead">
            Festive decorations for the user panel. They sit behind the content and never cover or move it.
            Press <b>Save &amp; Apply</b> at the top to publish.
          </p>
        </div>
        <span className={`fs-status-pill${dirty ? " is-dirty" : active ? " is-live" : ""}`}>
          {dirty ? "Unsaved changes" : active ? "Live" : "Off"}
        </span>
      </div>

      <div className="fs-tiles" role="radiogroup" aria-label="Festival">
        {FESTIVALS.map((f) => (
          <button
            key={f.id} type="button" role="radio" aria-checked={cfg.festival === f.id}
            className={`fs-tile fs-tile--${f.id}${cfg.festival === f.id ? " is-active" : ""}`}
            onClick={() => set({ festival: f.id })}
          >
            <span className="fs-tile-badge">{cfg.festival === f.id ? "✓" : ""}</span>
            <span className="fs-tile-emoji">{f.emoji}</span>
            <span className="fs-tile-name">{f.name}</span>
            <span className="fs-tile-tag">{f.tag}</span>
          </button>
        ))}
      </div>

      <div className={`fs-detail fs-detail--${current.id}`}>
        <p className="fs-detail-text">{current.blurb}</p>
        {current.tags.length > 0 && (
          <div className="fs-chips">{current.tags.map((t) => <span key={t} className="fs-chip">{t}</span>)}</div>
        )}
      </div>

      <div className={`fs-options${active ? "" : " is-disabled"}`}>
        <div className="fs-cols">
          <div className="fs-card">
            <div className="fs-label">Intensity</div>
            <div className="fs-seg" role="radiogroup" aria-label="Intensity" style={{ "--i": idx }}>
              <span className="fs-seg-thumb" />
              {INTENSITY.map((i) => (
                <button key={i.id} type="button" role="radio" aria-checked={cfg.intensity === i.id}
                  className={`fs-seg-btn${cfg.intensity === i.id ? " is-active" : ""}`} disabled={!active}
                  onClick={() => set({ intensity: i.id })}>
                  <span>{i.label}</span><small>{i.hint}</small>
                </button>
              ))}
            </div>
          </div>

          <div className="fs-card">
            <div className="fs-label">Schedule <em>(optional)</em></div>
            <div className="fs-dates">
              <div className="fs-date"><span>Show from</span>
                <CustomDatePicker value={cfg.autoStart} max={cfg.autoEnd || undefined} placeholder="Start date" onChange={(v) => set({ autoStart: v })} />
              </div>
              <div className="fs-date"><span>Until (inclusive)</span>
                <CustomDatePicker value={cfg.autoEnd} min={cfg.autoStart || undefined} placeholder="End date" onChange={(v) => set({ autoEnd: v })} />
              </div>
            </div>
            <div className="fs-dates-foot">
              <small>Leave both empty to show it until you switch it off.</small>
              {(cfg.autoStart || cfg.autoEnd) && (
                <button type="button" className="fs-clear" onClick={() => set({ autoStart: "", autoEnd: "" })}>Clear dates</button>
              )}
            </div>
            {badRange && <div className="fs-error">The end date is before the start date.</div>}
          </div>
        </div>

        <div className="fs-card">
          <div className="fs-label">Where to show it</div>
          <div className="fs-parts">
            {PARTS.map((p) => (
              <label key={p.key} className={`fs-part${cfg[p.key] ? " is-on" : ""}`}>
                <input type="checkbox" checked={!!cfg[p.key]} disabled={!active} onChange={(e) => set({ [p.key]: e.target.checked })} />
                <span className="fs-switch" aria-hidden="true" />
                <span className="fs-part-text"><b>{p.label}</b><small>{p.hint}</small></span>
              </label>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
