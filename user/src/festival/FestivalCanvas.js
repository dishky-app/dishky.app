// Particle engine for the festival theme: real fireworks with trails (Diwali),
// drifting fog + wisps (Halloween), depth-of-field snow + bokeh (Christmas).
// One transparent <canvas>, additive blending, sprite-based glow, capped DPR,
// effects kept to the left/right side zones so the page centre stays clear.

import React, { useEffect, useRef } from "react";

const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];

// ── glow sprites ──────────────────────────────────────────────────────────
const spriteCache = new Map();
function glow(color, size = 64) {
  const key = `${color}|${size}`;
  if (spriteCache.has(key)) return spriteCache.get(key);
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d");
  const r = size / 2;
  const grad = g.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.18, color);
  grad.addColorStop(0.55, color.replace(/[\d.]+\)$/, "0.25)"));
  grad.addColorStop(1, color.replace(/[\d.]+\)$/, "0)"));
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  spriteCache.set(key, c);
  return c;
}
function soft(color, size = 128) {
  const key = `soft|${color}|${size}`;
  if (spriteCache.has(key)) return spriteCache.get(key);
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d");
  const r = size / 2;
  const grad = g.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, color);
  grad.addColorStop(1, color.replace(/[\d.]+\)$/, "0)"));
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  spriteCache.set(key, c);
  return c;
}

const PALETTES = [
  ["rgba(255,196,64,1)", "rgba(255,140,40,1)"],   // gold / amber
  ["rgba(255,90,120,1)", "rgba(255,170,190,1)"],  // rose
  ["rgba(110,220,255,1)", "rgba(220,250,255,1)"], // ice
  ["rgba(120,255,170,1)", "rgba(230,255,160,1)"], // emerald
  ["rgba(200,130,255,1)", "rgba(255,170,240,1)"], // violet
];

