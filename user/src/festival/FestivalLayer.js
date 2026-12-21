import React, { useEffect, useMemo, useState } from "react";
import { isFestivalLive, normalizeFestival } from "./festivalConfig";
import { Bat } from "./FestivalArt";
import "./festival.css";

// Deterministic pseudo-random so particles don't jump around on re-render.
const rng = (seed) => () => {
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const LEVEL = { subtle: 1, normal: 2, festive: 3 };

const EdgeParticles = ({ kind, count, side }) => {
  const items = useMemo(() => {
    const r = rng(side === "left" ? 11 : 29);
    return Array.from({ length: count }, () => ({
      left: Math.round(r() * 100),
      size: kind === "snow" ? 3 + Math.round(r() * 4) : 2 + Math.round(r() * 3),
      dur: (kind === "snow" ? 9 : 11) + r() * 8,
      delay: -r() * 16,
      drift: Math.round((r() - 0.5) * 30),
      hue: Math.floor(r() * 3),
    }));
  }, [count, kind, side]);
  return (
    <div className={`fest-edge fest-edge-${side} fest-edge-${kind}`}>
      {items.map((p, i) => (
        <i
          key={i}
          className={`fest-p fest-p-${p.hue}`}
          style={{ left: `${p.left}%`, width: p.size, height: p.size, "--drift": `${p.drift}px`, animationDuration: `${p.dur}s`, animationDelay: `${p.delay}s` }}
        />
      ))}
    </div>
  );
};

const BAT_ROWS = [
  { top: "24%", dur: 22, delay: 2, scale: 0.9 },
  { top: "33%", dur: 29, delay: 11, scale: 0.65 },
  { top: "28%", dur: 34, delay: 19, scale: 0.8 },
  { top: "40%", dur: 26, delay: 6, scale: 0.55 },
];

export default function FestivalLayer({ config }) {
  const cfg = useMemo(() => normalizeFestival(config), [config]);
  const live = isFestivalLive(cfg);
  const level = LEVEL[cfg.intensity] || 2;
  const [, force] = useState(0);

  // Reflect the setting on <html> so the pure-CSS button/card ornaments can follow it.
  useEffect(() => {
    const el = document.documentElement;
    const keys = ["festival", "festLevel", "festButtons", "festCards", "festMotion"];
    if (!live) { keys.forEach((k) => delete el.dataset[k]); return undefined; }
    el.dataset.festival = cfg.festival;
    el.dataset.festLevel = String(level);
    el.dataset.festButtons = cfg.buttons ? "on" : "off";
    el.dataset.festCards = cfg.cards ? "on" : "off";
    el.dataset.festMotion = cfg.motion ? "on" : "off";
    return () => keys.forEach((k) => delete el.dataset[k]);
  }, [live, cfg.festival, cfg.buttons, cfg.cards, cfg.motion, level]);

  // Re-check the schedule once a minute (covers midnight roll-over) and pause
  // every animation while the tab is hidden.
  useEffect(() => {
    const tick = setInterval(() => force((n) => n + 1), 60000);
    const vis = () => { document.documentElement.dataset.festPaused = document.hidden ? "1" : "0"; };
    document.addEventListener("visibilitychange", vis);
    vis();
    return () => { clearInterval(tick); document.removeEventListener("visibilitychange", vis); };
  }, []);

  // Decorations are applied by JS so they stay sparse:
  //  · only large, wide buttons are eligible (not home / close / sheets / chips) → data-fest-btn
  //  · of those, one random button at a time plays the bat / Santa peek → data-fest-peek
  //  · at most THREE random cards carry the card decoration → data-fest-card
  const liveOn = live && cfg.festival !== "none";
  const btnOn = liveOn && cfg.buttons;
  const cardOn = liveOn && cfg.cards;
  const peekMotion = btnOn && cfg.motion && cfg.festival !== "none";
  useEffect(() => {
    if (!btnOn) return undefined;
    const SEL = ".btn-3d, .home-btn, .form-action-btn, .continue-btn";
    const SKIP = '.home-btn, [class*="floating"], [class*="sheet"], [class*="close"], [class*="modal"], [class*="overlay"], [class*="topbar"], [class*="header"], [class*="nav"]';
    let cur = null, clearT = null;
    const eligible = () => Array.from(document.querySelectorAll(SEL)).filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width >= 120 && r.height > 0 && !el.closest(SKIP);
    });
    const scan = () => {
      const ok = new Set(eligible());
      document.querySelectorAll("[data-fest-btn]").forEach((el) => { if (!ok.has(el)) { el.removeAttribute("data-fest-btn"); delete el.dataset.festPeek; } });
      ok.forEach((el) => { el.dataset.festBtn = "1"; });
      return ok;
    };
    const stop = () => { if (cur) { delete cur.dataset.festPeek; cur = null; } };
    const pick = () => {
      const ok = scan();
      if (!peekMotion || document.hidden) return;
      stop();
      const vis = Array.from(ok).filter((el) => { const r = el.getBoundingClientRect(); return r.top > 60 && r.bottom < window.innerHeight; });
      if (!vis.length) return;
      cur = vis[Math.floor(Math.random() * vis.length)];
      cur.dataset.festPeek = "1";
      clearT = setTimeout(stop, 3500);
    };
    scan();
    const sc = setInterval(scan, 1200);
    const iv = setInterval(pick, 15000);   // one button, once every 15 seconds
    const first = setTimeout(pick, 2500);
    return () => {
      clearInterval(sc); clearInterval(iv); clearTimeout(first); clearTimeout(clearT); stop();
      document.querySelectorAll("[data-fest-btn]").forEach((el) => { el.removeAttribute("data-fest-btn"); });
    };
  }, [btnOn, peekMotion]);

  // Card decorations: up to 3 cards are chosen ONCE per page visit and then stay put
  // (re-applied if the list re-renders; re-chosen only when the page/route changes).
  useEffect(() => {
    if (!cardOn) return undefined;
    const SEL = ".food-grid-card, .my-order-card, .dish-card, .food-category-items";
    const keyOf = (el, i) => {
      const n = el.querySelector('[class*="name"], [class*="title"], h3, h4');
      return ((n ? n.textContent : el.textContent) || "").trim().slice(0, 48) || `#${i}`;
    };
    let path = null;
    let picked = new Set();
    let pathT = Date.now();
    const tick = () => {
      if (window.location.pathname !== path) { path = window.location.pathname; picked = new Set(); pathT = Date.now(); }
      const els = Array.from(document.querySelectorAll(SEL)).filter((el) => el.getBoundingClientRect().width > 60);
      if (!els.length) return;
      const keyed = els.map((el, i) => [keyOf(el, i), el]);
      if (!picked.size || (picked.size < 3 && Date.now() - pathT < 2500)) {
        const inView = keyed.filter(([, el]) => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < window.innerHeight; });
        const pool = (inView.length ? inView : keyed).filter(([k]) => !picked.has(k)).sort(() => Math.random() - 0.5);
        pool.slice(0, 3 - picked.size).forEach(([k]) => picked.add(k));
      }
      keyed.forEach(([k, el]) => {
        if (picked.has(k)) { if (el.dataset.festCard !== "1") el.dataset.festCard = "1"; }
        else if (el.dataset.festCard) el.removeAttribute("data-fest-card");
      });
    };
    // react instantly when cards are rendered (no waiting for a poll)
    let raf = 0;
    const soon = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; tick(); }); };
    const mo = new MutationObserver(soon);
    mo.observe(document.body, { childList: true, subtree: true });
    tick();
    const iv = setInterval(tick, 1500);
    return () => { mo.disconnect(); if (raf) cancelAnimationFrame(raf); clearInterval(iv); document.querySelectorAll("[data-fest-card]").forEach((el) => el.removeAttribute("data-fest-card")); };
  }, [cardOn]);

  if (!live) return null;
  const f = cfg.festival;
  const edgeCount = [0, 7, 11, 16][level];
  const edgeKind = f === "christmas" ? "snow" : f === "diwali" ? "ember" : "mote";

  return (
    <div className={`fest-layer fest-${f}`} aria-hidden="true">
      {/* illustrated bottom scenes — behind all content, nothing at the top or sides */}
      {cfg.corners && (
        <>
          {f === "halloween" && (<><i className="fest-img fest-i-pumpkin" /><i className="fest-img fest-i-ghost" /><i className="fest-art fest-a-moon" /></>)}
          {f === "christmas" && (<><i className="fest-img fest-i-tree" /><i className="fest-img fest-i-gifts" /><i className="fest-img fest-i-snowman" /></>)}
          {f === "diwali" && (<><i className="fest-img fest-i-diya" /><i className="fest-img fest-i-crackers" /></>)}
        </>
      )}

      {f === "halloween" && cfg.corners && BAT_ROWS.slice(0, [0, 1, 2, 4][level]).map((b, i) => (
        <div key={i} className="fest-bat" style={{ top: b.top, animationDuration: `${b.dur}s`, animationDelay: `${b.delay}s`, "--s": b.scale }}>
          <Bat />
        </div>
      ))}

      {cfg.edges && edgeCount > 0 && (
        <>
          <EdgeParticles kind={edgeKind} count={edgeCount} side="left" />
          <EdgeParticles kind={edgeKind} count={edgeCount} side="right" />
        </>
      )}
    </div>
  );
}
