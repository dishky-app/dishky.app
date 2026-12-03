/**
 * OrderFloat.js — Dishky Admin Panel
 * A small floating launcher on every page that shows the LIVE orders. When a new order arrives it chimes, bounces
 * and springs open a floating sheet listing the order and its dishes. Completed / cancelled orders are not listed —
 * they leave the sheet with a short slide-out. Orders come from App's real-time `adminData.orders`, so nothing is
 * fetched here.
 *
 *   <OrderFloat orders={adminData.orders} />
 *
 * Interactions: tap the launcher to open / close · filter chips (All / New / Preparing / Pickup) · tap a card to expand
 * its dishes · "Open order" jumps to the order page · sound on/off · Esc closes. Respects prefers-reduced-motion.
 *
 * The launcher itself is alive:
 *   • URGENCY     the oldest live order sets its colour — orange → amber (15 min) → red (30 min) — and the ring pulses faster
 *   • SPLIT COUNT a capsule beside it reads "3 new · 2 cooking · 1 ready" so you know what needs you without opening it
 *   • REMINDER    a NEW order nobody has touched chimes + bounces again every 2 minutes (up to 5 times)
 *   • LOTTIE      sleeping bag when nothing is live · calm bag when busy · fast bounce for new / late orders
 *   • DRAG        drag it anywhere; on release it springs to the nearest side edge and remembers where you parked it
 *                 (keyboard: focus it and press Shift + arrow keys)
 */
