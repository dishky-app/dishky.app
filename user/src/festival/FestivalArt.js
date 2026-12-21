// 3D-style SVG pieces for the festival layer (same shapes and sizes as the
// original set, now rendered as volumes): off-centre radial lighting, rim
// shading, glossy specular highlights and soft contact shadows.
// Decorative only (aria-hidden by the parent); animated through festival.css.

import React from "react";

const Blur = ({ id, d = 2 }) => (
  <filter id={id} x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation={d} /></filter>
);
// soft contact shadow under a solid
const Contact = ({ cx, cy, rx, ry, o = 0.35, id = "f3-sh" }) => (
  <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="#000" opacity={o} filter={`url(#${id})`} />
);
// glossy highlight blob
const Spec = ({ cx, cy, rx, ry, rot = -30, o = 0.75 }) => (
  <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="#fff" opacity={o} transform={`rotate(${rot} ${cx} ${cy})`} />
);

const Gold = () => (
  <>
    <linearGradient id="f3-gold" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stopColor="#fff6cc" /><stop offset=".3" stopColor="#f9cd4a" />
      <stop offset=".7" stopColor="#bf7f0a" /><stop offset="1" stopColor="#6a3a04" />
    </linearGradient>
    <linearGradient id="f3-gold-h" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stopColor="#7a4a08" /><stop offset=".3" stopColor="#ffe28a" />
      <stop offset=".6" stopColor="#d99a1c" /><stop offset="1" stopColor="#6b3f05" />
    </linearGradient>
  </>
);

/* ───────────────────────── DIWALI ───────────────────────── */

