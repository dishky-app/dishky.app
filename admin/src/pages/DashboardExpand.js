/**
 * DashboardExpand.js — Dishky Admin Panel
 * The "expand" view of every Dashboard chart / card (class prefix `dx-expand`).
 *   useExpand()   → { expanded, leaving, focus, bodyRef, open(key, event, focus?), close(), reset() }  state + animation timing
 *                   `focus` = { id, label, ... } the data point that was clicked: the expanded chart shows just that data
 *   ExpandCtx     → gives <ChartExpand/> the close handler, the closing flag, where the opening card sits and the focus
 *   useFocus()    → the focus + setFocus inside an expanded view (pick another point, or null = show everything)
 *   <ExpandBtn/>  → the small icon button in a card header
 *   <ChartExpand/>→ the panel: it covers only the dashboard body (header + filter bar stay visible). It opens from the
 *                   clicked card's footprint and shrinks back into it on close. `bare` = chart only (no brief / table).
 */
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import PageLoader from "../components/PageLoader";

const EXIT_MS = 260; // keep in step with `dx-expand-out` in SalesDashboard.css

export const ExpandCtx = createContext({ close: () => {}, leaving: false, origin: null, focus: null, setFocus: () => {} });
export const useFocus = () => { const { focus, setFocus } = useContext(ExpandCtx); return [focus, setFocus]; };
/** The rows of a chart narrowed to the clicked data point. `idOf(row)` is the same id the click handler put in `focus.id`. */
export const pickFocus = (rows, focus, idOf) => (focus && focus.id != null ? rows.filter((r) => String(idOf(r)) === String(focus.id)) : rows);

export function useExpand() {
  const [expanded, setExpanded] = useState(null);
  const [leaving, setLeaving] = useState(false);
  const [origin, setOrigin] = useState(null); // { t, r, b, l } px insets of the clicked card inside the dashboard body
  const [focus, setFocus] = useState(null); // the clicked data point (or null = the whole chart)
  const bodyRef = useRef(null);
  const timer = useRef(null);

  const clear = () => { if (timer.current) { clearTimeout(timer.current); timer.current = null; } };
  const open = useCallback((key, e, pick) => {
    clear();
    let o = null;
    const body = bodyRef.current;
    const card = e && e.currentTarget && e.currentTarget.closest ? e.currentTarget.closest("[data-dx-card], .chart-card, .dx-card") : null;
    if (body && card) {
      const b = body.getBoundingClientRect(), c = card.getBoundingClientRect();
      o = { t: Math.max(0, c.top - b.top), l: Math.max(0, c.left - b.left), r: Math.max(0, b.right - c.right), b: Math.max(0, b.bottom - c.bottom) };
    }
    setOrigin(o); setLeaving(false); setFocus(pick && pick.id != null ? pick : null); setExpanded(key);
  }, []);
  const close = useCallback(() => {
    if (timer.current) return;
    setLeaving(true);
    timer.current = setTimeout(() => { timer.current = null; setExpanded(null); setLeaving(false); setFocus(null); }, EXIT_MS);
  }, []);
  const reset = useCallback(() => { clear(); setLeaving(false); setExpanded(null); setFocus(null); }, []);
  useEffect(() => clear, []);
  return { expanded, leaving, origin, focus, setFocus, bodyRef, open, close, reset };
}

export const ExpandBtn = ({ onClick, label }) => (
  <button type="button" className="dx-expand-btn" aria-label={`Expand ${label}`} onClick={(e) => { e.stopPropagation(); onClick(e); }}
    data-bs-toggle="tooltip" data-bs-placement="top" data-bs-title="Expand">
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="15 3 21 3 21 9" /><polyline points="9 21 3 21 3 15" /><line x1="21" y1="3" x2="14" y2="10" /><line x1="3" y1="21" x2="10" y2="14" />
    </svg>
  </button>
);

/* Loader shown inside a chart area while its data is being fetched. */
export const ChartLoader = () => (
  <div className="dx-loader" role="status" aria-label="Loading"><PageLoader block label="Loading…" /></div>
);
/* true while the insights data (closings, memos, tickets) is being fetched */
export const DxLoadCtx = React.createContext(false);
/* true until `ready` turns true, or until `ms` has passed (so a genuinely empty chart still says "no data") */
export function useLoadGrace(ready, ms = 3000) {
  const [waited, setWaited] = React.useState(false);
  React.useEffect(() => { const t = setTimeout(() => setWaited(true), ms); return () => clearTimeout(t); }, [ms]);
  return !ready && !waited;
}

export const NoData = ({ message = "No data available" }) => (
  <div style={{ height: "100%", minHeight: 80, display: "flex", alignItems: "center", justifyContent: "center", color: "#aaa", fontWeight: 500, fontSize: 13 }}>{message}</div>
);

export const ColorDot = ({ color, children }) => <span className="dx-expand-name"><i style={{ background: color }} />{children}</span>;
export const Pill = ({ color, children }) => <span className="dx-expand-pill" style={{ background: `${color}22`, color }}>{children}</span>;

