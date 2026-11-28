/**
 * DeviceFrame — shows its children (an <iframe class="dev-iframe">) inside a realistic device and scales the whole
 * device down to fit the space it is given:
 *   laptop  MacBook-style lid + base, 1440×900 screen
 *   tablet  iPad-style, 820×1180 screen
 *   mobile  iPhone 16 Pro Max-style (titanium frame, Dynamic Island, status bar, home indicator), 440×950 screen
 * The page inside renders at the device's real CSS width, so responsive layouts behave exactly as on the device.
 * DeviceToggle = the icon-only switch (laptop / tablet / mobile).
 */
import React, { useLayoutEffect, useRef, useState } from "react";

export const DEVICES = ["laptop", "tablet", "mobile"];
const SPEC = { laptop: { w: 1492, h: 972 }, tablet: { w: 868, h: 1228 }, mobile: { w: 490, h: 1000 } };

const Icon = ({ d }) => <span className="dev-ico" dangerouslySetInnerHTML={{ __html: d }} />;
const ICONS = {
  laptop: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="5" width="16" height="11" rx="1.6"/><path d="M2 19h20"/></svg>',
  tablet: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="2.5" width="14" height="19" rx="2.4"/><path d="M11 18.5h2"/></svg>',
  mobile: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="2.5" width="10" height="19" rx="2.6"/><path d="M10.5 5.2h3"/></svg>',
};
const LABEL = { laptop: "Laptop", tablet: "Tablet", mobile: "Mobile (iPhone 16 Pro Max)" };

export function DeviceToggle({ value, onChange }) {
  return (
    <div className="cms-seg cms-seg-icons" role="group" aria-label="Preview device">
      {DEVICES.map((d) => (
        <button type="button" key={d} className={value === d ? "on" : ""} aria-label={LABEL[d]} aria-pressed={value === d} onClick={() => onChange(d)} data-bs-toggle="tooltip" data-bs-placement="bottom" data-bs-title={LABEL[d]}>
          <Icon d={ICONS[d]} />
        </button>
      ))}
    </div>
  );
}

const StatusBar = () => (
  <div className="dev-status">
    <b>9:41</b>
    <span className="dev-island"><i /></span>
    <span className="dev-sicons">
      <svg width="18" height="12" viewBox="0 0 18 12"><rect x="0" y="8" width="3" height="4" rx="1"/><rect x="5" y="5.5" width="3" height="6.5" rx="1"/><rect x="10" y="3" width="3" height="9" rx="1"/><rect x="15" y="0" width="3" height="12" rx="1"/></svg>
      <svg width="17" height="12" viewBox="0 0 17 12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M1.5 4.2a10 10 0 0 1 14 0"/><path d="M4 7a6.4 6.4 0 0 1 9 0"/><circle cx="8.5" cy="10" r="1.1" fill="currentColor" stroke="none"/></svg>
      <span className="dev-batt"><i /></span>
    </span>
  </div>
);

export function DeviceFrame({ device = "laptop", children }) {
  const box = useRef(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    measure();
    if (typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  if (device === "plain") return <div className="dev-area"><div className="dev-plain"><div className="dev-content">{children}</div></div></div>;
  const s = SPEC[device] || SPEC.laptop;
  const scale = size.w ? Math.max(0.12, Math.min((size.w - 24) / s.w, (size.h - 16) / s.h, 1)) : 0.01;

  // one fixed DOM shape for every device (only CSS changes) so the iframe is never remounted when switching device
  const body = (
    <div className="dev-shell">
      <span className="dev-cam" />
      <span className="dev-btn l1" /><span className="dev-btn l2" /><span className="dev-btn l3" /><span className="dev-btn r1" />
      <div className="dev-bezel"><div className="dev-screen"><StatusBar /><div className="dev-content">{children}</div><span className="dev-home" /></div></div>
    </div>
  );
  return (
    <div className="dev-area" ref={box}>
      <div className="dev-scaler" style={{ width: s.w * scale, height: s.h * scale }}>
        <div className={`dev dev-${device}`} style={{ width: s.w, height: s.h, transform: `scale(${scale})` }}>{body}<div className="dev-base"><span /></div></div>
      </div>
    </div>
  );
}