const Marigold = ({ x, y, s = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <circle r="10" fill="#7c2d12" opacity=".35" transform="translate(1.4 2.2)" />
    {Array.from({ length: 12 }, (_, i) => (
      <ellipse key={i} cx="0" cy="-6" rx="3.6" ry="5.2" transform={`rotate(${i * 30})`} fill="url(#f3-mgp)" stroke="#b45309" strokeWidth=".35" strokeOpacity=".5" />
    ))}
    {Array.from({ length: 8 }, (_, i) => (
      <ellipse key={i} cx="0" cy="-3.2" rx="2.4" ry="3.6" transform={`rotate(${i * 45 + 20})`} fill="url(#f3-mgi)" />
    ))}
    <circle r="2.6" fill="url(#f3-mgc)" />
    <Spec cx={-3.4} cy={-4.4} rx={3} ry={1.4} o={0.5} />
  </g>
);

const MangoLeaf = ({ x, y, r = 0 }) => (
  <path d="M0 0 q-5 10 0 20 q5 -10 0 -20z" transform={`translate(${x} ${y}) rotate(${r})`} fill="url(#f3-leaf)" />
);

// Brass akash-kandil: a faceted star lantern with a glowing core and tassel.
const StarLantern = () => {
  const pts = Array.from({ length: 16 }, (_, i) => {
    const r = i % 2 ? 11 : 24, a = (i / 16) * Math.PI * 2 - Math.PI / 2;
    return `${(Math.cos(a) * r).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}`;
  }).join(" ");
  return (
    <g className="fest-swing" style={{ transformOrigin: "34px 10px" }}>
      <line x1="34" y1="10" x2="34" y2="34" stroke="url(#f3-gold-h)" strokeWidth="1.6" />
      <circle cx="34" cy="60" r="34" fill="#ffc23a" opacity=".55" filter="url(#f3-gl)" className="fest-glow" />
      <g transform="translate(34 60)">
        <polygon points={pts} fill="#7a1010" transform="translate(1.6 2.4)" opacity=".5" />
        <polygon points={pts} fill="url(#f3-star)" stroke="#fcd34d" strokeWidth="1" strokeLinejoin="round" />
        <polygon points={pts} fill="url(#f3-starsh)" />
        <circle r="9" fill="url(#f3-lanc)" className="fest-glow" />
        <circle r="3.4" fill="#fff" opacity=".9" />
        <Spec cx={-9} cy={-12} rx={6} ry={2.2} rot={-45} o={0.55} />
      </g>
      <path d="M28 34 h12 l2 5 h-16z" fill="url(#f3-gold)" />
      <path d="M34 84 l-4 12 h8z" fill="url(#f3-gold)" />
      <line x1="34" y1="96" x2="34" y2="110" stroke="url(#f3-gold-h)" strokeWidth="1.4" />
      <circle cx="34" cy="113" r="3.2" fill="url(#f3-gold)" />
    </g>
  );
};

// A fuller marigold toran with mango-leaf drops and a star lantern.
export const DiwaliGarland = () => (
  <svg viewBox="0 0 260 120" className="fest-svg" focusable="false">
    <defs>
      <Gold /><Blur id="f3-sh" d={2} /><Blur id="f3-gl" d={7} />
      <radialGradient id="f3-mgp" cx="38%" cy="28%" r="85%"><stop offset="0" stopColor="#ffe27a" /><stop offset=".5" stopColor="#ffa000" /><stop offset="1" stopColor="#e06200" /></radialGradient>
      <radialGradient id="f3-mgi" cx="40%" cy="30%" r="80%"><stop offset="0" stopColor="#ffb21f" /><stop offset="1" stopColor="#c2570a" /></radialGradient>
      <radialGradient id="f3-mgc" cx="38%" cy="32%" r="70%"><stop offset="0" stopColor="#d9531a" /><stop offset="1" stopColor="#4d1604" /></radialGradient>
      <linearGradient id="f3-leaf" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#6ee79a" /><stop offset=".55" stopColor="#1f8f43" /><stop offset="1" stopColor="#0f4a24" /></linearGradient>
      <radialGradient id="f3-lanc" cx="50%" cy="50%" r="55%"><stop offset="0" stopColor="#fffbe0" /><stop offset=".5" stopColor="#ffd34e" /><stop offset="1" stopColor="#f59e0b" /></radialGradient>
      <linearGradient id="f3-star" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ff7a3d" /><stop offset=".5" stopColor="#d1101f" /><stop offset="1" stopColor="#8a1010" /></linearGradient>
      <linearGradient id="f3-starsh" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".28" /><stop offset=".5" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".3" /></linearGradient>
    </defs>
    <path d="M0 8 Q70 44 140 14 T260 6" fill="none" stroke="#6b3a08" strokeWidth="3" opacity=".35" transform="translate(0 3)" />
    <path d="M0 8 Q70 44 140 14 T260 6" fill="none" stroke="url(#f3-gold-h)" strokeWidth="2" />
    {/* toran drops: leaf + bead strands */}
    {[[96, 38], [150, 24], [206, 14]].map(([x, y], i) => (
      <g key={i}>
        <line x1={x} y1={y} x2={x} y2={y + 14} stroke="url(#f3-gold-h)" strokeWidth="1.2" />
        <MangoLeaf x={x - 5} y={y + 12} r={12} /><MangoLeaf x={x + 5} y={y + 12} r={-12} />
        <circle cx={x} cy={y + 36} r="3.4" fill="url(#f3-gold)" />
      </g>
    ))}
    {/* two rows of flowers along the swag */}
    {[[14, 14], [38, 25], [62, 33], [88, 35], [114, 30], [140, 21], [166, 18], [192, 14], [218, 12], [244, 9]].map(([x, y], i) => (
      <Marigold key={i} x={x} y={y} s={1 + (i % 3) * 0.05} />
    ))}
    {[[26, 23], [50, 31], [75, 36], [101, 34], [127, 27], [153, 19], [179, 16], [205, 13], [231, 10]].map(([x, y], i) => (
      <Marigold key={i} x={x} y={y + 8} s={0.66} />
    ))}
    <StarLantern />
  </svg>
);

const DiyaBody = ({ x = 0, y = 0, s = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <circle cx="48" cy="32" r="34" fill="url(#f3-halo)" className="fest-glow" />
    <path d="M6 46 Q48 86 90 46 Q48 54 6 46z" fill="url(#f3-clay)" />
    <path d="M6 46 Q48 38 90 46 Q48 58 6 46z" fill="url(#f3-gold)" />
    <ellipse cx="48" cy="46" rx="38" ry="4.6" fill="url(#f3-oil)" />
    <path d="M22 58 Q48 72 74 58" stroke="#fde68a" strokeWidth="2" fill="none" strokeDasharray=".5 5.5" strokeLinecap="round" />
    <path d="M13 52 Q24 64 36 68" stroke="#fff" strokeOpacity=".45" strokeWidth="2.4" fill="none" strokeLinecap="round" />
    <g className="fest-flame" style={{ transformOrigin: "48px 46px" }}>
      <path d="M48 8 Q62 27 56 41 Q48 50 40 41 Q34 27 48 8z" fill="url(#f3-fo)" />
      <path d="M48 22 Q55.5 33 52 42 Q48 46 44 42 Q40.5 33 48 22z" fill="url(#f3-fc)" />
    </g>
  </g>
);
const DiyaDefs = () => (
  <>
    <Gold /><Blur id="f3-sh" d={2.6} />
    <radialGradient id="f3-halo" cx="50%" cy="50%" r="50%"><stop offset="0" stopColor="#ffeaa8" stopOpacity="1" /><stop offset=".45" stopColor="#ffa726" stopOpacity=".5" /><stop offset="1" stopColor="#ff7a00" stopOpacity="0" /></radialGradient>
    <radialGradient id="f3-clay" cx="32%" cy="22%" r="95%"><stop offset="0" stopColor="#f39a63" /><stop offset=".45" stopColor="#c4531f" /><stop offset="1" stopColor="#5e1f08" /></radialGradient>
    <radialGradient id="f3-oil" cx="50%" cy="40%" r="65%"><stop offset="0" stopColor="#ffdf9a" /><stop offset="1" stopColor="#8a3a0b" /></radialGradient>
    <linearGradient id="f3-fo" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#ff6a00" /><stop offset=".6" stopColor="#ffb100" /><stop offset="1" stopColor="#fff2a8" /></linearGradient>
    <linearGradient id="f3-fc" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#5aa9ff" /><stop offset=".4" stopColor="#fff7d1" /><stop offset="1" stopColor="#fffbea" /></linearGradient>
  </>
);

// A brass thali with three lit diyas and scattered marigold petals — the bottom-left centrepiece.
export const Diya = ({ small }) => small ? (
  <svg viewBox="0 0 96 76" className="fest-svg fest-diya-sm" focusable="false">
    <defs><DiyaDefs /></defs>
    <Contact cx={48} cy={70} rx={40} ry={5} o={0.4} id="f3-sh" />
    <DiyaBody />
  </svg>
) : (
  <svg viewBox="0 0 220 120" className="fest-svg fest-thali" focusable="false">
    <defs>
      <DiyaDefs />
      <radialGradient id="f3-thali" cx="40%" cy="25%" r="90%"><stop offset="0" stopColor="#fff2b8" /><stop offset=".35" stopColor="#e9b53a" /><stop offset=".75" stopColor="#a96c0b" /><stop offset="1" stopColor="#5e3704" /></radialGradient>
      <radialGradient id="f3-thalii" cx="50%" cy="35%" r="80%"><stop offset="0" stopColor="#7a4a08" /><stop offset="1" stopColor="#d9a026" /></radialGradient>
      <radialGradient id="f3-pet" cx="38%" cy="28%" r="85%"><stop offset="0" stopColor="#ffe27a" /><stop offset="1" stopColor="#e07400" /></radialGradient>
    </defs>
    <Contact cx={110} cy={108} rx={96} ry={8} o={0.4} id="f3-sh" />
    <ellipse cx="110" cy="92" rx="100" ry="24" fill="url(#f3-thali)" />
    <ellipse cx="110" cy="90" rx="86" ry="19" fill="url(#f3-thalii)" />
    <ellipse cx="110" cy="88" rx="86" ry="19" fill="none" stroke="#fff3c2" strokeOpacity=".5" strokeWidth="1.2" />
    {Array.from({ length: 28 }, (_, i) => {
      const a = (i / 28) * Math.PI * 2;
      return <circle key={i} cx={110 + Math.cos(a) * 94} cy={92 + Math.sin(a) * 21} r="1.3" fill="#fff3c2" opacity=".85" />;
    })}
    {[[34, 92, 20], [60, 100, -40], [150, 102, 30], [182, 94, -10], [100, 104, 70], [128, 98, 0], [78, 96, 15]].map(([x, y, r], i) => (
      <ellipse key={i} cx={x} cy={y} rx="6" ry="3.2" transform={`rotate(${r} ${x} ${y})`} fill="url(#f3-pet)" />
    ))}
    <DiyaBody x={20} y={14} s={0.62} />
    <DiyaBody x={118} y={16} s={0.6} />
    <DiyaBody x={54} y={0} s={0.82} />
  </svg>
);


/* ── Diwali bottom pieces (V45): rangoli with diyas · brass lamp tower ── */

const RANGOLI_PETALS = ["#ff9800", "#e91e63", "#00b3a4", "#fff3d6", "#ff9800", "#e91e63", "#00b3a4", "#fff3d6"];

// A flat-lay rangoli mandala (drawn in a squashed plane for perspective) with three lit diyas on it.
export const Rangoli = () => (
  <svg viewBox="0 0 250 132" className="fest-svg fest-rangoli" focusable="false">
    <defs>
      <DiyaDefs />
      <radialGradient id="f3-rg-floor" cx="50%" cy="50%" r="50%"><stop offset="0" stopColor="#3b0a2e" /><stop offset=".8" stopColor="#5e1240" /><stop offset="1" stopColor="#8a1f4c" /></radialGradient>
      <radialGradient id="f3-rg-c" cx="40%" cy="35%" r="70%"><stop offset="0" stopColor="#fff6c8" /><stop offset=".5" stopColor="#f5b928" /><stop offset="1" stopColor="#a8650a" /></radialGradient>
    </defs>
    <Contact cx={125} cy={124} rx={112} ry={7} o={0.4} id="f3-sh" />
    <g transform="translate(125 98) scale(1 .27)">
      <circle r="118" fill="url(#f3-gold)" />
      <circle r="112" fill="url(#f3-rg-floor)" />
      {Array.from({ length: 36 }, (_, i) => (
        <circle key={i} cx="0" cy="-106" r="3.4" fill="#ffd54a" transform={`rotate(${i * 10})`} />
      ))}
      {Array.from({ length: 16 }, (_, i) => (
        <path key={i} d="M0 -96 Q13 -80 0 -62 Q-13 -80 0 -96z" fill={RANGOLI_PETALS[i % 8]} stroke="#fff" strokeOpacity=".55" strokeWidth="1.2" transform={`rotate(${i * 22.5})`} />
      ))}
      <circle r="58" fill="#4a1a8a" /><circle r="55" fill="none" stroke="#ffd54a" strokeWidth="1.6" strokeDasharray="2 5" />
      {Array.from({ length: 12 }, (_, i) => (
        <path key={i} d="M0 -50 Q10 -36 0 -22 Q-10 -36 0 -50z" fill={i % 2 ? "#ff6d3a" : "#ffd54a"} stroke="#fff" strokeOpacity=".6" strokeWidth="1" transform={`rotate(${i * 30})`} />
      ))}
      {Array.from({ length: 8 }, (_, i) => (
        <circle key={i} cx="0" cy="-17" r="4" fill="#fff" transform={`rotate(${i * 45})`} />
      ))}
      <circle r="11" fill="url(#f3-rg-c)" />
    </g>
    <DiyaBody x={8} y={40} s={0.5} />
    <DiyaBody x={190} y={40} s={0.5} />
    <DiyaBody x={78} y={14} s={0.9} />
  </svg>
);

const LampCup = ({ x, y, s = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <circle cy="-12" r="17" fill="url(#f3-halo)" className="fest-glow" />
    <path d="M-11 0 Q0 15 11 0z" fill="url(#f3-gold)" />
    <ellipse rx="11" ry="2.6" fill="url(#f3-gold-h)" />
    <g className="fest-flame" style={{ transformOrigin: "0px 0px" }}>
      <path d="M0 -22 Q7 -11 4 -3 Q0 1 -4 -3 Q-7 -11 0 -22z" fill="url(#f3-fo)" />
      <path d="M0 -13 Q3.6 -8 2 -3 Q0 -1 -2 -3 Q-3.6 -8 0 -13z" fill="url(#f3-fc)" />
    </g>
  </g>
);

// A tiered brass deepastambh (lamp tower) with five lit cups, bottom-right.
export const LampTower = () => (
  <svg viewBox="0 0 120 176" className="fest-svg fest-tower" focusable="false">
    <defs><DiyaDefs /></defs>
    <Contact cx={60} cy={170} rx={44} ry={4.6} o={0.4} id="f3-sh" />
    <path d="M30 170 q0 -12 30 -12 q30 0 30 12z" fill="url(#f3-gold)" />
    <path d="M38 158 q0 -10 22 -10 q22 0 22 10z" fill="url(#f3-gold-h)" />
    <rect x="56" y="52" width="8" height="98" rx="3" fill="url(#f3-gold-h)" />
    {[[120, 14], [92, 11], [66, 8]].map(([y, w], i) => (
      <g key={i}>
        <path d={`M60 ${y + 6} Q${60 - w * 2.6} ${y + 6} ${60 - w * 3.1} ${y - 14}`} stroke="url(#f3-gold-h)" strokeWidth="3.4" fill="none" strokeLinecap="round" />
        <path d={`M60 ${y + 6} Q${60 + w * 2.6} ${y + 6} ${60 + w * 3.1} ${y - 14}`} stroke="url(#f3-gold-h)" strokeWidth="3.4" fill="none" strokeLinecap="round" />
        <ellipse cx="60" cy={y + 6} rx="7" ry="3" fill="url(#f3-gold)" />
      </g>
    ))}
    <ellipse cx="60" cy="54" rx="9" ry="3.4" fill="url(#f3-gold)" />
    <circle cx="60" cy="30" r="5" fill="url(#f3-gold)" />
    <path d="M60 22 v-4" stroke="url(#f3-gold-h)" strokeWidth="2" />
    <LampCup x={60} y={50} s={0.95} />
    <LampCup x={60 - 36} y={106} s={0.8} /><LampCup x={60 + 36} y={106} s={0.8} />
    <LampCup x={60 - 28} y={78} s={0.8} /><LampCup x={60 + 28} y={78} s={0.8} />
    <LampCup x={60 - 26} y={52} s={0.7} /><LampCup x={60 + 26} y={52} s={0.7} />
    <path d="M57 62 v84" stroke="#fff" strokeOpacity=".5" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);


/* ── Diwali V46: royal fanoos lanterns · urli bowl · mithai gift stack ── */
const LANTERN_COLS = [["#ff5fa8", "#a1124f"], ["#35d6c4", "#0a7a74"], ["#ffb23a", "#c25a00"], ["#b57bff", "#5a1fb0"]];

const Fanoos = ({ x, y, c = 0, s = 1, swing = true }) => {
  const [a] = LANTERN_COLS[c % 4];
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <g className={swing ? "fest-swing" : undefined} style={{ transformOrigin: "0px 0px" }}>
        <line x1="0" y1="0" x2="0" y2="8" stroke="url(#f3-gold-h)" strokeWidth="1.2" />
        <circle cy="-.5" r="2" fill="url(#f3-gold)" />
        <circle cy="22" r="18" fill={a} opacity=".5" filter="url(#f3-gl)" className="fest-glow" />
        <path d="M-5 8 h10 l2 4 h-14z" fill="url(#f3-gold)" />
        <path d="M-7 12 L-11 22 L-7 33 h14 L11 22 L7 12z" fill={`url(#f3-fn${c % 4})`} stroke="#ffd966" strokeWidth=".8" strokeLinejoin="round" />
        <path d="M-2.4 12 L-4.6 22 L-2.4 33 M2.4 12 L4.6 22 L2.4 33" stroke="#ffe9a8" strokeWidth=".6" fill="none" opacity=".75" />
        <ellipse cy="22" rx="3.4" ry="7" fill="#fffbe0" opacity=".85" className="fest-glow" />
        <path d="M-6 33 h12 l-2 4 h-8z" fill="url(#f3-gold)" />
        <line x1="0" y1="37" x2="0" y2="45" stroke="url(#f3-gold-h)" strokeWidth="1.2" />
        <path d="M0 44 l-2.4 6 h4.8z" fill={a} />
        <path d="M-6.6 15 L-8.6 22" stroke="#fff" strokeOpacity=".5" strokeWidth="1.4" strokeLinecap="round" />
      </g>
    </g>
  );
};

const FanoosDefs = () => (
  <>
    <Gold /><Blur id="f3-sh" d={2} /><Blur id="f3-gl" d={5} />
    {LANTERN_COLS.map(([a, b], i) => (
      <linearGradient key={i} id={`f3-fn${i}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".6" /><stop offset=".25" stopColor={a} /><stop offset="1" stopColor={b} /></linearGradient>
    ))}
  </>
);

// Gold chain with hanging lanterns and glowing bulbs along the top edge (≤ ~60px tall).
export const DiwaliTop = () => (
  <svg viewBox="0 0 260 60" className="fest-svg" focusable="false">
    <defs><FanoosDefs /><radialGradient id="f3-bulb" cx="40%" cy="35%" r="70%"><stop offset="0" stopColor="#fff" /><stop offset=".4" stopColor="#ffe08a" /><stop offset="1" stopColor="#f59e0b" /></radialGradient></defs>
    <path d="M0 3 Q64 22 128 8 T260 3" fill="none" stroke="#5b3606" strokeWidth="3" opacity=".3" transform="translate(0 2)" />
    <path d="M0 3 Q64 22 128 8 T260 3" fill="none" stroke="url(#f3-gold-h)" strokeWidth="2.2" />
    {[[18, 9], [44, 16], [96, 19], [166, 8], [196, 6], [228, 4]].map(([x, y], i) => (
      <g key={i} className={`fest-bulb fest-bulb-${i % 4}`}>
        <circle cx={x} cy={y + 6} r="8" fill="#ffc24a" opacity=".5" filter="url(#f3-gl)" />
        <circle cx={x} cy={y + 5} r="3.6" fill="url(#f3-bulb)" /><rect x={x - 1.6} y={y} width="3.2" height="2.4" rx=".8" fill="url(#f3-gold)" />
      </g>
    ))}
    <Fanoos x={104} y={17} c={0} s={0.74} /><Fanoos x={160} y={9} c={1} s={0.74} /><Fanoos x={226} y={3} c={2} s={0.74} />
  </svg>
);

const WaterLily = ({ x, y }) => (
  <g transform={`translate(${x} ${y}) scale(1 .5)`}>
    {Array.from({ length: 10 }, (_, i) => <ellipse key={i} cy="-5" rx="2.6" ry="5" transform={`rotate(${i * 36})`} fill="url(#f3-mgp2)" />)}
    <circle r="2.2" fill="#9a3a0a" />
  </g>
);

// A brass urli bowl brimming with floating marigolds and three lit diyas.
export const Urli = () => (
  <svg viewBox="0 0 250 130" className="fest-svg fest-urli" focusable="false">
    <defs>
      <DiyaDefs />
      <linearGradient id="f3-brass" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#6b3f05" /><stop offset=".25" stopColor="#ffe28a" /><stop offset=".55" stopColor="#c98a12" /><stop offset="1" stopColor="#5a3203" /></linearGradient>
      <radialGradient id="f3-water" cx="50%" cy="40%" r="65%"><stop offset="0" stopColor="#5fe0d0" /><stop offset=".6" stopColor="#0f8f95" /><stop offset="1" stopColor="#0a4b6b" /></radialGradient>
      <radialGradient id="f3-mgp2" cx="38%" cy="28%" r="85%"><stop offset="0" stopColor="#ffe27a" /><stop offset=".5" stopColor="#ffa000" /><stop offset="1" stopColor="#e06200" /></radialGradient>
    </defs>
    <Contact cx={125} cy={122} rx={100} ry={6} o={0.4} id="f3-sh" />
    <path d="M118 96 h14 l6 20 h-26z" fill="url(#f3-brass)" /><ellipse cx="125" cy="118" rx="38" ry="5" fill="url(#f3-brass)" />
    <path d="M14 70 Q125 150 236 70 Q125 96 14 70z" fill="url(#f3-brass)" />
    <ellipse cx="125" cy="70" rx="111" ry="22" fill="url(#f3-gold)" />
    <ellipse cx="125" cy="71" rx="102" ry="18" fill="url(#f3-water)" />
    <ellipse cx="108" cy="66" rx="40" ry="5" fill="#fff" opacity=".18" />
    {Array.from({ length: 26 }, (_, i) => { const t = (i / 26) * Math.PI * 2; return <circle key={i} cx={125 + Math.cos(t) * 108} cy={70 + Math.sin(t) * 20} r="1.4" fill="#fff3c2" opacity=".85" />; })}
    {[[46, 74], [76, 80], [106, 77], [150, 80], [184, 75], [212, 70], [128, 86], [64, 68], [168, 66]].map(([x, y], i) => <WaterLily key={i} x={x} y={y} />)}
    <DiyaBody x={20} y={22} s={0.52} />
    <DiyaBody x={170} y={20} s={0.52} />
    <DiyaBody x={77} y={4} s={0.9} />
  </svg>
);

// Stacked mithai gift boxes with a lit diya on top.
export const GiftStack = () => (
  <svg viewBox="0 0 130 150" className="fest-svg fest-gifts" focusable="false">
    <defs>
      <DiyaDefs />
      <linearGradient id="f3-bx1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#d6246e" /><stop offset=".55" stopColor="#8e0f4a" /><stop offset="1" stopColor="#4d0526" /></linearGradient>
      <linearGradient id="f3-bx2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#1fc2b0" /><stop offset=".55" stopColor="#0b7f78" /><stop offset="1" stopColor="#05423f" /></linearGradient>
      <linearGradient id="f3-bx3" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffb23a" /><stop offset=".55" stopColor="#d9700a" /><stop offset="1" stopColor="#7a3300" /></linearGradient>
    </defs>
    <Contact cx={65} cy={144} rx={58} ry={5} o={0.4} id="f3-sh" />
    <rect x="6" y="88" width="86" height="54" rx="4" fill="url(#f3-bx1)" /><rect x="6" y="88" width="86" height="12" rx="4" fill="#fff" opacity=".12" />
    <rect x="43" y="88" width="12" height="54" fill="url(#f3-gold-h)" /><rect x="6" y="110" width="86" height="9" fill="url(#f3-gold-h)" />
    <rect x="72" y="104" width="52" height="38" rx="4" fill="url(#f3-bx2)" /><rect x="94" y="104" width="8" height="38" fill="url(#f3-gold-h)" />
    <rect x="72" y="118" width="52" height="6" fill="url(#f3-gold-h)" />
    <rect x="18" y="58" width="58" height="32" rx="4" fill="url(#f3-bx3)" /><rect x="42" y="58" width="9" height="32" fill="url(#f3-gold-h)" />
    <path d="M46 58 q-14 -14 -20 -4 q4 10 20 4z M46 58 q14 -14 20 -4 q-4 10 -20 4z" fill="url(#f3-gold)" />
    <DiyaBody x={7} y={-12} s={0.64} />
    <path d="M14 96 L14 136" stroke="#fff" strokeOpacity=".35" strokeWidth="2.4" strokeLinecap="round" />
  </svg>
);


/* ── Diwali V47 "royal gold": restrained gold filigree, fairy lights and glowing diyas ── */

const GoldDefs = () => (
  <>
    <Gold /><Blur id="f3-sh" d={2} /><Blur id="f3-gl" d={4} />
    <linearGradient id="f3-gl-s" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff6cf" /><stop offset=".45" stopColor="#e7b030" /><stop offset="1" stopColor="#8c5a0a" /></linearGradient>
    <radialGradient id="f3-ruby" cx="35%" cy="30%" r="75%"><stop offset="0" stopColor="#fff" /><stop offset=".25" stopColor="#ff5c8a" /><stop offset="1" stopColor="#7a0a35" /></radialGradient>
  </>
);

// Quarter-mandala of gold filigree for the top corners (drawn from the corner outward).
export const GoldCorner = () => (
  <svg viewBox="0 0 160 160" className="fest-svg" focusable="false">
    <defs><GoldDefs /></defs>
    <g fill="none" stroke="url(#f3-gl-s)" strokeLinecap="round">
      <path d="M152 0 A152 152 0 0 1 0 152" strokeWidth="2.4" />
      <path d="M128 0 A128 128 0 0 1 0 128" strokeWidth="1.2" />
      <path d="M100 0 A100 100 0 0 1 0 100" strokeWidth=".9" strokeDasharray="1 4" />
      <path d="M70 0 A70 70 0 0 1 0 70" strokeWidth="1.2" />
    </g>
    {Array.from({ length: 9 }, (_, i) => (
      <path key={i} d="M0 -118 Q9 -131 0 -146 Q-9 -131 0 -118z" transform={`rotate(${95 + i * 10})`} fill="url(#f3-gl-s)" opacity=".92" />
    ))}
    {Array.from({ length: 5 }, (_, i) => (
      <path key={i} d="M0 -76 Q6 -86 0 -96 Q-6 -86 0 -76z" transform={`rotate(${99 + i * 18})`} fill="url(#f3-gl-s)" opacity=".75" />
    ))}
    {[18, 45, 72].map((a, i) => {
      const r = (a * Math.PI) / 180;
      return (
        <g key={i}>
          <circle cx={Math.sin(r) * 128} cy={Math.cos(r) * 128} r="5.6" fill="url(#f3-gl-s)" />
          <circle cx={Math.sin(r) * 128} cy={Math.cos(r) * 128} r="3.6" fill="url(#f3-ruby)" />
        </g>
      );
    })}
    <circle cx="0" cy="0" r="26" fill="url(#f3-gl-s)" /><circle cx="0" cy="0" r="19" fill="#5a0f2a" /><circle cx="0" cy="0" r="12" fill="url(#f3-ruby)" />
  </svg>
);

// A slim string of warm fairy lights for the side gutters.
export const FairyStrand = () => (
  <svg viewBox="0 0 30 340" className="fest-svg" focusable="false">
    <defs><GoldDefs /><radialGradient id="f3-fl" cx="40%" cy="35%" r="70%"><stop offset="0" stopColor="#fff" /><stop offset=".4" stopColor="#ffe3a0" /><stop offset="1" stopColor="#f3a712" /></radialGradient></defs>
    <path d="M15 0 Q6 20 15 40 Q24 60 15 80 Q6 100 15 120 Q24 140 15 160 Q6 180 15 200 Q24 220 15 240 Q6 260 15 280 Q24 300 15 320" fill="none" stroke="url(#f3-gold-h)" strokeWidth="1.2" />
    {Array.from({ length: 8 }, (_, i) => {
      const y = 30 + i * 40, x = i % 2 ? 19 : 11;
      return (
        <g key={i} className={`fest-bulb fest-bulb-${i % 4}`}>
          <circle cx={x} cy={y + 4} r="9" fill="#ffc24a" opacity=".55" filter="url(#f3-gl)" />
          <path d={`M${x} ${y - 3} q-4 3 -3.4 7.400 q1.400 4 3.400 4 q2 0 3.400 -4 q.6 -4.400 -3.400 -7.400z`} fill="url(#f3-fl)" />
          <rect x={x - 1.800} y={y - 6} width="3.600" height="3.200" rx=".8" fill="url(#f3-gold)" />
        </g>
      );
    })}
  </svg>
);

const Mandala = ({ cx, cy, rx, ry }) => (
  <g stroke="url(#f3-gl-s)" fill="none" strokeLinecap="round">
    <ellipse cx={cx} cy={cy} rx={rx} ry={ry} strokeWidth="1.8" />
    <ellipse cx={cx} cy={cy} rx={rx * 0.82} ry={ry * 0.82} strokeWidth=".9" strokeDasharray="1 3.4" />
    <ellipse cx={cx} cy={cy} rx={rx * 0.6} ry={ry * 0.6} strokeWidth="1.2" />
    {Array.from({ length: 16 }, (_, i) => {
      const t = (i / 16) * Math.PI * 2;
      return <path key={i} d={`M${cx + Math.cos(t) * rx * 0.62} ${cy + Math.sin(t) * ry * 0.62} L${cx + Math.cos(t) * rx * 0.8} ${cy + Math.sin(t) * ry * 0.8}`} strokeWidth="1" />;
    })}
  </g>
);

// Bottom-left: three glowing diyas resting on a gold mandala.
export const DiyaTrio = () => (
  <svg viewBox="0 0 240 110" className="fest-svg" focusable="false">
    <defs><DiyaDefs /><GoldDefs /></defs>
    <ellipse cx="120" cy="92" rx="112" ry="22" fill="#5a0f2a" opacity=".16" />
    <Mandala cx={120} cy={92} rx={108} ry={19} />
    <circle cx="120" cy="92" r="0" />
    <DiyaBody x={6} y={30} s={0.58} />
    <DiyaBody x={158} y={30} s={0.58} />
    <DiyaBody x={72} y={8} s={0.92} />
  </svg>
);

// Bottom-right: a pair of diyas on a smaller mandala.
export const DiyaPair = () => (
  <svg viewBox="0 0 150 100" className="fest-svg" focusable="false">
    <defs><DiyaDefs /><GoldDefs /></defs>
    <ellipse cx="75" cy="84" rx="68" ry="15" fill="#5a0f2a" opacity=".16" />
    <Mandala cx={75} cy={84} rx={66} ry={13} />
    <DiyaBody x={0} y={20} s={0.66} />
    <DiyaBody x={78} y={26} s={0.6} />
  </svg>
);


/* ── Diwali V49: low shelf with a hanging brass bell + kandil lantern · sky rocket ── */
export const DiwaliShelf = () => (
  <svg viewBox="0 0 210 112" className="fest-svg" focusable="false">
    <defs>
      <GoldDefs />
      <linearGradient id="f3-wood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8a5527" /><stop offset=".5" stopColor="#5e3416" /><stop offset="1" stopColor="#35190a" /></linearGradient>
      <linearGradient id="f3-bell" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#6b3f05" /><stop offset=".28" stopColor="#ffe08a" /><stop offset=".55" stopColor="#d49a1c" /><stop offset="1" stopColor="#5a3203" /></linearGradient>
      <linearGradient id="f3-kan" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffe9a8" /><stop offset=".3" stopColor="#ff9f1c" /><stop offset="1" stopColor="#b3270f" /></linearGradient>
    </defs>
    <rect x="2" y="5" width="206" height="11" rx="3" fill="url(#f3-wood)" />
    <rect x="2" y="5" width="206" height="2.6" rx="1.3" fill="url(#f3-gl-s)" opacity=".85" />
    <rect x="2" y="14" width="206" height="1.6" fill="#1c0d05" opacity=".5" />
    <path d="M16 16 h14 l-14 14z M194 16 h-14 l14 14z" fill="url(#f3-gl-s)" />
    {/* brass bell */}
    <g transform="translate(58 16)">
      <g className="fest-swing" style={{ transformOrigin: "0px 0px" }}>
        <line x1="0" y1="0" x2="0" y2="16" stroke="url(#f3-gold-h)" strokeWidth="1.6" />
        <circle cy="18" r="3.2" fill="none" stroke="url(#f3-gl-s)" strokeWidth="1.6" />
        <path d="M-14 56 Q-14 25 0 24 Q14 25 14 56 Q18 60 20 64 H-20 Q-18 60 -14 56z" fill="url(#f3-bell)" />
        <ellipse cy="64" rx="20" ry="3.2" fill="url(#f3-gold)" />
        <path d="M-9 52 Q-9 34 -4 30" stroke="#fff" strokeOpacity=".6" strokeWidth="2.2" fill="none" strokeLinecap="round" />
        <path d="M-13 48 Q0 52 13 48" stroke="#8a5a0a" strokeOpacity=".5" strokeWidth="1" fill="none" />
        <circle cy="69" r="3.6" fill="url(#f3-gold)" />
      </g>
    </g>
    {/* kandil lantern */}
    <g transform="translate(150 16)">
      <g className="fest-swing fest-swing-b" style={{ transformOrigin: "0px 0px" }}>
        <circle cy="46" r="34" fill="#ffa21a" opacity=".5" filter="url(#f3-gl)" className="fest-glow" />
        <line x1="0" y1="0" x2="0" y2="14" stroke="url(#f3-gold-h)" strokeWidth="1.6" />
        <path d="M-6 14 h12 l3 7 h-18z" fill="url(#f3-gold)" />
        <path d="M-9 21 L-16 46 L-9 71 H9 L16 46 L9 21z" fill="url(#f3-kan)" stroke="#ffd966" strokeWidth="1" strokeLinejoin="round" />
        <path d="M-3.600 21 L-6.400 46 L-3.600 71 M3.600 21 L6.400 46 L3.600 71" stroke="#ffe9a8" strokeWidth=".8" fill="none" opacity=".8" />
        <path d="M0 33 L2.600 43 L12 46 L2.600 49 L0 59 L-2.600 49 L-12 46 L-2.600 43z" fill="#fffbe0" opacity=".9" className="fest-glow" />
        <path d="M-9 71 h18 l-4 6 h-10z" fill="url(#f3-gold)" />
        <line x1="0" y1="77" x2="0" y2="87" stroke="url(#f3-gold-h)" strokeWidth="1.4" />
        <circle cy="89" r="2.8" fill="url(#f3-gold)" />
        <path d="M-10 25 L-13.600 44" stroke="#fff" strokeOpacity=".5" strokeWidth="1.8" strokeLinecap="round" />
      </g>
    </g>
  </svg>
);

// A sky rocket standing on its stick (animated into the sky by CSS).
export const SkyRocket = () => (
  <svg viewBox="0 0 24 78" className="fest-svg" focusable="false">
    <defs>
      <linearGradient id="f3-rk" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#7a0a22" /><stop offset=".35" stopColor="#ff4d5e" /><stop offset="1" stopColor="#8e0f2a" /></linearGradient>
      <linearGradient id="f3-rk-g" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#8c5a0a" /><stop offset=".4" stopColor="#ffe08a" /><stop offset="1" stopColor="#8c5a0a" /></linearGradient>
    </defs>
    <line x1="12" y1="46" x2="12" y2="78" stroke="#8a6a3a" strokeWidth="2" strokeLinecap="round" />
    <path d="M12 0 C17 8 18 14 18 18 H6 C6 14 7 8 12 0z" fill="url(#f3-rk-g)" />
    <rect x="6" y="18" width="12" height="26" rx="1.6" fill="url(#f3-rk)" />
    <rect x="6" y="25" width="12" height="3.6" fill="#ffe08a" opacity=".9" /><rect x="6" y="34" width="12" height="2.2" fill="#ffe08a" opacity=".7" />
    <path d="M6 38 L1 48 L6 44z M18 38 L23 48 L18 44z" fill="#d1182f" />
    <path d="M7 44 h10 l-2 4 h-6z" fill="#3a2a1a" />
    <g className="fest-flame" style={{ transformOrigin: "12px 48px" }}>
      <path d="M12 66 Q17 56 14 49 Q12 47 10 49 Q7 56 12 66z" fill="#ffb300" opacity=".95" />
      <path d="M12 58 Q14.600 53 13 49.600 Q12 48.600 11 49.600 Q9.400 53 12 58z" fill="#fff6c8" />
    </g>
  </svg>
);


/* ── Diwali V51: a row of diyas · anar fountain · chakra spinner ── */
export const DiyaSolo = () => (
  <svg viewBox="-6 0 108 74" className="fest-svg" focusable="false">
    <defs><DiyaDefs /></defs>
    <Contact cx={48} cy={68} rx={40} ry={4} o={0.3} id="f3-sh" />
    <DiyaBody />
  </svg>
);

const SPARK_COLS = ["#fff3b0", "#ffc83a", "#ff8a3d", "#ffe9a8"];
const Sparks = ({ cx, cy, n = 16, spread = 1.1, reach = 60, up = true, dur = 1.4 }) => (
  <g className="fest-sparks">
    {Array.from({ length: n }, (_, i) => {
      const a = (-spread / 2) + (spread * ((i * 7) % n)) / (n - 1);
      const d = reach * (0.55 + ((i * 5) % 7) / 14);
      const ex = cx + Math.sin(a) * d, ey = up ? cy - Math.cos(a) * d : cy + Math.cos(a) * d;
      const t = (dur * (0.8 + ((i * 3) % 5) / 10)).toFixed(2), b = ((i * 0.23) % dur).toFixed(2);
      return (
        <circle key={i} r={1.3 + (i % 3) * 0.5} fill={SPARK_COLS[i % 4]}>
          <animate attributeName="cx" values={`${cx};${ex.toFixed(1)}`} dur={`${t}s`} begin={`${b}s`} repeatCount="indefinite" />
          <animate attributeName="cy" values={`${cy};${(ey + (up ? 10 : 0)).toFixed(1)}`} dur={`${t}s`} begin={`${b}s`} repeatCount="indefinite" />
          <animate attributeName="opacity" values="1;1;0" keyTimes="0;.6;1" dur={`${t}s`} begin={`${b}s`} repeatCount="indefinite" />
        </circle>
      );
    })}
  </g>
);

// Anar (flowerpot) cracker with a sparkling fountain.
export const AnarPot = () => (
  <svg viewBox="0 0 100 130" className="fest-svg" focusable="false">
    <defs>
      <Gold /><Blur id="f3-sh" d={2.4} />
      <linearGradient id="f3-pot" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#7a2b0b" /><stop offset=".3" stopColor="#e2763a" /><stop offset=".6" stopColor="#b3491a" /><stop offset="1" stopColor="#5e1f06" /></linearGradient>
      <radialGradient id="f3-pot-glow" cx="50%" cy="100%" r="80%"><stop offset="0" stopColor="#ffd37a" stopOpacity=".9" /><stop offset="1" stopColor="#ff8a00" stopOpacity="0" /></radialGradient>
    </defs>
    <Contact cx={50} cy={124} rx={34} ry={4.4} o={0.35} id="f3-sh" />
    <ellipse cx="50" cy="66" rx="40" ry="46" fill="url(#f3-pot-glow)" className="fest-glow" />
    <path d="M24 122 L76 122 L68 70 L32 70z" fill="url(#f3-pot)" />
    <ellipse cx="50" cy="70" rx="19" ry="5.4" fill="#2a0e04" /><ellipse cx="50" cy="70" rx="19" ry="5.4" fill="none" stroke="url(#f3-gold)" strokeWidth="2.2" />
    <path d="M30 92 Q50 99 70 92 L71 98 Q50 105 29 98z" fill="url(#f3-gold)" opacity=".92" />
    <path d="M27 112 Q50 119 73 112 L74 117 Q50 124 26 117z" fill="#d1182f" />
    <path d="M37 76 L33 118" stroke="#fff" strokeOpacity=".35" strokeWidth="3" strokeLinecap="round" />
    <Sparks cx={50} cy={68} n={22} spread={1.25} reach={62} />
  </svg>
);

// Chakra (ground spinner) — the wheel turns, sparks fly off its rim.
export const Chakra = () => (
  <svg viewBox="0 0 110 110" className="fest-svg" focusable="false">
    <defs>
      <Gold /><Blur id="f3-sh" d={2.4} />
      <radialGradient id="f3-ck" cx="40%" cy="35%" r="75%"><stop offset="0" stopColor="#ffe6a8" /><stop offset=".5" stopColor="#d98a2b" /><stop offset="1" stopColor="#6e3a0a" /></radialGradient>
      <radialGradient id="f3-ck-glow"><stop offset="0" stopColor="#ffe9a0" stopOpacity=".85" /><stop offset="1" stopColor="#ff8a00" stopOpacity="0" /></radialGradient>
    </defs>
    <Contact cx={55} cy={98} rx={36} ry={4} o={0.3} id="f3-sh" />
    <circle cx="55" cy="54" r="52" fill="url(#f3-ck-glow)" className="fest-glow" />
    <g className="fest-spin" style={{ transformOrigin: "55px 54px" }}>
      <circle cx="55" cy="54" r="27" fill="url(#f3-ck)" stroke="#5e2f08" strokeWidth="1.4" />
      {Array.from({ length: 6 }, (_, i) => (
        <path key={i} d="M55 54 C62 40 74 36 82 40" stroke={i % 2 ? "#d1182f" : "#ffd24a"} strokeWidth="5" fill="none" strokeLinecap="round" transform={`rotate(${i * 60} 55 54)`} />
      ))}
      <circle cx="55" cy="54" r="8" fill="url(#f3-gold)" /><circle cx="55" cy="54" r="3" fill="#5e2f08" />
    </g>
    <Sparks cx={55} cy={54} n={20} spread={Math.PI * 2 - 0.2} reach={50} up={false} dur={0.9} />
  </svg>
);

// Anar (flowerpot cracker) + a rocket on a stick, bottom-right.
export const Anar = () => (
  <svg viewBox="0 0 110 96" className="fest-svg fest-anar" focusable="false">
    <defs>
      <Gold /><Blur id="f3-sh" d={2.2} />
      <linearGradient id="f3-an" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#7f1d1d" /><stop offset=".3" stopColor="#f04848" /><stop offset=".6" stopColor="#c81e1e" /><stop offset="1" stopColor="#5b0f0f" /></linearGradient>
      <radialGradient id="f3-anm" cx="50%" cy="50%" r="60%"><stop offset="0" stopColor="#fff3a8" /><stop offset="1" stopColor="#3b0d0d" /></radialGradient>
      <linearGradient id="f3-rk" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#1e3a8a" /><stop offset=".35" stopColor="#3b82f6" /><stop offset=".7" stopColor="#1d4ed8" /><stop offset="1" stopColor="#172554" /></linearGradient>
      <linearGradient id="f3-rkc" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#7f1d1d" /><stop offset=".4" stopColor="#ef4444" /><stop offset="1" stopColor="#7f1d1d" /></linearGradient>
    </defs>
    <Contact cx={55} cy={92} rx={48} ry={3.8} o={0.4} id="f3-sh" />
    {/* anar */}
    <g transform="translate(0 28)">
      <path d="M8 62 L16 14 h28 l8 48z" fill="url(#f3-an)" />
      <path d="M10 48 h40 M13 32 h34" stroke="url(#f3-gold-h)" strokeWidth="3.6" />
      <ellipse cx="30" cy="13" rx="15" ry="5" fill="#3a0b0b" />
      <ellipse cx="30" cy="13" rx="11" ry="3.2" fill="url(#f3-anm)" />
      <path d="M6 62 h48 v5 q-24 4 -48 0z" fill="url(#f3-gold)" />
      <path d="M17 18 L13 56" stroke="#fff" strokeOpacity=".4" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M30 30 l2.4 5 l5.4 .6 l-4 3.6 l1.2 5.4 l-5 -2.8 l-5 2.8 l1.2 -5.4 l-4 -3.6 l5.4 -.6z" fill="#fde047" opacity=".9" />
    </g>
    {/* rocket */}
    <g transform="translate(70 4)">
      <line x1="16" y1="50" x2="16" y2="86" stroke="#a16207" strokeWidth="3" strokeLinecap="round" />
      <path d="M16 0 q9 12 9 26 h-18 q0 -14 9 -26z" fill="url(#f3-rkc)" />
      <rect x="7" y="26" width="18" height="26" fill="url(#f3-rk)" />
      <path d="M7 38 h18" stroke="url(#f3-gold-h)" strokeWidth="2.4" />
      <path d="M7 52 l-6 8 l6 -2z M25 52 l6 8 l-6 -2z" fill="url(#f3-rkc)" />
      <path d="M10 8 q-2 10 -1 18" stroke="#fff" strokeOpacity=".5" strokeWidth="2" fill="none" strokeLinecap="round" />
    </g>
  </svg>
);

/* ───────────────────────── HALLOWEEN ───────────────────────── */

export const Cobweb = () => (
  <svg viewBox="0 0 150 150" className="fest-svg" focusable="false">
    <defs>
      <Blur id="f3-sh" d={1.6} />
      <radialGradient id="f3-sp" cx="35%" cy="28%" r="75%"><stop offset="0" stopColor="#6a58a0" /><stop offset=".4" stopColor="#1f1235" /><stop offset="1" stopColor="#07030f" /></radialGradient>
      <radialGradient id="f3-dew" cx="35%" cy="30%" r="70%"><stop offset="0" stopColor="#fff" /><stop offset="1" stopColor="#bda7f0" stopOpacity=".7" /></radialGradient>
    </defs>
    <g stroke="#f5f3ff" strokeWidth="1.1" fill="none" opacity=".8" strokeLinecap="round">
      <path d="M0 0 L150 0 M0 0 L134 48 M0 0 L104 104 M0 0 L48 134 M0 0 L0 150" />
      <path d="M32 0 Q30 28 0 32 M62 0 Q58 52 0 62 M96 0 Q86 80 0 96 M128 0 Q112 110 0 128" />
    </g>
    <g stroke="#7c5fc4" strokeWidth=".6" fill="none" opacity=".4" transform="translate(.8 1.2)">
      <path d="M0 0 L134 48 M0 0 L104 104 M0 0 L48 134 M32 0 Q30 28 0 32 M62 0 Q58 52 0 62" />
    </g>
    {[[32, 3], [60, 12], [88, 28], [14, 46], [33, 40]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="2" fill="url(#f3-dew)" />)}
  </svg>
);


// A spider abseiling down a thread in the left gutter (kept clear of the page header).
export const Spider = () => (
  <svg viewBox="0 0 44 110" className="fest-svg" focusable="false">
    <defs>
      <Blur id="f3-sh" d={1.6} />
      <radialGradient id="f3-sp" cx="35%" cy="28%" r="75%"><stop offset="0" stopColor="#7a66b8" /><stop offset=".4" stopColor="#2a1650" /><stop offset="1" stopColor="#0a0414" /></radialGradient>
    </defs>
    <g className="fest-spider" style={{ transformOrigin: "22px 0px" }}>
      <line x1="22" y1="0" x2="22" y2="70" stroke="#e9d5ff" strokeWidth="1.1" opacity=".9" />
      <g transform="translate(22 82)">
        <ellipse cx="2" cy="21" rx="9" ry="3" fill="#000" opacity=".25" filter="url(#f3-sh)" />
        <g stroke="#1f1235" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M-4 -2 l-10 -7 l-4 7 M-4 1 l-12 0 l-3 8 M-4 4 l-10 7 l-2 7 M-3 6 l-6 10 l0 4" />
          <path d="M4 -2 l10 -7 l4 7 M4 1 l12 0 l3 8 M4 4 l10 7 l2 7 M3 6 l6 10 l0 4" />
        </g>
        <ellipse cx="0" cy="5" rx="7.4" ry="9.2" fill="url(#f3-sp)" />
        <circle cx="0" cy="-6" r="4.8" fill="url(#f3-sp)" />
        <circle cx="-1.9" cy="-7" r="1.2" fill="#ff4466" /><circle cx="1.9" cy="-7" r="1.2" fill="#ff4466" />
        <Spec cx={-2.4} cy={1.2} rx={2} ry={3.4} rot={10} o={0.4} />
        <path d="M-2.2 4 l2.2 3.4 l2.2 -3.4" stroke="#ff7a1a" strokeWidth="1.2" fill="none" />
      </g>
    </g>
  </svg>
);

export const Pumpkin = ({ small }) => (
  <svg viewBox="0 0 100 86" className={`fest-svg${small ? " fest-diya-sm" : ""}`} focusable="false">
    <defs>
      <Blur id="f3-sh" d={2.4} /><Blur id="f3-b1" d={1.2} />
      <radialGradient id="f3-pk" cx="36%" cy="26%" r="85%"><stop offset="0" stopColor="#ffb52e" /><stop offset=".35" stopColor="#f26a08" /><stop offset=".8" stopColor="#a8340a" /><stop offset="1" stopColor="#5c1604" /></radialGradient>
      <radialGradient id="f3-pk2" cx="42%" cy="30%" r="80%"><stop offset="0" stopColor="#ff9a2e" /><stop offset=".7" stopColor="#c4440b" /><stop offset="1" stopColor="#6b1c05" /></radialGradient>
      <radialGradient id="f3-fire" cx="50%" cy="55%" r="55%"><stop offset="0" stopColor="#fffbd0" /><stop offset=".45" stopColor="#ffd23f" /><stop offset="1" stopColor="#ff7a00" /></radialGradient>
      <linearGradient id="f3-stem" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#2f4a14" /><stop offset=".45" stopColor="#7aa22d" /><stop offset="1" stopColor="#2b4311" /></linearGradient>
    </defs>
    <Contact cx={50} cy={82} rx={42} ry={5} o={0.45} id="f3-sh" />
    <ellipse cx="30" cy="50" rx="26" ry="30" fill="url(#f3-pk2)" />
    <ellipse cx="70" cy="50" rx="26" ry="30" fill="url(#f3-pk2)" />
    <ellipse cx="50" cy="50" rx="24" ry="32" fill="url(#f3-pk)" />
    <path d="M50 18 Q44 50 50 82 M36 22 Q24 50 36 78 M64 22 Q76 50 64 78" stroke="#7a2306" strokeWidth="1.8" fill="none" opacity=".5" />
    <path d="M38 24 Q27 38 27 52" stroke="#fff" strokeOpacity=".4" strokeWidth="3" fill="none" strokeLinecap="round" />
    <path d="M46 18 Q47 5 57 1 Q62 0 61 6 Q55 10 55 18z" fill="url(#f3-stem)" />
    <path d="M60 8 q11 -4 13 5 q-7 -2 -8 4" fill="none" stroke="#7aa22d" strokeWidth="1.6" strokeLinecap="round" />
    <g className="fest-pumpkin-face">
      <g filter="url(#f3-b1)" opacity=".6"><path d="M30 40 l9 -3 l-2 12z M70 40 l-9 -3 l2 12z" fill="#ff9a1f" /></g>
      <path d="M30 40 l9 -3 l-2 12z M70 40 l-9 -3 l2 12z" fill="url(#f3-fire)" />
      <path d="M34 62 l6 -4 l4 6 l6 -6 l6 6 l4 -6 l6 4 q-4 12 -16 12 q-12 0 -16 -12z" fill="url(#f3-fire)" />
    </g>
  </svg>
);

export const Ghost = () => (
  <svg viewBox="0 0 56 70" className="fest-svg" focusable="false">
    <defs>
      <Blur id="f3-sh" d={2} />
      <radialGradient id="f3-gh" cx="35%" cy="22%" r="90%"><stop offset="0" stopColor="#ffffff" /><stop offset=".55" stopColor="#ece6ff" /><stop offset="1" stopColor="#a995e0" /></radialGradient>
    </defs>
    <Contact cx={28} cy={68} rx={17} ry={2.6} o={0.3} id="f3-sh" />
    <path d="M6 66 V28 Q6 4 28 4 Q50 4 50 28 V66 l-7 -6 l-7 6 l-8 -6 l-8 6 l-7 -6z" fill="url(#f3-gh)" />
    <ellipse cx="20" cy="28" rx="4.2" ry="5.8" fill="#1f1235" /><ellipse cx="36" cy="28" rx="4.2" ry="5.8" fill="#1f1235" />
    <ellipse cx="28" cy="42" rx="4.5" ry="6" fill="#1f1235" />
    <Spec cx={18} cy={13} rx={7} ry={3.4} rot={-25} o={0.8} />
  </svg>
);

export const Bat = () => (
  <svg viewBox="0 0 44 20" className="fest-svg" focusable="false">
    <defs>
      <linearGradient id="f3-bat" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#4a3a78" /><stop offset=".5" stopColor="#1f1235" /><stop offset="1" stopColor="#07030f" /></linearGradient>
    </defs>
    <g className="fest-flap" style={{ transformOrigin: "22px 10px" }}>
      <path d="M22 6 Q18 0 8 2 Q2 4 0 9 Q5 7 9 11 Q12 8 16 13 Q19 10 22 14 Q25 10 28 13 Q32 8 35 11 Q39 7 44 9 Q42 4 36 2 Q26 0 22 6z" fill="url(#f3-bat)" />
    </g>
    <circle cx="20.5" cy="8" r=".9" fill="#ff4466" /><circle cx="23.5" cy="8" r=".9" fill="#ff4466" />
  </svg>
);

export const Moon = () => (
  <svg viewBox="0 0 64 64" className="fest-svg" focusable="false">
    <defs>
      <radialGradient id="f3-mglow" cx="50%" cy="50%" r="50%"><stop offset=".55" stopColor="#fef9c3" stopOpacity=".55" /><stop offset="1" stopColor="#fef9c3" stopOpacity="0" /></radialGradient>
      <radialGradient id="f3-mface" cx="34%" cy="28%" r="85%"><stop offset="0" stopColor="#fffef2" /><stop offset=".55" stopColor="#f7e9a8" /><stop offset="1" stopColor="#bda45a" /></radialGradient>
      <radialGradient id="f3-cr" cx="60%" cy="65%" r="70%"><stop offset="0" stopColor="#d9c273" /><stop offset="1" stopColor="#b79c4a" /></radialGradient>
    </defs>
    <circle cx="32" cy="32" r="32" fill="url(#f3-mglow)" />
    <circle cx="32" cy="32" r="19" fill="url(#f3-mface)" />
    <circle cx="26" cy="27" r="4.2" fill="url(#f3-cr)" /><circle cx="38" cy="38" r="3.2" fill="url(#f3-cr)" /><circle cx="35" cy="24" r="2" fill="url(#f3-cr)" />
    <path d="M26 24.4 a4.2 4.2 0 0 1 4.2 2.6" stroke="#fff" strokeOpacity=".6" strokeWidth=".8" fill="none" />
  </svg>
);

/* ───────────────────────── CHRISTMAS ───────────────────────── */

const needleRow = (x, y, len, rot, key, dark) => (
  <g key={key} transform={`translate(${x} ${y}) rotate(${rot})`}>
    {Array.from({ length: 11 }, (_, i) => (
      <g key={i}>
        <path d={`M${i * len / 11} 0 L${i * len / 11 + 2.6} ${-14 + i * .5} L${i * len / 11 + 5} 0z`} fill={dark ? "url(#f3-pn1)" : "url(#f3-pn2)"} />
        <path d={`M${i * len / 11} 0 L${i * len / 11 + 2.6} ${15 - i * .5} L${i * len / 11 + 5} 0z`} fill={dark ? "url(#f3-pn2)" : "url(#f3-pn1)"} />
      </g>
    ))}
  </g>
);

const BULBS = [["#ff5a6e", "#9d0720"], ["#ffd86b", "#c07f0a"], ["#46dc92", "#07683a"], ["#62aaff", "#12409a"]];

// Thick pine garland along the top corner: needles, glass bulbs, baubles, berries, velvet bow.
export const XmasLights = () => {
  const bulbs = [[40, 36], [78, 44], [118, 44], [158, 36], [198, 26], [236, 20]];
  return (
    <svg viewBox="0 0 260 96" className="fest-svg" focusable="false">
      <defs>
        <Gold /><Blur id="f3-sh" d={2} /><Blur id="f3-lb" d={4} />
        <linearGradient id="f3-pn1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2f9e5a" /><stop offset="1" stopColor="#0d4a24" /></linearGradient>
        <linearGradient id="f3-pn2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1b7d41" /><stop offset="1" stopColor="#08331a" /></linearGradient>
        {BULBS.map(([a, b], i) => (
          <radialGradient key={i} id={`f3-bu${i}`} cx="35%" cy="30%" r="80%"><stop offset="0" stopColor="#fff" /><stop offset=".26" stopColor={a} /><stop offset="1" stopColor={b} /></radialGradient>
        ))}
        <radialGradient id="f3-bow" cx="40%" cy="30%" r="85%"><stop offset="0" stopColor="#ff6b70" /><stop offset=".55" stopColor="#b00a1e" /><stop offset="1" stopColor="#5e0912" /></radialGradient>
        <radialGradient id="f3-berry" cx="35%" cy="30%" r="75%"><stop offset="0" stopColor="#fff" /><stop offset=".22" stopColor="#ff6b6b" /><stop offset="1" stopColor="#7a0c14" /></radialGradient>
        <radialGradient id="f3-bau" cx="35%" cy="30%" r="75%"><stop offset="0" stopColor="#fff" /><stop offset=".22" stopColor="#ffd966" /><stop offset=".75" stopColor="#b7791f" /><stop offset="1" stopColor="#5d3a07" /></radialGradient>
        <radialGradient id="f3-cone" cx="40%" cy="30%" r="85%"><stop offset="0" stopColor="#c08a5a" /><stop offset="1" stopColor="#4a2a12" /></radialGradient>
      </defs>
      <path d="M0 16 C56 40 100 56 150 44 S226 22 260 26" fill="none" stroke="#041a0c" strokeWidth="13" strokeLinecap="round" opacity=".35" transform="translate(0 3)" />
      <path d="M0 16 C56 40 100 56 150 44 S226 22 260 26" fill="none" stroke="#0a3018" strokeWidth="11" strokeLinecap="round" />
      {[[6, 20, 14], [42, 36, 20], [82, 48, 10], [120, 52, -2], [158, 44, -14], [196, 34, -12], [232, 28, -8]].map(([x, y, r], i) => needleRow(x, y, 50, r, i, i % 2))}
      <path d="M2 14 C56 38 100 54 150 42 S226 20 260 24" fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth="2.4" strokeDasharray="7 10" strokeLinecap="round" />
      {/* snow dusting */}
      <path d="M30 28 q8 -4 14 0 M96 50 q8 -4 14 0 M170 36 q8 -4 14 0 M226 22 q8 -4 14 0" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" fill="none" opacity=".9" />
      {/* pine cones + berries */}
      {[[100, 60], [212, 34]].map(([x, y], i) => (
        <g key={i} transform={`translate(${x} ${y}) rotate(${i ? 18 : -12})`}>
          <ellipse rx="6" ry="9" fill="url(#f3-cone)" />
          {[-5, 0, 5].map((r) => <path key={r} d={`M-5 ${r} q5 4 10 0`} stroke="#2a1608" strokeOpacity=".5" strokeWidth="1" fill="none" />)}
        </g>
      ))}
      {[[134, 52], [140, 56], [137, 47]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="3.8" fill="url(#f3-berry)" />)}
      {/* hanging baubles — kept short so they don't reach the content */}
      {[[62, 50, "url(#f3-berry)"], [178, 42, "url(#f3-bau)"]].map(([x, y, f], i) => (
        <g key={i}><line x1={x} y1={y - 8} x2={x} y2={y} stroke="url(#f3-gold-h)" strokeWidth="1" /><circle cx={x} cy={y + 8} r="8.5" fill={f} /><rect x={x - 3} y={y - 1} width="6" height="3.4" rx="1" fill="url(#f3-gold)" /></g>
      ))}
      {/* glass bulbs with halos */}
      {bulbs.map(([x, y], i) => (
        <g key={i} className={`fest-bulb fest-bulb-${i % 4}`} transform={`translate(${x} ${y})`}>
          <circle cy="9" r="11" fill={BULBS[i % 4][0]} opacity=".4" filter="url(#f3-lb)" />
          <rect x="-2.2" y="-3" width="4.4" height="4.4" rx="1" fill="#1f3b2a" />
          <path d="M0 1 q-6 3.4 -5 9.4 q2.2 5 5 5 q2.8 0 5 -5 q1 -6 -5 -9.4z" fill={`url(#f3-bu${i % 4})`} />
          <ellipse cx="-1.8" cy="8" rx="1.2" ry="2.6" fill="#fff" opacity=".8" />
        </g>
      ))}
      {/* velvet bow at the corner */}
      <g transform="translate(24 24)">
        <path d="M0 0 C-18 -14 -28 6 -11 16 C-4 18 0 9 0 0z" fill="url(#f3-bow)" />
        <path d="M0 0 C18 -14 28 6 11 16 C4 18 0 9 0 0z" fill="url(#f3-bow)" />
        <path d="M0 2 C-5 16 -10 24 -14 32 L-7 28 L-3 36z M0 2 C5 16 10 24 14 32 L7 28 L3 36z" fill="#8f0f1b" />
        <circle r="6" fill="url(#f3-bow)" />
        <path d="M-13 -3 C-16 0 -13 7 -6 9" stroke="#ffb3ba" strokeWidth="1.4" fill="none" strokeLinecap="round" opacity=".75" />
      </g>
    </svg>
  );
};

const Gift = ({ x, y, w, h, c1, c2, rib }) => (
  <g transform={`translate(${x} ${y})`}>
    <rect width={w} height={h} rx="2.4" fill={`url(#${c1})`} />
    <rect width={w} height={h * .2} rx="2.4" fill={`url(#${c2})`} opacity=".5" />
    <rect x={w / 2 - 3.2} width="6.4" height={h} fill={rib} opacity=".95" />
    <rect y={h / 2 - 3.2} width={w} height="6.4" fill={rib} opacity=".95" />
    <path d={`M${w / 2} 0 C${w / 2 - 15} -13 ${w / 2 - 17} 2 ${w / 2} 0 C${w / 2 + 15} -13 ${w / 2 + 17} 2 ${w / 2} 0z`} fill={rib} />
    <circle cx={w / 2} cy="0" r="2.6" fill={rib} />
    <rect width={w} height={h} rx="2.4" fill="url(#f3-sheen)" />
  </g>
);

export const XmasTree = () => (
  <svg viewBox="0 0 150 190" className="fest-svg" focusable="false">
    <defs>
      <Gold /><Blur id="f3-sh" d={3} /><Blur id="f3-glow" d={6} />
      <linearGradient id="f3-t1" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#08381b" /><stop offset=".35" stopColor="#1fae6a" /><stop offset=".7" stopColor="#16803f" /><stop offset="1" stopColor="#062c14" /></linearGradient>
      <linearGradient id="f3-t2" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#0a4222" /><stop offset=".4" stopColor="#27c176" /><stop offset=".75" stopColor="#1b8a47" /><stop offset="1" stopColor="#073016" /></linearGradient>
      <radialGradient id="f3-bb-r" cx="35%" cy="30%" r="75%"><stop offset="0" stopColor="#fff" /><stop offset=".25" stopColor="#ff5d6c" /><stop offset="1" stopColor="#6d0a17" /></radialGradient>
      <radialGradient id="f3-bb-g" cx="35%" cy="30%" r="75%"><stop offset="0" stopColor="#fff" /><stop offset=".25" stopColor="#ffd966" /><stop offset="1" stopColor="#7a4a08" /></radialGradient>
      <radialGradient id="f3-bb-b" cx="35%" cy="30%" r="75%"><stop offset="0" stopColor="#fff" /><stop offset=".25" stopColor="#6ec1ff" /><stop offset="1" stopColor="#0b3a78" /></radialGradient>
      <linearGradient id="f3-gb-r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#d4162f" /><stop offset="1" stopColor="#8d0f1c" /></linearGradient>
      <linearGradient id="f3-gb-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#2a9d5c" /><stop offset="1" stopColor="#0c4a28" /></linearGradient>
      <linearGradient id="f3-sheen" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#fff" stopOpacity=".2" /><stop offset=".4" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".24" /></linearGradient>
    </defs>
    <Contact cx={75} cy={184} rx={62} ry={5} o={0.4} id="f3-sh" />
    <circle cx="75" cy="18" r="22" fill="#ffd34e" opacity=".6" filter="url(#f3-glow)" className="fest-glow" />
    <path d="M75 2 l5.4 11.8 l12.8 1.4 l-9.6 8.6 l2.8 12.6 l-11.4 -6.4 l-11.4 6.4 l2.8 -12.6 l-9.6 -8.6 l12.8 -1.4z" fill="url(#f3-gold)" className="fest-star" style={{ transformOrigin: "75px 20px" }} />
    <path d="M75 26 L48 74 h54z" fill="url(#f3-t1)" />
    <path d="M75 52 L36 112 h78z" fill="url(#f3-t2)" />
    <path d="M75 84 L22 156 h106z" fill="url(#f3-t1)" />
    <path d="M75 26 L58 54 L52 76 M75 52 L50 90 M75 84 L40 128" stroke="#fff" strokeOpacity=".16" strokeWidth="3.4" fill="none" strokeLinecap="round" />
    <path d="M75 26 L62 48 M75 52 L56 82 M75 84 L48 120" stroke="#052e14" strokeOpacity=".4" strokeWidth="1.2" fill="none" />
    <path d="M53 70 q8 -5 16 0 t16 0 t14 0 M42 108 q9 -6 18 0 t18 0 t18 0 t14 0 M28 152 q10 -6 20 0 t20 0 t20 0 t20 0" stroke="#fff" strokeOpacity=".92" strokeWidth="3.2" fill="none" strokeLinecap="round" />
    <path d="M50 66 Q75 82 100 66 M38 104 Q75 126 112 104 M26 148 Q75 176 124 148" fill="none" stroke="url(#f3-gold-h)" strokeWidth="1.3" />
    {[[60, 72, 0], [75, 77, 1], [90, 72, 2], [50, 110, 3], [64, 118, 0], [86, 118, 1], [100, 110, 2], [40, 154, 3], [58, 164, 0], [75, 168, 1], [92, 164, 2], [110, 154, 3]].map(([x, y, k], i) => (
      <g key={i} className={`fest-bulb fest-bulb-${k}`}>
        <circle cx={x} cy={y} r="7" fill={["#ffd98a", "#ff6b6b", "#8fd3ff", "#ffe9b8"][k]} opacity=".55" filter="url(#f3-glow)" />
        <circle cx={x} cy={y} r="2.6" fill={["#fff1b8", "#ff8d8d", "#b9e3ff", "#fff6d8"][k]} />
      </g>
    ))}
    {[[56, 88, "r"], [95, 94, "g"], [44, 128, "b"], [102, 132, "r"], [72, 134, "g"], [68, 58, "b"]].map(([x, y, c], i) => (
      <g key={i}><rect x={x - 1.8} y={y - 10} width="3.6" height="3.4" fill="url(#f3-gold)" /><circle cx={x} cy={y} r="6.4" fill={`url(#f3-bb-${c})`} /></g>
    ))}
    <rect x="66" y="156" width="18" height="14" fill="#5b3a1d" /><rect x="66" y="156" width="6" height="14" fill="#8a5a30" />
    <Gift x={14} y={158} w={30} h={26} c1="f3-gb-r" c2="f3-gb-g" rib="#f6d365" />
    <Gift x={104} y={164} w={28} h={20} c1="f3-gb-g" c2="f3-gb-r" rib="#f6d365" />
    <Gift x={48} y={170} w={26} h={14} c1="f3-gb-r" c2="f3-gb-g" rib="#eeeeee" />
  </svg>
);

const Cane = ({ x, y, r = 0 }) => (
  <g transform={`translate(${x} ${y}) rotate(${r})`}>
    <path d="M0 0 V-46 a9 9 0 0 1 18 0" fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" />
    <path d="M0 0 V-46 a9 9 0 0 1 18 0" fill="none" stroke="url(#f3-cane)" strokeWidth="7" strokeLinecap="round" strokeDasharray="5 5" />
    <path d="M-1.6 -4 V-44" stroke="#fff" strokeOpacity=".7" strokeWidth="1.6" strokeLinecap="round" />
  </g>
);

export const Snowman = () => (
  <svg viewBox="0 0 120 120" className="fest-svg fest-snowman" focusable="false">
    <defs>
      <Blur id="f3-sh" d={2.6} />
      <radialGradient id="f3-sn" cx="34%" cy="26%" r="90%"><stop offset="0" stopColor="#ffffff" /><stop offset=".6" stopColor="#e6f0fa" /><stop offset="1" stopColor="#9db8d6" /></radialGradient>
      <linearGradient id="f3-hat" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#111827" /><stop offset=".35" stopColor="#4b5563" /><stop offset="1" stopColor="#0b0f19" /></linearGradient>
      <linearGradient id="f3-scarf" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ff5a5f" /><stop offset="1" stopColor="#8f0f1b" /></linearGradient>
      <linearGradient id="f3-carrot" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#ffb347" /><stop offset="1" stopColor="#d9480f" /></linearGradient>
      <radialGradient id="f3-coal" cx="35%" cy="30%" r="75%"><stop offset="0" stopColor="#6b7280" /><stop offset="1" stopColor="#0b0f19" /></radialGradient>
      <linearGradient id="f3-cane" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ff4d57" /><stop offset="1" stopColor="#b3121f" /></linearGradient>
    </defs>
    <Contact cx={50} cy={116} rx={40} ry={4.4} o={0.35} id="f3-sh" />
    <circle cx="50" cy="86" r="29" fill="url(#f3-sn)" />
    <circle cx="50" cy="48" r="21" fill="url(#f3-sn)" />
    <path d="M22 76 l-16 -12 M78 76 l16 -12" stroke="#78350f" strokeWidth="2.8" strokeLinecap="round" />
    <rect x="32" y="20" width="36" height="7" rx="3.5" fill="url(#f3-hat)" />
    <rect x="38" y="2" width="24" height="20" rx="3" fill="url(#f3-hat)" />
    <rect x="38" y="13" width="24" height="4" fill="url(#f3-scarf)" />
    <circle cx="43" cy="44" r="2.6" fill="url(#f3-coal)" /><circle cx="57" cy="44" r="2.6" fill="url(#f3-coal)" />
    <path d="M50 49 l17 3.4 l-17 3.4z" fill="url(#f3-carrot)" />
    <path d="M30 64 q20 10 40 0 l2.4 8 q-22 10 -44 0z" fill="url(#f3-scarf)" />
    <path d="M62 70 q10 4 8 22 l-9 -2 q1 -10 -3 -17z" fill="url(#f3-scarf)" />
    <circle cx="50" cy="84" r="2.8" fill="url(#f3-coal)" /><circle cx="50" cy="96" r="2.8" fill="url(#f3-coal)" />
    <Spec cx={38} cy={40} rx={5} ry={2.6} rot={-35} o={0.7} />
    <Spec cx={32} cy={74} rx={7} ry={3.2} rot={-35} o={0.55} />
    <Cane x={96} y={116} r={-6} />
  </svg>
);

/* ───────────────────────── SIDE STRANDS ─────────────────────────
   Slim vertical strings that hang in the page gutters (left/right). */

export const SideStrand = ({ kind }) => {
  const n = 9;
  return (
    <svg viewBox="0 0 30 340" className="fest-svg" focusable="false">
      <defs>
        <Gold /><Blur id="f3-sh" d={2} /><Blur id="f3-sg" d={3.5} />
        {LANTERN_COLS.map(([a, b], i) => (<linearGradient key={i} id={`f3-fn${i}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".6" /><stop offset=".25" stopColor={a} /><stop offset="1" stopColor={b} /></linearGradient>))}
        <radialGradient id="f3-sm" cx="38%" cy="28%" r="85%"><stop offset="0" stopColor="#ffe27a" /><stop offset=".5" stopColor="#ffa000" /><stop offset="1" stopColor="#e06200" /></radialGradient>
        <radialGradient id="f3-sbell" cx="35%" cy="30%" r="85%"><stop offset="0" stopColor="#fff6c4" /><stop offset=".3" stopColor="#f5c542" /><stop offset=".75" stopColor="#b97a0c" /><stop offset="1" stopColor="#6b3f05" /></radialGradient>
        {BULBS.map(([a, b], i) => (
          <radialGradient key={i} id={`f3-sb${i}`} cx="35%" cy="30%" r="80%"><stop offset="0" stopColor="#fff" /><stop offset=".26" stopColor={a} /><stop offset="1" stopColor={b} /></radialGradient>
        ))}
        <radialGradient id="f3-orb" cx="38%" cy="30%" r="80%"><stop offset="0" stopColor="#fff7c2" /><stop offset=".4" stopColor="#ff9a1f" /><stop offset="1" stopColor="#8a3206" /></radialGradient>
      </defs>
      <line x1="15" y1="0" x2="15" y2="336" stroke={kind === "halloween" ? "#d9ccff" : "url(#f3-gold-h)"} strokeWidth="1.4" opacity={kind === "halloween" ? 0.7 : 1} />
      {Array.from({ length: n }, (_, i) => {
        const y = 22 + i * 35;
        if (kind === "diwali") {
          return i % 2 === 0 ? (
            <g key={i} transform={`translate(15 ${y}) scale(.5)`}>
              <circle cy="22" r="22" fill={LANTERN_COLS[(i / 2) % 4][0]} opacity=".45" filter="url(#f3-sg)" className="fest-glow" />
              <path d="M-5 -2 h10 l2 4 h-14z" fill="url(#f3-gold)" />
              <path d="M-7 2 L-11 14 L-7 25 h14 L11 14 L7 2z" fill={`url(#f3-fn${(i / 2) % 4})`} stroke="#ffd966" strokeWidth=".9" />
              <ellipse cy="14" rx="3.2" ry="6.4" fill="#fffbe0" opacity=".85" />
              <path d="M0 25 l-2.4 6 h4.8z" fill={LANTERN_COLS[(i / 2) % 4][0]} />
            </g>
          ) : (
            <g key={i} className="fest-star" transform={`translate(15 ${y})`}>
              <path d="M0 -7 L2 -2 L7 0 L2 2 L0 7 L-2 2 L-7 0 L-2 -2z" fill="url(#f3-gold)" />
              <circle r="1.3" fill="#fff" />
            </g>
          );
        }
        if (kind === "christmas") {
          return (
            <g key={i} className={`fest-bulb fest-bulb-${i % 4}`} transform={`translate(15 ${y})`}>
              <circle cy="4" r="12" fill={BULBS[i % 4][0]} opacity=".4" filter="url(#f3-sg)" />
              <rect x="-2.4" y="-6" width="4.8" height="4.4" rx="1" fill="#1f3b2a" />
              <path d="M0 -2 q-7 4 -6 11 q2.4 5.6 6 5.6 q3.6 0 6 -5.6 q1 -7 -6 -11z" fill={`url(#f3-sb${i % 4})`} />
              <ellipse cx="-2.2" cy="6" rx="1.3" ry="3" fill="#fff" opacity=".8" />
            </g>
          );
        }
        return i % 3 === 1 ? (
          <g key={i} className="fest-bulb" transform={`translate(15 ${y})`}>
            <circle cy="6" r="13" fill="#ff8a1f" opacity=".45" filter="url(#f3-sg)" />
            <rect x="-3" y="-4" width="6" height="4" rx="1" fill="#2a1d4a" />
            <ellipse cy="7" rx="8.4" ry="8" fill="url(#f3-orb)" />
            <path d="M-4 5 l3 -2 l1 4z M4 5 l-3 -2 l-1 4z" fill="#3b0d0d" opacity=".75" />
            <path d="M-4 10 q4 3 8 0" stroke="#3b0d0d" strokeOpacity=".7" strokeWidth="1.2" fill="none" />
          </g>
        ) : null;
      })}
      {kind === "diwali" && <><path d="M15 322 l-3 8 h6z" fill="url(#f3-gold)" /><circle cx="15" cy="334" r="3" fill="url(#f3-gold)" /></>}
    </svg>
  );
};

