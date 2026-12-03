/**
 * ui — the admin panel's own controls, used by every CMS editor panel so nothing looks different from the other pages:
 *   Mat        floating-label input / textarea (same markup as .mat on the other pages)
 *   Check      custom checkbox        Radio      custom radio
 *   Tabs       underlined tab bar      Mini      small 3D button
 *   Group      collapsible group       Block     titled always-open block (header / hero / footer sections of the tools panel)
 *   useConfirm()  → { ask(options) → Promise<boolean>, dialog }   replaces window.confirm with the app's ConfirmDialog
 *   Select     the app's CustomDropdown
 */
import React, { useCallback, useRef, useState } from "react";
import Button3D from "../../components/Button3D";
import { useTabLiquid } from "../../hooks/useTabLiquid";
import ConfirmDialog from "../../components/ConfirmDialog";
import CustomDropdown from "../../components/CustomDropdown";

export const Mat = React.forwardRef(function Mat({ label, textarea, rows = 3, className = "", wrap = "", ...rest }, ref) {
  const Tag = textarea ? "textarea" : "input";
  return (
    <div className={`mat cms-mat${textarea ? " cms-mat-area" : ""} ${wrap}`}>
      <Tag ref={ref} className={`mat-input ${className}`} placeholder=" " {...(textarea ? { rows } : {})} {...rest} data-no-guard="1" />
      <label className="mat-label">{label}</label>
      <span className="mat-bar" />
    </div>
  );
});

export function Check({ checked, onChange, disabled, children, className = "" }) {
  return (
    <label className={`cms-chk${disabled ? " is-disabled" : ""} ${className}`}>
      <input type="checkbox" checked={!!checked} disabled={disabled} onChange={onChange} />
      <i aria-hidden="true"><svg viewBox="0 0 16 16"><path d="M3.5 8.5l3 3 6-7" /></svg></i>
      <span>{children}</span>
    </label>
  );
}

export function Radio({ checked, onChange, name, children, extra, className = "" }) {
  return (
    <label className={`cms-rad${checked ? " on" : ""} ${className}`}>
      <input type="radio" name={name} checked={!!checked} onChange={onChange} />
      <i aria-hidden="true" />
      <span>{children}</span>
      {extra}
    </label>
  );
}

/** the admin's liquid pill switch (.app-tab-pills) — items = [[key, label], …] */
export function Pills({ items, value, onChange, className = "", label }) {
  const { containerRef, thumbStyle } = useTabLiquid(value);
  return (
    <div className={`app-tab-pills cms-pills ${className}`} ref={containerRef} role="tablist" aria-label={label}>
      <span className="app-tab-pill-liquid" style={thumbStyle} />
      {items.map(([k, l]) => <button type="button" role="tab" aria-selected={value === k} key={k} className={`app-tab-pill${value === k ? " active" : ""}`} onClick={() => onChange(k)}>{l}</button>)}
    </div>
  );
}

/** tools-panel tabs */
export function Tabs({ tabs, value, onChange, className = "" }) {
  return <Pills items={tabs} value={value} onChange={onChange} className={`cms-tabbar ${className}`} />;
}

/** collapsible group in the tools panel (Header · Hero · Footer …). `sub` = the smaller, nested look. */
export function Group({ title, hint, open, onToggle, sub, children }) {
  return (
    <section className={`cms-grp${sub ? " sub" : ""}${open ? " open" : ""}`}>
      <button type="button" className="cms-grp-head" aria-expanded={!!open} onClick={onToggle}>
        <span className="cms-grp-title"><b>{title}</b>{hint && !sub ? <small>{hint}</small> : null}</span>
        <i className="cms-grp-chev" aria-hidden="true" />
      </button>
      <div className="cms-grp-wrap" aria-hidden={!open}>
        <div className="cms-grp-inner"><div className="cms-grp-body">{children}</div></div>
      </div>
    </section>
  );
}

/** titled block that is always open — keeps related controls of a tab together (Layout, Design, Settings …) */
export function Block({ title, hint, children }) {
  return (
    <section className="cms-blk">
      <div className="cms-blk-head"><h4>{title}</h4>{hint ? <small>{hint}</small> : null}</div>
      <div className="cms-blk-body">{children}</div>
    </section>
  );
}

/** small 3D button — the app's Button3D at a compact size */
export function Mini({ variant = "cancel", className = "", ...rest }) {
  return <Button3D variant={variant} className={`cms-mini3d ${className}`} {...rest} />;
}

export function Select({ value, onChange, options, label, placeholder = null }) {
  return <CustomDropdown value={value} onChange={onChange} options={options} label={label} placeholder={placeholder} />;
}

/** const { ask, dialog } = useConfirm();  if (await ask({ title, message, confirmLabel })) …   — render {dialog} once */
export function useConfirm() {
  const [st, setSt] = useState(null);
  const res = useRef(null);
  const ask = useCallback((o) => new Promise((resolve) => { res.current = resolve; setSt(o); }), []);
  const done = (ok) => { const r = res.current; res.current = null; setSt(null); r && r(ok); };
  const dialog = st ? <ConfirmDialog open title={st.title || "Are you sure?"} message={st.message} confirmLabel={st.confirmLabel || "Confirm"} cancelLabel={st.cancelLabel || "Cancel"} onConfirm={() => done(true)} onCancel={() => done(false)} /> : null;
  return { ask, dialog };
}

/** uploaded pictures are saved with the public site address; while developing that address may not resolve, so show them from the API server */
import api from "../../api";
export const assetSrc = (u) => {
  const v = String(u || ""), b = String(api.defaults.baseURL || "");
  const m = /^https?:\/\/[^/]+(\/CMS\/assets\/img_[a-f0-9]+)/.exec(v);
  return m && /^https?:\/\//.test(b) ? b.replace(/\/$/, "") + m[1] : v;
};

/** plain "<" back button — same as the dish / ingredient details pages */
export function BackBtn({ onClick, title = "Back" }) {
  return <button type="button" className="cms-back" onClick={onClick} aria-label={title} data-bs-toggle="tooltip" data-bs-placement="bottom" data-bs-title={title} />;
}