import React, { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import Button3D from "./Button3D";
import "./OrderFloat.css";

// the animated bag is a Lottie (loaded on demand, so it never delays the page); the static icon shows until it is ready.
// mode "bag" = busy bag · mode "sleep" = sleeping bag (nothing live) · speed = playback rate (faster = more urgent)
const Lottie = lazy(() => Promise.all([import("lottie-react"), import("./orderBag.lottie.json"), import("./orderBagSleep.lottie.json")]).then(([m, bag, sleep]) => ({
  default: function Bag({ mode, speed }) {
    const L = (m.default && m.default.default) || m.default;
    const ref = useRef(null);
    const calm = typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    useEffect(() => { if (ref.current && ref.current.setSpeed) ref.current.setSpeed(speed); }, [speed, mode]);
    return <L key={mode} lottieRef={ref} animationData={mode === "sleep" ? (sleep.default || sleep) : (bag.default || bag)} loop={!calm} autoplay={!calm} className="ofl-lottie" rendererSettings={{ preserveAspectRatio: "xMidYMid meet" }} />;
  },
})));

const norm = (s) => String(s || "placed").toLowerCase().trim();
const isLive = (o) => {
  const s = norm(o.status);
  if (s === "completed" || s === "cancelled") return false;
  const items = (o.items || []).filter((i) => norm(i.status) !== "cancelled");
  return !(items.length && items.every((i) => norm(i.status) === "completed"));
};
const qtyOf = (i) => Number(i.qty ?? i.quantity ?? 1) || 1;
const stamp = (o) => {
  let t = new Date(o.createdAt || 0).getTime();
  if (!Number.isFinite(t) || !t) { const d = new Date(o.date || 0); d.setHours(23, 59, 59, 0); t = d.getTime(); } // date-only order → end of its day, so today's are never "old"
  return Number.isFinite(t) ? t : 0;
};
const LIVE_WINDOW_MS = 24 * 3600 * 1000; // an order that is still "placed / preparing" after a day is old data, not a live order
const STAGE = (o) => {
  const s = norm(o.status);
  if (s === "service pickup") return "pickup";
  if (s === "preparing") return "preparing";
  return "new";
};
const STAGE_LABEL = { new: "New", preparing: "Preparing", pickup: "Ready for pickup" };
const FILTERS = [["all", "All"], ["new", "New"], ["preparing", "Preparing"], ["pickup", "Pickup"]];
const EXIT_MS = 420;
const NEW_MS = 9000;
const WARM_MIN = 15, HOT_MIN = 30;           // launcher turns amber / red when the oldest live order has waited this long
const REMIND_MS = 2 * 60 * 1000;             // an untouched NEW order chimes again after this …
const MAX_REMIND = 5;                        // … up to this many times
const QUIET_AFTER_MS = 10 * 60 * 1000;       // orders already this old when first seen (e.g. after a reload) stay quiet
const POS_KEY = "of_pos", EDGE = 20, FAB = 58;
const clampBottom = (b) => Math.max(16, Math.min(b, (typeof window !== "undefined" ? window.innerHeight : 800) - FAB - 96));
const loadPos = () => { try { const p = JSON.parse(window.localStorage.getItem(POS_KEY)); if (p && (p.side === "left" || p.side === "right") && Number.isFinite(p.bottom)) return { side: p.side, bottom: clampBottom(p.bottom) }; } catch { /* default */ } return { side: "right", bottom: EDGE }; };

function ago(t, now) {
  if (!t) return "";
  const m = Math.max(0, Math.floor((now - t) / 60000));
  return m < 1 ? "just now" : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} m`;
}
const heat = (t, now) => { const m = (now - t) / 60000; return !t ? "" : m >= 30 ? "hot" : m >= 15 ? "warm" : ""; };

function chime() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    [[880, 0], [1318, 0.14]].forEach(([f, d]) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "sine"; o.frequency.value = f; o.connect(g); g.connect(ctx.destination);
      const t = ctx.currentTime + d;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.18, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
      o.start(t); o.stop(t + 0.4);
    });
    setTimeout(() => ctx.close && ctx.close(), 900);
  } catch { /* sound is best-effort (autoplay policy) */ }
}

const BagIcon = () => (
  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" /><path d="M3 6h18" /><path d="M16 10a4 4 0 0 1-8 0" /></svg>
);
const Chevron = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
);

export default function OrderFloat({ orders, remindMs = REMIND_MS }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const [filter, setFilter] = useState("all");
  const [expanded, setExpanded] = useState(() => new Set());
  const [fresh, setFresh] = useState({});         // id -> expiry time (highlight as NEW)
  const [leaving, setLeaving] = useState({});     // id -> last snapshot of an order that just finished
  const [bump, setBump] = useState(0);            // counts launcher bounces
  const [bumpOn, setBumpOn] = useState(false);
  const [nudge, setNudge] = useState(false);       // a reminder just fired
  const [pos, setPos] = useState(loadPos);
  const [dragging, setDragging] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [sound] = useState(() => { try { return window.localStorage.getItem("of_sound") !== "off"; } catch { return true; } });
  const seen = useRef(null);                       // ids known before the live period began
  const prevLive = useRef(new Map());
  const alerts = useRef(new Map());                // id -> { last, count } reminder bookkeeping
  const rootRef = useRef(null), fabRef = useRef(null), drag = useRef(null), flipFrom = useRef(null), suppressClick = useRef(false);
  const soundRef = useRef(sound); soundRef.current = sound;
  const nowRef = useRef(Date.now());

  nowRef.current = now;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const live = useMemo(() => (orders || []).filter((o) => isLive(o) && Date.now() - stamp(o) < LIVE_WINDOW_MS).sort((a, b) => stamp(b) - stamp(a)), [orders, now]);

  const liveRef = useRef(live); liveRef.current = live;

  // clock for "x min" labels, urgency colour and the NEW highlight expiry — and the 2-minute reminder for untouched NEW orders
  useEffect(() => {
    const tick = () => {
      const n = Date.now(); setNow(n);
      let due = false;
      liveRef.current.forEach((o) => {
        if (STAGE(o) !== "new") return;                       // touched (preparing / ready) → no more reminders
        const r = alerts.current.get(String(o.id));
        if (r && r.count < MAX_REMIND && n - r.last >= remindMs) { r.last = n; r.count += 1; due = true; }
      });
      if (due) { if (soundRef.current) chime(); setBump((b) => b + 1); setNudge(true); setTimeout(() => setNudge(false), 6000); }
    };
    const t = setInterval(tick, Math.min(10000, Math.max(100, remindMs / 2)));
    return () => clearInterval(t);
  }, [remindMs]);

  // launcher bounce (a class toggle, so a bounce never remounts the button in the middle of a drag)
  useEffect(() => { if (!bump) return undefined; setBumpOn(true); const t = setTimeout(() => setBumpOn(false), 800); return () => clearTimeout(t); }, [bump]);

  // baseline: whatever is already there when the app finishes its first load is NOT "new"
  useEffect(() => {
    if (seen.current) return undefined;
    const t = setTimeout(() => { seen.current = new Set((orders || []).map((o) => String(o.id))); }, 3500);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // new order → highlight, chime, bounce and open the sheet. finished order → slide out.
  useEffect(() => {
    const cur = new Map(live.map((o) => [String(o.id), o]));
    if (seen.current) {
      const arrived = live.filter((o) => !seen.current.has(String(o.id)));
      if (arrived.length) {
        arrived.forEach((o) => seen.current.add(String(o.id)));
        const until = Date.now() + NEW_MS;
        setFresh((f) => { const n = { ...f }; arrived.forEach((o) => { n[String(o.id)] = until; }); return n; });
        setBump((n) => n + 1);
        setClosing(false); setOpen(true); setFilter("all");
        if (soundRef.current) chime();
        setTimeout(() => setNow(Date.now()), NEW_MS + 100);
      }
    }
    // orders that were live a moment ago and are not any more (completed / cancelled / deleted)
    const gone = [];
    prevLive.current.forEach((o, id) => { if (!cur.has(id)) gone.push([id, o]); });
    if (gone.length) {
      setLeaving((l) => { const n = { ...l }; gone.forEach(([id, o]) => { n[id] = o; }); return n; });
      setTimeout(() => setLeaving((l) => { const n = { ...l }; gone.forEach(([id]) => delete n[id]); return n; }), EXIT_MS);
    }
    prevLive.current = cur;
    // reminder records: new orders start their 2-minute clock at creation; old ones found at load stay quiet
    live.forEach((o) => {
      const id = String(o.id);
      if (!alerts.current.has(id)) { const t = Math.min(stamp(o), Date.now()); alerts.current.set(id, { last: t, count: Date.now() - t > QUIET_AFTER_MS ? MAX_REMIND : 0 }); }
    });
    alerts.current.forEach((_, id) => { if (!cur.has(id)) alerts.current.delete(id); });
  }, [live]);

  const close = useCallback(() => { setClosing(true); setTimeout(() => { setOpen(false); setClosing(false); }, 220); }, []);
  const toggle = () => (open && !closing ? close() : (setClosing(false), setOpen(true)));
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === "Escape") close(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close]);

  const flip = (id) => setExpanded((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  // "Open order" → the Orders page, scrolled to that order's row (all filters cleared except that order's day)
  const openOrder = (o) => {
    const d = new Date(stamp(o) > Date.now() ? Date.now() : stamp(o));
    const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    close();
    navigate("/orders", { state: { scrollToOrderId: o.id, resetFilters: true, mode: "all", status: "all", fromDate: day, toDate: day } });
  };

  const counts = useMemo(() => { const c = { all: live.length, new: 0, preparing: 0, pickup: 0 }; live.forEach((o) => { c[STAGE(o)] += 1; }); return c; }, [live]);
  const rows = useMemo(() => {
    const base = live.filter((o) => filter === "all" || STAGE(o) === filter).map((o) => ({ o, out: false }));
    const gone = Object.values(leaving).filter((o) => !base.some((r) => String(r.o.id) === String(o.id)) && (filter === "all" || STAGE(o) === filter)).map((o) => ({ o, out: true }));
    return [...base, ...gone].sort((a, b) => stamp(b.o) - stamp(a.o));
  }, [live, leaving, filter]);

  const hasNew = Object.values(fresh).some((t) => t > now);

  // urgency: how long has the oldest live order been waiting?
  const oldestMin = live.length ? Math.max(...live.map((o) => (now - stamp(o)) / 60000)) : 0;
  const urg = oldestMin >= HOT_MIN ? 2 : oldestMin >= WARM_MIN ? 1 : 0;
  const mode = live.length ? "bag" : "sleep";
  const speed = mode === "sleep" ? 1 : hasNew || nudge || urg === 2 ? 2.2 : urg === 1 ? 1.5 : 1;
  const split = [[counts.new, "new", "n"], [counts.preparing, "cooking", "c"], [counts.pickup, "ready", "r"]].filter(([n]) => n > 0);

  // where does the sheet open? upward by default; downward (and shorter) when the launcher is parked near the top
  const vh = typeof window !== "undefined" ? window.innerHeight : 800;
  const above = vh - pos.bottom - FAB - 24, below = pos.bottom - 12;
  const down = above < 340 && below > above;
  const sheetMax = Math.max(200, Math.min(620, vh * 0.72, down ? below : above));

  /* ── drag the launcher; it springs to the nearest side edge and remembers its place ── */
  const park = (next, from) => { flipFrom.current = from; try { window.localStorage.setItem(POS_KEY, JSON.stringify(next)); } catch { /* ignore */ } setPos(next); };
  const onPointerDown = (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    const r = fabRef.current.getBoundingClientRect();
    drag.current = { sx: e.clientX, sy: e.clientY, rect: r, moved: false };
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* not supported */ }
  };
  const onPointerMove = (e) => {
    const d = drag.current; if (!d) return;
    const dx = e.clientX - d.sx, dy = e.clientY - d.sy;
    if (!d.moved) {
      if (Math.hypot(dx, dy) < 6) return;
      d.moved = true; setDragging(true); setOpen(false); setClosing(false);
    }
    const el = rootRef.current;
    if (el) { el.style.transition = "none"; el.style.transform = `translate(${dx}px, ${dy}px)`; }
  };
  const onPointerUp = (e) => {
    const d = drag.current; drag.current = null;
    try { e.currentTarget.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
    if (!d || !d.moved) return;
    suppressClick.current = true; setTimeout(() => { suppressClick.current = false; }, 0);
    setDragging(false);
    const r = fabRef.current.getBoundingClientRect();              // where the finger let go (transform included)
    const side = r.left + r.width / 2 < window.innerWidth / 2 ? "left" : "right";
    park({ side, bottom: clampBottom(window.innerHeight - r.bottom) }, r);
  };
  const onKeyDown = (e) => {                                       // Shift + arrows move it without a mouse
    if (!e.shiftKey || !e.key.startsWith("Arrow")) return;
    e.preventDefault();
    const r = fabRef.current.getBoundingClientRect();
    const next = { ...pos };
    if (e.key === "ArrowLeft") next.side = "left"; else if (e.key === "ArrowRight") next.side = "right";
    else next.bottom = clampBottom(pos.bottom + (e.key === "ArrowUp" ? 40 : -40));
    park(next, r);
  };
  // FLIP: after the new side/height is applied, slide from where it was dropped to its parking spot with a spring
  useLayoutEffect(() => {
    const from = flipFrom.current, el = rootRef.current;
    if (!from || !el || !fabRef.current) return;
    flipFrom.current = null;
    el.style.transition = "none"; el.style.transform = "";
    const to = fabRef.current.getBoundingClientRect();
    const dx = from.left - to.left, dy = from.top - to.top;
    if (!dx && !dy) return;
    el.style.transform = `translate(${dx}px, ${dy}px)`;
    void el.offsetWidth;
    el.style.transition = "transform .55s cubic-bezier(.34, 1.4, .5, 1)";
    el.style.transform = "";
  }, [pos]);
  useEffect(() => {
    const onResize = () => setPos((p) => (clampBottom(p.bottom) === p.bottom ? p : { ...p, bottom: clampBottom(p.bottom) }));
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  return (
    <div ref={rootRef} className={`ofl-root${dragging ? " is-dragging" : ""}`} data-open={open ? "1" : "0"} data-side={pos.side} data-down={down ? "1" : "0"} data-default={pos.bottom === EDGE ? "1" : "0"} style={{ [pos.side]: EDGE, "--ofl-bottom": `${pos.bottom}px`, ...(down ? { top: vh - pos.bottom - FAB, bottom: "auto" } : null) }}>
      {open && (
        <section className={`ofl-sheet ${closing ? "is-out" : "is-in"}`} style={{ maxHeight: sheetMax }} role="dialog" aria-label="Live orders">
          <header className="ofl-head">
            <div>
              <h3>Live orders</h3>
              <p>{live.length ? `${live.length} in progress` : "Nothing in progress"}</p>
            </div>
            <div className="ofl-head-tools">
              <Button3D variant="danger" iconOnly className="ofl-b3 ofl-b3-ic" onClick={close} aria-label="Close">✕</Button3D>
            </div>
          </header>

          <div className="ofl-filters" role="group" aria-label="Filter orders">
            {FILTERS.map(([k, l]) => (
              <Button3D key={k} variant={filter === k ? "save" : "cancel"} className={`ofl-b3 ofl-chip${filter === k ? " active" : ""}`} aria-pressed={filter === k} onClick={() => setFilter(k)}>
                {l}<b>{counts[k]}</b>
              </Button3D>
            ))}
          </div>

          <div className="ofl-list">
            {!rows.length ? (
              <div className="ofl-empty"><span>🍽️</span><strong>All caught up</strong><em>New orders will pop up here.</em></div>
            ) : rows.map(({ o, out }, idx) => {
              const id = String(o.id);
              const items = (o.items || []).filter((i) => norm(i.status) !== "cancelled");
              const done = items.filter((i) => norm(i.status) === "completed").length;
              const pct = items.length ? Math.round((done / items.length) * 100) : 0;
              const isNew = (fresh[id] || 0) > now;
              const isOpen = expanded.has(id);
              const t = stamp(o);
              const stage = STAGE(o);
              return (
                <article key={id} className={`ofl-card stage-${stage}${isNew ? " is-new" : ""}${out ? " is-leaving" : ""}${isOpen ? " is-open" : ""}`} style={{ animationDelay: `${Math.min(idx, 6) * 45}ms` }}>
                  <button type="button" className="ofl-card-top" onClick={() => flip(id)} aria-expanded={isOpen}>
                    <span className="ofl-dot" />
                    <span className="ofl-main">
                      <span className="ofl-line1"><strong>#{o.id}</strong>{isNew && <em className="ofl-new">NEW</em>}<span className={`ofl-stage s-${stage}`}>{STAGE_LABEL[stage]}</span></span>
                      <span className="ofl-line2">
                        {o.userName || "Guest"} · {o.tableNo != null && o.tableNo !== "" ? `Table ${o.tableNo}` : (o.mode ? String(o.mode) : "Take away")} · {items.length} dish{items.length === 1 ? "" : "es"}
                      </span>
                    </span>
                    <span className={`ofl-age ${heat(t, now)}`}>{ago(t, now)}</span>
                    <span className="ofl-chev"><Chevron /></span>
                  </button>
                  <div className="ofl-bar" aria-hidden="true"><span style={{ width: `${pct}%` }} /></div>
                  <div className="ofl-more"><div className="ofl-more-in">
                    <ul className="ofl-items">
                      {items.map((i, k) => {
                        const st = norm(i.status);
                        return (
                          <li key={i.id || k} className={`it-${st === "service pickup" ? "pickup" : st}`}>
                            <span className="ofl-qty">{qtyOf(i)}×</span>
                            <span className="ofl-dish">{i.dishName || i.name || "Dish"}{i.note ? <small>{i.note}</small> : null}</span>
                            <span className="ofl-ist">{st === "completed" ? "✓ Done" : st === "preparing" ? "Preparing" : st === "service pickup" ? "Ready" : "New"}</span>
                          </li>
                        );
                      })}
                    </ul>
                    <Button3D variant="confirm" className="ofl-b3 ofl-open" onClick={() => openOrder(o)}>View in Orders →</Button3D>
                  </div></div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      <div className="ofl-dock">
        {live.length > 0 && !open && !dragging && (
          <button type="button" className={`ofl-split urg-${urg}`} onClick={toggle} tabIndex={-1} aria-hidden="true">
            {split.map(([n, label, c], i) => (
              <React.Fragment key={label}>{i > 0 && <i>·</i>}<span className={`sp-${c}`}><b>{n}</b> {label}</span></React.Fragment>
            ))}
          </button>
        )}
        <button
          type="button" ref={fabRef}
          className={`ofl-fab${live.length ? " has" : ""}${urg ? ` urg-${urg}` : ""}${urg || nudge || (hasNew && !open) ? " ring" : ""}${bumpOn ? " bump" : ""}${dragging ? " is-dragging" : ""}`}
          onClick={() => { if (suppressClick.current) { suppressClick.current = false; return; } toggle(); }}
          onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp} onKeyDown={onKeyDown}
          aria-label={open ? "Hide live orders" : `Show live orders${live.length ? `: ${split.map(([n, l]) => `${n} ${l}`).join(", ")}` : " (none)"}`} aria-expanded={open}
          title="Drag to move · Shift + arrows to move with the keyboard"
        >
          <span className="ofl-fab-ic"><Suspense fallback={<BagIcon />}><Lottie mode={mode} speed={speed} /></Suspense></span>
        </button>
      </div>
    </div>
  );
}