export default function FestivalCanvas({ festival, level }) {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return undefined;
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    const ctx = canvas.getContext("2d");
    let W = 0, H = 0, dpr = 1, raf = 0, last = 0, acc = 0;
    let zone = 200;

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      W = window.innerWidth; H = window.innerHeight;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      canvas.style.width = W + "px"; canvas.style.height = H + "px";
      zone = Math.max(84, Math.min(W * 0.22, 320));
    };
    resize();
    window.addEventListener("resize", resize);

    const sideX = (s) => (s === 0 ? rand(10, zone) : rand(W - zone, W - 10));

    /* ── world state ─────────────────────────────────────────── */
    const parts = [];      // sparks, embers
    const rockets = [];
    const flakes = [];
    const bokeh = [];
    const fog = [];
    const wisps = [];
    let nextLaunch = 1.2, flip = 0;

    const lv = level || 2;

    if (festival === "christmas") {
      const n = [0, 26, 44, 66][lv];
      for (let i = 0; i < n; i++) {
        const depth = Math.random(); // 0 far … 1 near
        flakes.push({ x: sideX(i % 2), y: rand(0, H), r: 0.9 + depth * 3.6, v: 14 + depth * 46, sw: rand(0.4, 1.4), ph: rand(0, TAU), a: 0.35 + depth * 0.5, depth });
      }
      const bn = [0, 5, 8, 11][lv];
      const cols = ["rgba(255,205,110,1)", "rgba(255,110,110,1)", "rgba(255,240,200,1)", "rgba(120,220,150,1)"];
      for (let i = 0; i < bn; i++) {
        const s = i % 2;
        bokeh.push({ x: s ? rand(W - zone * 1.1, W) : rand(0, zone * 1.1), y: rand(0, Math.min(H * 0.16, 120)), r: rand(8, 24), c: pick(cols), ph: rand(0, TAU), sp: rand(0.5, 1.4), a: rand(0.07, 0.17) });
      }
    }
    if (festival === "halloween") {
      const fn = [0, 3, 5, 7][lv];
      for (let i = 0; i < fn; i++) fog.push({ x: rand(-0.1, 1.1) * W, y: H - rand(10, 120), r: rand(160, 320), v: rand(4, 11) * (Math.random() < 0.5 ? -1 : 1), a: rand(0.06, 0.12), c: i % 2 ? "rgba(168,140,230,1)" : "rgba(255,150,70,1)" });
      const wn = [0, 7, 12, 18][lv];
      for (let i = 0; i < wn; i++) wisps.push({ cx: sideX(i % 2), cy: rand(H * 0.15, H * 0.9), ax: rand(14, 44), ay: rand(10, 30), sx: rand(0.2, 0.6), sy: rand(0.2, 0.5), ph: rand(0, TAU), c: pick(["rgba(255,160,60,1)", "rgba(190,255,120,1)", "rgba(190,150,255,1)"]), r: rand(5, 11) });
    }
    if (festival === "diwali") {
      const en = [0, 14, 24, 36][lv];
      for (let i = 0; i < en; i++) parts.push(ember(true));
    }

    function ember(init) {
      const s = Math.random() < 0.5 ? 0 : 1;
      return { kind: "ember", x: sideX(s), y: init ? rand(0, H) : H + 10, vx: rand(-6, 6), vy: -rand(18, 52), life: 1, decay: rand(0.05, 0.12), r: rand(4, 9), ph: rand(0, TAU), c: pick(["rgba(255,176,60,1)", "rgba(255,120,40,1)", "rgba(255,225,140,1)"]) };
    }

    function launch() {
      flip ^= 1;
      const x = flip ? rand(W - zone, W - 24) : rand(24, zone);
      const ty = rand(H * 0.1, Math.min(H * 0.46, 420));
      rockets.push({ x, y: H * 0.86, ty, vx: (flip ? -1 : 1) * rand(-8, 10), vy: -rand(300, 380), pal: pick(PALETTES), type: pick(["peony", "peony", "ring", "willow"]) });
    }

    function burst(r) {
      const n = r.type === "willow" ? 54 : r.type === "ring" ? 46 : 72;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + rand(-0.04, 0.04);
        const sp = r.type === "ring" ? 118 : rand(40, 150);
        parts.push({
          kind: "spark", x: r.x, y: r.y, vx: Math.cos(a) * sp * 1, vy: Math.sin(a) * sp,
          life: 1, decay: r.type === "willow" ? rand(0.32, 0.5) : rand(0.5, 0.85), drag: r.type === "willow" ? 0.985 : 0.965,
          g: r.type === "willow" ? 52 : 36, r: r.type === "willow" ? 2.4 : rand(2.2, 3.6), c: pick(r.pal), tw: rand(0, TAU), trail: r.type === "willow",
        });
      }
      parts.push({ kind: "flash", x: r.x, y: r.y, life: 1, decay: 3.2, r: 90, c: r.pal[0] });
    }

    /* ── frame ───────────────────────────────────────────────── */
    const frame = (t) => {
      raf = requestAnimationFrame(frame);
      if (document.hidden) { last = t; return; }
      const dt = Math.min((t - last) / 1000 || 0.016, 0.05);
      last = t;
      acc += dt;
      if (acc < 1 / 48) return;       // ~48 fps cap
      const d = acc; acc = 0;
      const time = t / 1000;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // fade previous frame → light trails on a transparent canvas
      ctx.globalCompositeOperation = "destination-out";
      ctx.fillStyle = festival === "diwali" ? "rgba(0,0,0,0.26)" : "rgba(0,0,0,0.5)";
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = "lighter";

      if (festival === "diwali") {
        nextLaunch -= d;
        if (nextLaunch <= 0) { launch(); nextLaunch = [0, 5.2, 3.6, 2.4][lv] * rand(0.8, 1.25); }
        for (let i = rockets.length - 1; i >= 0; i--) {
          const r = rockets[i];
          r.vy += 150 * d; r.x += r.vx * d; r.y += r.vy * d;
          parts.push({ kind: "spark", x: r.x, y: r.y, vx: rand(-8, 8), vy: rand(10, 30), life: 0.6, decay: 2.2, drag: 0.98, g: 0, r: 1.6, c: "rgba(255,200,110,1)", tw: 0 });
          ctx.globalAlpha = 1;
          ctx.drawImage(glow("rgba(255,210,130,1)", 32), r.x - 7, r.y - 7, 14, 14);
          if (r.vy >= -30 || r.y <= r.ty) { burst(r); rockets.splice(i, 1); }
        }
      }

      if (festival === "halloween") {
        for (const f of fog) {
          f.x += f.v * d;
          if (f.x < -f.r) f.x = W + f.r; else if (f.x > W + f.r) f.x = -f.r;
          ctx.globalAlpha = f.a * (0.8 + 0.2 * Math.sin(time * 0.4 + f.r));
          ctx.drawImage(soft(f.c, 128), f.x - f.r, f.y - f.r * 0.55, f.r * 2, f.r * 1.1);
        }
        for (const w of wisps) {
          const x = w.cx + Math.sin(time * w.sx + w.ph) * w.ax;
          const y = w.cy + Math.cos(time * w.sy + w.ph * 1.3) * w.ay;
          ctx.globalAlpha = 0.45 + 0.4 * Math.sin(time * 1.7 + w.ph);
          const s = w.r * 3.4;
          ctx.drawImage(glow(w.c, 48), x - s / 2, y - s / 2, s, s);
        }
      }

      if (festival === "christmas") {
        for (const b of bokeh) {
          const a = b.a * (0.65 + 0.35 * Math.sin(time * b.sp + b.ph));
          ctx.globalAlpha = a;
          ctx.drawImage(soft(b.c, 96), b.x - b.r, b.y - b.r, b.r * 2, b.r * 2);
        }
        for (const f of flakes) {
          f.y += f.v * d;
          const x = f.x + Math.sin(time * f.sw + f.ph) * (8 + f.depth * 16);
          if (f.y > H + 10) { f.y = -10; f.x = sideX(Math.random() < 0.5 ? 0 : 1); }
          ctx.globalAlpha = f.a;
          const s = f.r * 2.6;
          ctx.drawImage(f.depth > 0.7 ? soft("rgba(235,245,255,1)", 48) : glow("rgba(225,240,255,1)", 32), x - s / 2, f.y - s / 2, s, s);
        }
      }

      // sparks / embers / flashes
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        if (p.kind === "ember") {
          p.x += (p.vx + Math.sin(time * 1.3 + p.ph) * 10) * d; p.y += p.vy * d; p.life -= p.decay * d;
          if (p.life <= 0 || p.y < -12) { parts[i] = ember(false); continue; }
          ctx.globalAlpha = Math.min(1, p.life * 1.4) * (0.55 + 0.45 * Math.sin(time * 6 + p.ph));
          ctx.drawImage(glow(p.c, 32), p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
          continue;
        }
        if (p.kind === "flash") {
          p.life -= p.decay * d;
          if (p.life <= 0) { parts.splice(i, 1); continue; }
          ctx.globalAlpha = p.life * 0.5;
          const s = p.r * (2 - p.life);
          ctx.drawImage(soft(p.c, 64), p.x - s, p.y - s, s * 2, s * 2);
          continue;
        }
        p.vx *= p.drag; p.vy = p.vy * p.drag + p.g * d;
        p.x += p.vx * d; p.y += p.vy * d; p.life -= p.decay * d;
        if (p.life <= 0) { parts.splice(i, 1); continue; }
        const tw = p.tw ? 0.65 + 0.35 * Math.sin(time * 28 + p.tw) : 1;
        ctx.globalAlpha = Math.min(1, p.life * 1.3) * tw;
        const s = p.r * 4 * (0.5 + p.life * 0.5);
        ctx.drawImage(glow(p.c, 32), p.x - s / 2, p.y - s / 2, s, s);
        if (p.trail && parts.length < 420 && Math.random() < 0.5) {
          parts.push({ kind: "spark", x: p.x, y: p.y, vx: 0, vy: 8, life: 0.5, decay: 1.9, drag: 1, g: 10, r: 1.3, c: "rgba(255,214,130,1)", tw: 0 });
        }
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    };
    raf = requestAnimationFrame(frame);

    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", resize); };
  }, [festival, level]);

  return <canvas ref={ref} className="fest-canvas" />;
}
