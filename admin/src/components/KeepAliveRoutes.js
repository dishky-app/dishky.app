/**
 * KeepAliveRoutes.js — Dishky Admin Panel
 * Drop-in replacement for <Routes> that remembers every page you navigated away from.
 *
 *   - Moving forward (a link, a button, a CTA, navigate(...)) opens the new page fresh and keeps the previous one
 *     mounted but hidden, so filters, search text, sort, open rows, tabs and scroll positions all survive.
 *   - Browser back / forward (POP) brings the remembered page back exactly as it was left.
 *   - Sidebar links always open a fresh page (the sidebar calls `forgetPath(path)` before navigating).
 *   - A redirect / replace drops the entry it replaced. At most MAX_ENTRIES pages are kept (least recently used go first).
 *
 * Every remembered page renders inside its own <Routes location={…}> so useParams / useLocation keep returning the
 * values of that page even while another one is on screen.
 */
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Routes, useLocation, useNavigationType } from "react-router-dom";
import "./KeepAliveRoutes.css";

const MAX_ENTRIES = 8;

// pathname -> evict on the next location change (set by the sidebar)
const forgetQueue = new Set();
export const forgetPath = (path) => { if (path) forgetQueue.add(path); };

const hiddenStyle = { position: "absolute", inset: 0, visibility: "hidden", pointerEvents: "none", overflow: "hidden", display: "flex", flexDirection: "column" };
const activeStyle = { display: "contents" };

function Entry({ active, location, children }) {
  const ref = useRef(null);

  // The moment a page is shown or hidden, no CSS transition may run inside it (see KeepAliveRoutes.css):
  // many admin elements use `transition: all`, and `visibility` is animatable, so without this the page that
  // just left stays visible for ~0.3 s on top of the new one, and a returning page slides/resizes into place.
  // `instant` is true for the render in which `active` flips and is cleared two frames later.
  const prevActive = useRef(active);
  const instant = useRef(false);
  const [, tick] = useState(0);
  if (prevActive.current !== active) { prevActive.current = active; instant.current = true; }
  useEffect(() => {
    if (!instant.current) return undefined;
    let r2 = 0;
    const r1 = requestAnimationFrame(() => { r2 = requestAnimationFrame(() => { instant.current = false; tick((n) => n + 1); }); });
    return () => { cancelAnimationFrame(r1); if (r2) cancelAnimationFrame(r2); };
  }, [active]);
  const scrolls = useRef(new Map()); // element -> [top, left]

  // remember every scroll position inside this page (scroll doesn't bubble, so listen in the capture phase)
  const onScrollCapture = (e) => {
    const el = e.target;
    if (el && el.scrollTop != null) scrolls.current.set(el, [el.scrollTop, el.scrollLeft]);
  };

  // when the page comes back, put every scroll container back where it was
  useLayoutEffect(() => {
    if (!active) return;
    scrolls.current.forEach(([top, left], el) => {
      if (!el.isConnected) { scrolls.current.delete(el); return; }
      if (el.scrollTop !== top) el.scrollTop = top;
      if (el.scrollLeft !== left) el.scrollLeft = left;
    });
  }, [active]);

  return (
    <div ref={ref} className={`ka-entry ${active ? "ka-active" : "ka-hidden"}${instant.current ? " ka-instant" : ""}`} style={active ? activeStyle : hiddenStyle} aria-hidden={!active} onScrollCapture={onScrollCapture}>
      <Routes location={location}>{children}</Routes>
    </div>
  );
}

export default function KeepAliveRoutes({ children }) {
  const location = useLocation();
  const navType = useNavigationType();
  const entries = useRef(new Map());   // location.key -> location (insertion order = least recently used first)
  const lastKey = useRef(null);

  // Render-phase bookkeeping — idempotent for a given location, so StrictMode double renders are harmless.
  if (lastKey.current !== location.key) {
    if (lastKey.current !== null && navType === "REPLACE") entries.current.delete(lastKey.current);
    if (forgetQueue.size) {
      entries.current.forEach((loc, k) => { if (forgetQueue.has(loc.pathname) && k !== location.key) entries.current.delete(k); });
      forgetQueue.clear();
    }
    lastKey.current = location.key;
  }
  const existing = entries.current.get(location.key);
  entries.current.delete(location.key);
  entries.current.set(location.key, existing || location);
  while (entries.current.size > MAX_ENTRIES) entries.current.delete(entries.current.keys().next().value);

  return (
    <>
      {[...entries.current.entries()].map(([key, loc]) => (
        <Entry key={key} active={key === location.key} location={loc}>{children}</Entry>
      ))}
    </>
  );
}