const ShrinkIcon = () => (
  <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polyline points="4 14 10 14 10 20" /><polyline points="20 10 14 10 14 4" /><line x1="14" y1="10" x2="21" y2="3" /><line x1="3" y1="21" x2="10" y2="14" />
  </svg>
);
const TableIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="4" width="18" height="16" rx="2" /><line x1="3" y1="10" x2="21" y2="10" /><line x1="3" y1="15" x2="21" y2="15" /><line x1="9" y1="10" x2="9" y2="20" />
  </svg>
);

/**
 * stats   = [[label, value, tone?, sub?]]   (tone: "good" | "bad")
 * columns = [{ label, num?, render(row, index) }]
 * The detailed breakdown table opens as a popup over the chart (table icon beside the shrink button).
 * When a data point was clicked (`focus`), a chip names it; "Show all" returns to the whole chart. `focusAction` = { label, onClick } adds a shortcut next to the chip.
 */
export const ChartExpand = ({ title, subtitle, legend = [], stats = [], columns = [], rows = [], chartHeight = 380, bare = false, focusAction = null, children }) => {
  const { close, leaving, origin, focus, setFocus } = useContext(ExpandCtx);
  const [showTable, setShowTable] = useState(false);
  useEffect(() => {
    const onKey = (e) => { if (e.key !== "Escape") return; if (showTable) setShowTable(false); else close(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close, showTable]);
  const o = origin || { t: 14, r: 14, b: 14, l: 14 };
  const vars = { "--dx-t": `${o.t}px`, "--dx-r": `${o.r}px`, "--dx-b": `${o.b}px`, "--dx-l": `${o.l}px` };
  const hasTable = !bare && columns.length > 0;
  return (
    <div className={`dx-expand${leaving ? " dx-expand-leave" : ""}`} style={vars} role="dialog" aria-label={title}>
      <div className="dx-expand-head">
        <div className="dx-expand-title"><h3>{title}</h3>{subtitle && <span>{subtitle}</span>}</div>
        <div className="dx-expand-tools">
          {hasTable && (
            <button type="button" className="dx-expand-btn" aria-label="Detailed breakdown" title="Detailed breakdown" onClick={() => setShowTable(true)}><TableIcon /></button>
          )}
          <button type="button" className="dx-expand-close" aria-label="Shrink" title="Shrink" onClick={close}><ShrinkIcon /></button>
        </div>
      </div>
      {focus && (
        <div className="dx-focus">
          <span>Showing <b>{focus.label || focus.id}</b></span>
          {focusAction && <button type="button" onClick={focusAction.onClick}>{focusAction.label}</button>}
          <button type="button" onClick={() => setFocus(null)}>Show all</button>
        </div>
      )}
      <div className="dx-expand-body">
        {bare ? (
          <div className="dx-expand-chart dx-expand-chart-bare">
            {legend.length > 0 && <div className="dx-expand-legend">{legend.map(([l, c]) => <span key={l}><i style={{ background: c }} />{l}</span>)}</div>}
            <div className="dx-expand-chart-fill">{children}</div>
          </div>
        ) : (
          <div className="dx-expand-top">
            <div className="dx-expand-chart" style={{ minHeight: chartHeight }}>
              {legend.length > 0 && <div className="dx-expand-legend">{legend.map(([l, c]) => <span key={l}><i style={{ background: c }} />{l}</span>)}</div>}
              <div className="dx-expand-chart-fill">{children}</div>
            </div>
            <div className="dx-expand-brief">
              <h5>Brief</h5>
              <div className="dx-expand-stats">
                {stats.map(([l, v, tone, sub], i) => (
                  <div className="dx-expand-stat" key={l} style={{ "--i": i }}>
                    <span>{l}</span><b className={tone ? `dx-${tone}` : ""}>{v}</b>{sub ? <small>{sub}</small> : null}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
      {showTable && hasTable && (
        <div className="dx-pop" onClick={() => setShowTable(false)}>
          <div className="dx-pop-card" role="dialog" aria-label="Detailed breakdown" onClick={(e) => e.stopPropagation()}>
            <div className="dx-pop-head">
              <h5>Detailed breakdown{focus ? <em> · {focus.label || focus.id}</em> : null}</h5>
              <button type="button" className="dx-pop-x" aria-label="Close breakdown" onClick={() => setShowTable(false)}>
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><line x1="5" y1="5" x2="19" y2="19" /><line x1="19" y1="5" x2="5" y2="19" /></svg>
              </button>
            </div>
            {rows.length === 0 ? <NoData message="No data for this selection" /> : (
              <div className="dx-expand-tablewrap">
                <table className="dx-expand-table">
                  <thead><tr>{columns.map((c) => <th key={c.label} className={c.num ? "dx-num" : ""}>{c.label}</th>)}</tr></thead>
                  <tbody>{rows.map((r, i) => <tr key={i}>{columns.map((c) => <td key={c.label} className={c.num ? "dx-num" : ""}>{c.render(r, i)}</td>)}</tr>)}</tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
