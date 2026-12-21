// Festival theme config — saved by the admin panel (Theme Settings → Festival)
// inside the global `theme` document as `festival`, read by the user panel from
// /public/theme and pushed live through the `theme-update` socket event.

export const FESTIVALS = ["diwali", "halloween", "christmas"];

export const DEFAULT_FESTIVAL = {
  festival: "none",      // "none" | "diwali" | "halloween" | "christmas"
  intensity: "normal",   // "subtle" | "normal" | "festive"
  corners: true,         // hanging garlands / cobwebs / light strings + bottom-corner scenes
  edges: true,           // particles drifting along the left & right edges
  buttons: true,         // small twinkle on primary buttons
  cards: true,           // small ornament on grid cards
  motion: true,          // animations (off = static decorations)
  autoStart: "",         // optional YYYY-MM-DD — only show from this day…
  autoEnd: "",           // …to this day (inclusive)
};

export function normalizeFestival(raw) {
  const f = raw && typeof raw === "object" ? raw : {};
  const bool = (v, d) => (typeof v === "boolean" ? v : d);
  return {
    festival: FESTIVALS.includes(f.festival) ? f.festival : "none",
    intensity: ["subtle", "normal", "festive"].includes(f.intensity) ? f.intensity : "normal",
    corners: bool(f.corners, true),
    edges: bool(f.edges, true),
    buttons: bool(f.buttons, true),
    cards: bool(f.cards, true),
    motion: bool(f.motion, true),
    autoStart: typeof f.autoStart === "string" ? f.autoStart : "",
    autoEnd: typeof f.autoEnd === "string" ? f.autoEnd : "",
  };
}

const ymd = (d) => {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

// True when a festival is chosen AND today falls inside the optional schedule.
export function isFestivalLive(cfg, now = new Date()) {
  if (!cfg || cfg.festival === "none") return false;
  const today = ymd(now);
  if (cfg.autoStart && today < cfg.autoStart) return false;
  if (cfg.autoEnd && today > cfg.autoEnd) return false;
  return true;
}
