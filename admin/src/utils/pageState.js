/**
 * pageState.js — Dishky Admin Panel
 * Remembers what the admin was looking at on every page, so that going Back from a details page (or from any
 * other page reached by a button / link / CTA) lands on the list exactly as it was left: same filters, same
 * search, same tab, same loaded rows and same scroll position.
 *
 *   usePageState(key, initial)   drop-in for useState. The value is kept in a module-level store keyed by the
 *                                page's pathname, so it survives the page unmounting.
 *   useScrollMemory()            called once in App: remembers / restores the scroll position of every
 *                                scrollable area (table wrappers, the page itself) of each page.
 *   clearPageState(path)         forgets a page. The sidebar calls it for the link that was clicked, so a
 *                                sidebar link always opens a page fresh (default filters, top of the list).
 *   onPageReset(fn)              lets App-level state (filters owned by App) reset on the same event.
 *
 * Deep links: when a page is opened with `navigate(path, { state })` (a dashboard card, a CTA that pre-sets a
 * filter) the stored values are ignored so the state sent along wins. Going Back to that page restores them.
 * The store lives in memory only: a full browser reload starts clean.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

const SEP = "\u0001";
const store = new Map(); // `${pathname}${SEP}${key}` -> value
const scrolls = new Map(); // pathname -> { [areaId]: [top, left] }
const resetListeners = new Set();

const norm = (p) => (p && p.length > 1 ? p.replace(/\/+$/, "") : p || "/");

/** Subscribe to "a page was reset" (path) — returns the unsubscribe function. */
export const onPageReset = (fn) => { resetListeners.add(fn); return () => resetListeners.delete(fn); };

/** Forget everything remembered for a page (and, for non-root paths, its sub-pages). */
export function clearPageState(path) {
  const target = norm(path);
  const hit = (p) => p === target || (target !== "/" && p.startsWith(`${target}/`));
  Array.from(store.keys()).forEach((k) => { if (hit(k.split(SEP)[0])) store.delete(k); });
  Array.from(scrolls.keys()).forEach((p) => { if (hit(p)) scrolls.delete(p); });
  resetListeners.forEach((fn) => { try { fn(target); } catch { /* a listener must never break navigation */ } });
}

/** useState whose value is remembered per page (see the file header). Works with Sets, objects, anything. */
export function usePageState(key, initial) {
  const { pathname, state: locState } = useLocation();
  const navType = useNavigationType();
  const path = norm(pathname);
  const full = `${path}${SEP}${key}`;
  const initialRef = useRef(initial);
  initialRef.current = initial;
  const makeInitial = () => (typeof initialRef.current === "function" ? initialRef.current() : initialRef.current);

  const [value, setValue] = useState(() => {
    const deepLink = navType !== "POP" && locState != null;
    return !deepLink && store.has(full) ? store.get(full) : makeInitial();
  });

  // write-through, so the latest value is in the store whenever the page unmounts
  useEffect(() => { store.set(full, value); }, [full, value]);

  // sidebar click on this very page → back to the defaults
  useEffect(() => onPageReset((p) => { if (p === path) setValue(makeInitial()); }), [path]); // eslint-disable-line react-hooks/exhaustive-deps

  return [value, setValue];
}

/** Same as usePageState but returns a stable `reset` too. */
export function usePageStateWithReset(key, initial) {
  const [v, set] = usePageState(key, initial);
  const initialRef = useRef(initial);
  const reset = useCallback(() => set(typeof initialRef.current === "function" ? initialRef.current() : initialRef.current), [set]);
  return [v, set, reset];
}

/* ───────────────────────── scroll memory ───────────────────────── */

// A scrollable area is identified by its tag + class list + position among the elements that look the same.
const areaId = (page, el) => {
  const same = Array.from(page.querySelectorAll(el.tagName)).filter((x) => x.className === el.className);
  return `${el.tagName}|${el.className}|${Math.max(0, same.indexOf(el))}`;
};
const findArea = (page, id) => {
  const [tag, cls, idx] = id.split("|");
  if (tag === page.tagName && cls === page.className) return page;
  const same = Array.from(page.querySelectorAll(tag)).filter((x) => x.className === cls);
  return same[Number(idx)] || null;
};

export function useScrollMemory() {
  const { pathname } = useLocation();
  const path = norm(pathname);

  // remember: every scroll inside the page area is stored under the page it happened on
  useEffect(() => {
    const pending = new Set();
    let raf = 0;
    const flush = () => {
      raf = 0;
      pending.forEach((el) => {
        const page = el.closest && el.closest(".page");
        if (!page || !el.isConnected) return;
        const p = norm(window.location.pathname);
        const map = scrolls.get(p) || {};
        map[areaId(page, el)] = [el.scrollTop, el.scrollLeft];
        scrolls.set(p, map);
      });
      pending.clear();
    };
    const onScroll = (e) => {
      const el = e.target;
      if (!(el instanceof Element)) return;
      pending.add(el);
      if (!raf) raf = requestAnimationFrame(flush);
    };
    document.addEventListener("scroll", onScroll, true);
    return () => { document.removeEventListener("scroll", onScroll, true); if (raf) cancelAnimationFrame(raf); };
  }, []);

  // restore: once the page has rendered (rows may arrive a moment later, so retry briefly)
  useEffect(() => {
    const saved = scrolls.get(path);
    if (!saved) return undefined;
    const ids = Object.keys(saved).filter((id) => saved[id][0] > 0 || saved[id][1] > 0);
    if (!ids.length) return undefined;
    let tries = 0;
    let stopped = false;
    const stop = () => { stopped = true; };
    ["wheel", "touchstart", "keydown", "mousedown"].forEach((ev) => window.addEventListener(ev, stop, { once: true, passive: true }));
    const timer = setInterval(() => {
      tries += 1;
      const page = document.querySelector(".page");
      let done = true;
      if (page && !stopped) {
        ids.forEach((id) => {
          const el = findArea(page, id);
          const [top, left] = saved[id];
          if (!el) { done = false; return; }
          if (el.scrollHeight - el.clientHeight >= top - 1 && el.scrollWidth - el.clientWidth >= left - 1) {
            if (Math.abs(el.scrollTop - top) > 1) el.scrollTop = top;
            if (Math.abs(el.scrollLeft - left) > 1) el.scrollLeft = left;
          } else done = false;
        });
      }
      if (stopped || done || tries > 40) clearInterval(timer);
    }, 60);
    return () => { clearInterval(timer); ["wheel", "touchstart", "keydown", "mousedown"].forEach((ev) => window.removeEventListener(ev, stop)); };
  }, [path]);
}
