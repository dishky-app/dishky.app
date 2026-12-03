/**
 * DashboardInsights.js — Dishky Admin Panel
 * Data + small cards for the Sales tab of the Dashboard (class prefix `dx-`):
 *   useDashboardData(from, to)  → closings (cash / UPI / card split, shortage, EB, gas), memos, tickets and the
 *                                  cost of goods (inventory ledger) for the selected dates
 *   <DxTip>                     → custom hover tooltip (no bootstrap)
 *   <ClosingCard/> <MemosCard/> <TicketsCard/>
 * MemosCard / TicketsCard show a status donut, priority + category bars and a per-day chart above the list.
 * Everything follows the Dashboard's From / To dates. When the filter is exactly "today" the closing card shows
 * YESTERDAY's closing instead (today's is normally not filled in until the end of the day).
 */
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, ReferenceLine } from "recharts";
import api from "../api";
import socket from "../socket";
import { useVenue } from "../context/VenueContext";
import { toLocalISO, todayStr } from "../utils/dateRangeUtils";
import { fmtDate } from "../utils/dateUtils";
import { ChartExpand, ExpandBtn, NoData, Pill, ChartLoader, DxLoadCtx, useFocus } from "./DashboardExpand";

const r2 = (v) => Math.round((Number(v) + Number.EPSILON) * 100) / 100;
const inr = (v) => `₹${Number(v || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const startOf = (s) => new Date(`${s}T00:00:00`);
const endOf = (s) => new Date(`${s}T23:59:59.999`);
const MAX_DAYS = 399; // the cost report is limited to 400 days

export const yesterdayStr = () => { const d = new Date(); d.setDate(d.getDate() - 1); return toLocalISO(d); };

/* ── data ─────────────────────────────────────────────────────────── */
export function useDashboardData(fromDate, toDate) {
  const { venueParam, venueId } = useVenue();
  const [state, setState] = useState({ closings: null, opsClosings: null, openings: null, waste: null, memos: null, tickets: null, cost: null, costNote: "", loading: true });
  const seq = useRef(0);
  const [tick, setTick] = useState(0); // bumped by a real-time waste change to refetch
  const isToday = fromDate === todayStr() && toDate === todayStr();
  const opsDay = yesterdayStr();

  useEffect(() => {
    const mine = ++seq.current;
    setState((st) => (st.loading ? st : { ...st, loading: true }));
    const t = setTimeout(async () => {
      const vp = venueParam();
      const ok = (p) => p.then((r) => r.data).catch(() => null);
      let from = startOf(fromDate); const to = endOf(toDate);
      let costNote = "";
      const minFrom = new Date(+to - MAX_DAYS * 864e5);
      if (from < minFrom) { from = minFrom; costNote = "Cost covers the last 400 days only."; }
      const [closings, opsClosings, openings, waste, memos, tickets, cost] = await Promise.all([
        ok(api.get("/closing", { params: { ...vp, from: fromDate, to: toDate } })),
        isToday ? ok(api.get("/closing", { params: { ...vp, from: opsDay, to: opsDay } })) : Promise.resolve(null),
        ok(api.get("/opening", { params: { ...vp, from: fromDate, to: toDate } })),
        ok(api.get("/waste/summary", { params: { ...vp, from: fromDate, to: toDate } })),
        ok(api.get("/memos", { params: { fromDate, toDate } })),
        ok(api.get("/support/tickets", { params: { limit: 100, sort: "createdAt", dir: "desc" } })),
        ok(api.get("/automation/consumption", { params: { ...vp, from: from.toISOString(), to: to.toISOString() } })),
      ]);
      if (mine !== seq.current) return;
      setState({ closings, opsClosings, openings, waste, memos, tickets: tickets && Array.isArray(tickets.rows) ? tickets.rows : null, cost: cost && cost.totals ? cost : null, costNote, loading: false });
    }, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fromDate, toDate, venueId, tick]);

  // real time: a waste entry logged / approved anywhere refreshes the waste card
  useEffect(() => {
    let t = null;
    const onChange = (e) => { if (e && e.resource === "waste") { clearTimeout(t); t = setTimeout(() => setTick((n) => n + 1), 500); } };
    socket.on("data-change", onChange);
    return () => { clearTimeout(t); socket.off("data-change", onChange); };
  }, []);

  return { ...state, isToday, opsDay };
}

/** Cash / UPI / card / other collected over a list of closing checklists. */
export function sumTally(closings) {
  const t = { cash: 0, upi: 0, card: 0, other: 0, pos: 0, days: 0 };
  (closings || []).forEach((c) => {
    const x = c.tally || {};
    t.cash += Number(x.cash) || 0; t.upi += Number(x.upi) || 0; t.card += Number(x.card) || 0; t.other += Number(x.other) || 0; t.pos += Number(x.systemSales) || 0; t.days += 1;
  });
  Object.keys(t).forEach((k) => { t[k] = r2(t[k]); });
  t.collected = r2(t.cash + t.upi + t.card + t.other);
  return t;
}

/* ── tooltip ──────────────────────────────────────────────────────── */
export function DxTip({ tip, children, className = "" }) {
  const hostRef = useRef(null);
  const tipRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [style, setStyle] = useState({ left: 0, top: 0, visibility: "hidden" });

  // The tip is drawn in a portal at fixed coordinates, so cards that scroll or clip their content never cut it off.
  useLayoutEffect(() => {
    if (!open || !hostRef.current || !tipRef.current) return;
    const h = hostRef.current.getBoundingClientRect();
    const t = tipRef.current.getBoundingClientRect();
    const vw = window.innerWidth, vh = window.innerHeight;
    const left = Math.max(8, Math.min(h.left + h.width / 2 - t.width / 2, vw - t.width - 8));
    let top = h.bottom + 8;
    if (top + t.height > vh - 8) top = Math.max(8, h.top - t.height - 8);
    setStyle({ left, top, visibility: "visible" });
  }, [open, tip]);

  useEffect(() => {
    if (!open) return undefined;
    const close = () => setOpen(false);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => { window.removeEventListener("scroll", close, true); window.removeEventListener("resize", close); };
  }, [open]);

  const show = () => { setStyle({ left: 0, top: 0, visibility: "hidden" }); setOpen(true); };
  return (
    <div ref={hostRef} className={`dx-tip-host ${className}`.trim()} tabIndex={0}
      onMouseEnter={show} onMouseLeave={() => setOpen(false)} onFocus={show} onBlur={() => setOpen(false)}>
      {children}
      {open && createPortal(<div ref={tipRef} className="dx-tip" role="tooltip" style={style}>{tip}</div>, document.body)}
    </div>
  );
}

/* last known pointer position, so chart tooltips can follow the mouse without being clipped by the chart card */
const pointer = { x: 0, y: 0 };
if (typeof window !== "undefined") window.addEventListener("mousemove", (e) => { pointer.x = e.clientX; pointer.y = e.clientY; }, { passive: true });

/** Wrap a recharts tooltip's content: it is drawn in <body> next to the pointer, so no card can cut it off. */
export function ChartTip({ active, children }) {
  const ref = useRef(null);
  const [pos, setPos] = useState({ left: -9999, top: -9999 });
  useLayoutEffect(() => {
    if (!active) return undefined;
    const place = () => {
      const t = ref.current && ref.current.getBoundingClientRect();
      if (!t) return;
      const vw = window.innerWidth, vh = window.innerHeight;
      let left = pointer.x + 16, top = pointer.y + 16;
      if (left + t.width > vw - 8) left = Math.max(8, pointer.x - t.width - 16);
      if (top + t.height > vh - 8) top = Math.max(8, pointer.y - t.height - 16);
      setPos((p) => (p.left === left && p.top === top ? p : { left, top }));
    };
    place();
    window.addEventListener("mousemove", place, { passive: true });
    return () => window.removeEventListener("mousemove", place);
  });
  if (!active) return null;
  return createPortal(<div ref={ref} className="dx-tip-float" style={pos}>{children}</div>, document.body);
}

/** Same look as DxTip, for chart tooltips drawn by recharts.  rows: [label, value, tone?]  (tone: "good" | "bad") */
export function TipBox({ title, subtitle, rows = [], foot, accent }) {
  return (
    <div className="dx-tip dx-tip-static" role="tooltip">
      {title && <div className="dx-tip-head">{accent && <i style={{ background: accent }} />}<span>{title}</span></div>}
      {subtitle && <div className="dx-tip-sub">{subtitle}</div>}
      {rows.map(([l, v, tone], i) => (<div key={i} className="dx-tip-row"><span>{l}</span><b className={tone === "good" ? "dx-good" : tone === "bad" ? "dx-bad" : ""}>{v}</b></div>))}
      {foot && <div className="dx-tip-foot">{foot}</div>}
    </div>
  );
}

export function SalesSplitTip({ closings, loading }) {
  const t = sumTally(closings);
  if (loading) return <div className="dx-tip-title">Collected by mode</div>;
  if (!t.days) return (<><div className="dx-tip-title">Collected by mode</div><div className="dx-tip-empty">No daily closing recorded for these dates, so the cash / GPay / card split is not available.</div></>);
  return (
    <>
      <div className="dx-tip-title">Collected by mode</div>
      <div className="dx-tip-row"><span>Cash</span><b>{inr(t.cash)}</b></div>
      <div className="dx-tip-row"><span>GPay / UPI</span><b>{inr(t.upi)}</b></div>
      <div className="dx-tip-row"><span>Card</span><b>{inr(t.card)}</b></div>
      {t.other > 0 && <div className="dx-tip-row"><span>Other</span><b>{inr(t.other)}</b></div>}
      <div className="dx-tip-row dx-tip-total"><span>Total collected</span><b>{inr(t.collected)}</b></div>
      <div className="dx-tip-foot">From {t.days} daily closing{t.days > 1 ? "s" : ""}</div>
    </>
  );
}

/* ── profit ───────────────────────────────────────────────────────── */
export function profitOf(totalSales, cost) {
  if (!cost || !cost.totals) return null;
  const goods = r2((cost.totals.orderCost || 0) + (cost.totals.wasteCost || 0));
  const profit = r2(totalSales - goods);
  const margin = totalSales > 0 ? r2((profit / totalSales) * 100) : 0;
  return { goods, profit, margin };
}

/* ── cards ────────────────────────────────────────────────────────── */
const periodText = (from, to) => (from === to ? fmtDate(from) : `${fmtDate(from)} – ${fmtDate(to)}`);
const Card = ({ title, badge, period, onClick, onExpand, children }) => (
  <section className={`dx-card${onClick ? " dx-card-link" : ""}`} onClick={onClick}>
    <header className="dx-card-head"><h4>{title}</h4><div className="dx-head-right">{period && <span className="dx-period">{period}</span>}{badge && <span className="dx-badge">{badge}</span>}{onExpand && <ExpandBtn label={title} onClick={onExpand} />}</div></header>
    <div className="dx-card-body">{children}</div>
  </section>
);
const Stat = ({ label, value, tone, sub }) => (
  <div className="dx-stat"><span>{label}</span><b className={tone ? `dx-${tone}` : ""}>{value}</b>{sub && <small>{sub}</small>}</div>
);

export function ClosingCard({ closings, isToday, opsDay, fromDate, toDate, navigate, onExpand }) {
  const loading = React.useContext(DxLoadCtx);
  const rows = useMemo(() => [...(closings || [])].sort((a, b) => String(a.date).localeCompare(String(b.date))), [closings]);
  const latest = rows[rows.length - 1];
  const sum = (fn) => r2(rows.reduce((t, c) => t + fn(c), 0));
  const shortage = sum((c) => Math.max(0, -(Number(c.cash?.variance) || 0)));
  const tallyShort = sum((c) => Math.max(0, -(Number(c.tally?.difference) || 0)));
  const ebUsed = sum((c) => (c.electricity || []).reduce((t, m) => t + (Number(m.consumption) || 0), 0));
  const label = isToday ? `Yesterday · ${fmtDate(opsDay)}` : periodText(fromDate, toDate);
  return (
    <Card title={isToday ? "Yesterday's closing" : "Closing summary"} badge={label} onClick={() => navigate("/daily-closing")} onExpand={onExpand}>
      {loading ? <ChartLoader /> : closings === null ? <div className="dx-empty">Closing data is not available.</div> : !rows.length ? <div className="dx-empty">No daily closing recorded {isToday ? "yesterday" : "for these dates"}.</div> : (
        <>
          <div className="dx-stats">
            <Stat label="Money shortage" value={inr(shortage)} tone={shortage ? "bad" : "good"} sub={tallyShort ? `Tally short ${inr(tallyShort)}` : "Cash counted vs expected"} />
            <Stat label="Electricity" value={`${ebUsed} units`} sub={latest && (latest.electricity || []).length ? (latest.electricity || []).slice(0, 2).map((m) => `${m.label || "EB"}: ${m.reading ?? "—"}`).join(" · ") : "No reading"} />
            <Stat label="Gas left" value={`${sum(() => 0) + r2((latest?.cylinders || []).reduce((t, c) => t + (Number(c.remainingKg) || 0), 0))} kg`} sub={(latest?.cylinders || []).slice(0, 2).map((c) => `${c.label || "Cyl."}: ${c.remainingKg}kg`).join(" · ") || "No reading"} />
          </div>
          <ChecklistInsights kind="closing" docs={closings} navigate={navigate} onExpand={onExpand} />
          <div className="dx-table-wrap">
            <table className="dx-table">
              <thead><tr><th>Date</th><th>Closed by</th><th className="dx-num">EB units</th><th className="dx-num">Gas left</th><th className="dx-num">Cash variance</th><th>Checks</th></tr></thead>
              <tbody>
                {[...rows].reverse().map((c) => (
                  <tr key={c.id || c.date} style={{ cursor: "pointer" }} onClick={(e) => { stop(e); if (onExpand) onExpand(e, { id: c.date, label: fmtDate(c.date), src: "day" }); }}>
                    <td>{fmtDate(c.date)}{c.status !== "submitted" && <span className="dx-draft">draft</span>}</td>
                    <td>{c.closedBy || c.submittedByName || "—"}</td>
                    <td className="dx-num">{r2((c.electricity || []).reduce((t, m) => t + (Number(m.consumption) || 0), 0))}</td>
                    <td className="dx-num">{r2((c.cylinders || []).reduce((t, m) => t + (Number(m.remainingKg) || 0), 0))} kg</td>
                    <td className={`dx-num ${Number(c.cash?.variance) < 0 ? "dx-bad" : Number(c.cash?.variance) > 0 ? "dx-good" : ""}`}>{inr(c.cash?.variance)}</td>
                    <td><ChecksCell doc={c} kind="closing" navigate={navigate} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {rows.length > 1 && <div className="dx-foot">Totals over {rows.length} closings · readings are from the latest ({latest.date})</div>}
        </>
      )}
    </Card>
  );
}



/* ── checklist visuals (opening + closing) ────────────────────────── */
const PRI_COLOR_CHK = { high: "#ee5253", medium: "#ff9f43", low: "#54a0ff" };
const PRI_RANK = { high: 0, medium: 1, low: 2 };
/** Completion of the tick lists of a set of opening / closing checklists. */
function checkModel(docs) {
  const rows = [...(docs || [])].sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const perDay = rows.map((d) => { const c = d.checks || []; const done = c.filter((x) => x.done).length; return { day: d.date, id: d.id, draft: d.status !== "submitted", done, notDone: c.length - done, total: c.length }; });
  const open = [];
  rows.forEach((d) => (d.checks || []).forEach((x) => { if (!x.done) open.push({ day: d.date, id: d.id, label: x.label, priority: x.priority || "medium", reason: x.reason || "", draft: d.status !== "submitted" }); }));
  open.sort((a, b) => (PRI_RANK[a.priority] - PRI_RANK[b.priority]) || String(b.day).localeCompare(String(a.day)));
  const total = perDay.reduce((t, d) => t + d.total, 0), done = perDay.reduce((t, d) => t + d.done, 0);
  const slices = [{ key: "done", label: "Done", value: done, color: "#1dd1a1" }]
    .concat(["high", "medium", "low"].map((p) => ({ key: `open-${p}`, label: `Not done · ${prettyKey(p)}`, value: open.filter((o) => o.priority === p).length, color: PRI_COLOR_CHK[p] })))
    .filter((s) => s.value > 0);
  return { rows, perDay, open, total, done, pct: total ? Math.round((done / total) * 100) : 0, unfinished: perDay.filter((d) => d.draft || d.notDone > 0), slices };
}
const PriChip = ({ p }) => <span className={`chk-pri chk-pri-${p || "medium"}`}>{p || "medium"}</span>;

/** "Done / total" for one checklist; an unfinished one is a link to its page. */
function ChecksCell({ doc, kind, navigate }) {
  const c = doc.checks || [];
  const done = c.filter((x) => x.done).length;
  const ok = c.length > 0 && done === c.length && doc.status === "submitted";
  if (ok) return <span className="dx-chk-ok">{done}/{c.length}</span>;
  return (
    <button type="button" className="dx-chk-link" title={`Unfinished — open this ${kind} checklist`} onClick={(e) => { stop(e); navigate(`/daily-${kind}/${doc.id}`); }}>
      {done}/{c.length}{doc.status !== "submitted" ? " · draft" : ""} →
    </button>
  );
}

function ChecklistInsights({ kind, docs, navigate, onExpand }) {
  const m = useMemo(() => checkModel(docs), [docs]);
  if (!m.rows.length || !m.total) return null;
  const page = `/daily-${kind}`;
  const go = (e, id) => { stop(e); navigate(id ? `${page}/${id}` : page); };
  const high = m.open.filter((o) => o.priority === "high").length;
  const word = kind === "closing" ? "Closing" : "Opening";
  return (
    <Section title={`${word} checklist`}>
      <div className="dx-stats dx-stats-3">
        <Stat label="Checks done" value={`${m.pct}%`} tone={m.pct === 100 ? "good" : "bad"} sub={`${m.done} of ${m.total}`} />
        <Stat label="Not done" value={m.open.length} tone={m.open.length ? "bad" : "good"} sub={high ? `${high} high priority` : "No high priority left"} />
        <Stat label="Unfinished lists" value={m.unfinished.length} tone={m.unfinished.length ? "bad" : "good"} sub={`of ${m.rows.length} checklist${m.rows.length === 1 ? "" : "s"}`} />
      </div>
      <div className="dx-chk-charts">
        <div className="dx-chk-donut"><Donut data={m.slices} total={m.total} center={`${m.pct}%`} label="done" noun="Checks" src="check" /></div>
        <div className="dx-chk-bars">
          <ExpandBars data={m.perDay} fmtX={shortDM} src="day" focus={null} onPick={(f) => onExpand && onExpand(null, f)}
            bars={[{ key: "done", label: "Done", color: "#1dd1a1", stackId: "c" }, { key: "notDone", label: "Not done", color: "#ee5253", stackId: "c" }]} />
        </div>
      </div>
      {m.open.length > 0 && (
        <ul className="dx-list dx-chk-open">
          {m.open.slice(0, 8).map((o, i) => (
            <li key={`${o.id}-${i}`} style={{ cursor: "pointer" }} title={`Open the ${kind} checklist`} onClick={(e) => go(e, o.id)}>
              <span className="dx-li-title">{o.label}{o.reason ? <em className="dx-chk-reason"> — {o.reason}</em> : <em className="dx-chk-reason dx-bad"> — no reason given</em>}</span>
              <PriChip p={o.priority} /><span className="dx-li-status">{fmtDate(o.day)}</span>
            </li>
          ))}
          {m.open.length > 8 && <li className="dx-li-none" style={{ cursor: "pointer" }} onClick={(e) => go(e)}>+ {m.open.length - 8} more not done — open the {kind} checklists</li>}
        </ul>
      )}
    </Section>
  );
}

/* ── opening checklist ────────────────────────────────────────────── */
const openingDay = (o) => ({
  id: o.id, day: o.date, draft: o.status !== "submitted", by: o.submittedByName || o.createdByName || "—", at: o.openedAt || "—",
  gas: r2((o.cylinders || []).reduce((t, c) => t + (Number(c.remainingKg) || 0), 0)),
  eb: r2((o.electricity || []).reduce((t, m) => t + (Number(m.overnightUse) || 0), 0)),
  float: Number(o.cash?.openingFloat) || 0, variance: o.cash?.variance == null ? null : Number(o.cash.variance),
  checks: (o.checks || []).filter((c) => c.done).length, checksTotal: (o.checks || []).length,
});

export function OpeningCard({ openings, fromDate, toDate, navigate, onExpand }) {
  const loading = React.useContext(DxLoadCtx);
  const rows = useMemo(() => [...(openings || [])].sort((a, b) => String(a.date).localeCompare(String(b.date))).map(openingDay), [openings]);
  const latest = rows[rows.length - 1];
  const short = sumBy(rows, (r) => Math.max(0, -(r.variance || 0)));
  return (
    <Card title="Opening summary" period={periodText(fromDate, toDate)} badge={rows.length ? `${rows.length} opening${rows.length === 1 ? "" : "s"}` : ""} onClick={() => navigate("/daily-opening")} onExpand={onExpand}>
      {!loading && openings !== null && fromDate <= todayStr() && toDate >= todayStr() && !rows.some((r) => r.day === todayStr()) && (
        <button type="button" className="dx-chk-banner" onClick={(e) => { stop(e); navigate("/daily-opening"); }}>Today's opening checklist is not started yet — open it →</button>
      )}
      {loading ? <ChartLoader /> : openings === null ? <div className="dx-empty">Opening data is not available.</div> : !rows.length ? <div className="dx-empty">No daily opening recorded for these dates.</div> : (
        <>
          <div className="dx-stats">
            <Stat label="Opened at" value={latest.at} sub={`${fmtDate(latest.day)} · ${latest.by}`} />
            <Stat label="Cash float" value={inr(latest.float)} tone={latest.variance ? (latest.variance < 0 ? "bad" : "good") : undefined} sub={latest.variance == null ? "No closing to compare" : latest.variance === 0 ? "Matches last closing" : `${inr(latest.variance)} vs last closing`} />
            <Stat label="Gas" value={`${latest.gas} kg`} sub="Balance at opening" />
            <Stat label="Checks done" value={`${latest.checks}/${latest.checksTotal}`} tone={latest.checks === latest.checksTotal ? "good" : "bad"} sub={short ? `Float short ${inr(short)} in total` : undefined} />
          </div>
          <ChecklistInsights kind="opening" docs={openings} navigate={navigate} onExpand={onExpand} />
          <div className="dx-table-wrap">
            <table className="dx-table">
              <thead><tr><th>Date</th><th>Opened by</th><th>Time</th><th className="dx-num">Float</th><th className="dx-num">Float diff.</th><th className="dx-num">EB overnight</th><th>Checks</th></tr></thead>
              <tbody>
                {[...rows].reverse().map((r) => (
                  <tr key={r.day} style={{ cursor: "pointer" }} onClick={(e) => { stop(e); if (onExpand) onExpand(e, { id: r.day, label: fmtDate(r.day), src: "day" }); }}>
                    <td>{fmtDate(r.day)}{r.draft && <span className="dx-draft">draft</span>}</td>
                    <td>{r.by}</td><td>{r.at}</td>
                    <td className="dx-num">{inr(r.float)}</td>
                    <td className={`dx-num ${r.variance < 0 ? "dx-bad" : r.variance > 0 ? "dx-good" : ""}`}>{r.variance == null ? "—" : inr(r.variance)}</td>
                    <td className="dx-num">{r.eb}</td>
                    <td><ChecksCell doc={(openings || []).find((o) => o.id === r.id) || { id: r.id, checks: [], status: "draft" }} kind="opening" navigate={navigate} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </Card>
  );
}

export function OpeningExpand({ openings, fromDate, toDate }) {
  const [focus, setFocus] = useFocus();
  const chk = useMemo(() => checkModel(openings), [openings]);
  const rows = useMemo(() => [...(openings || [])].sort((a, b) => String(a.date).localeCompare(String(b.date))).map(openingDay), [openings]);
  const latest = rows[rows.length - 1];
  const short = sumBy(rows, (r) => Math.max(0, -(r.variance || 0)));
  return (
    <ChartExpand title="Opening summary" subtitle={periodText(fromDate, toDate)}
      stats={[["Openings", rows.length], ["Latest opening", latest ? latest.at : "—", undefined, latest ? fmtDate(latest.day) : undefined], ["Cash float (latest)", latest ? inr(latest.float) : "—"],
        ["Float short", inr(short), short ? "bad" : "good", "Counted below last closing"], ["Gas (latest)", latest ? `${latest.gas} kg` : "—"], ["EB overnight", `${sumBy(rows, (r) => r.eb)} units`]]}
      columns={[
        { label: "Date", render: (r) => <>{fmtDate(r.day)}{r.draft && <span className="dx-draft">draft</span>}</> },
        { label: "Opened by", render: (r) => r.by },
        { label: "Time", render: (r) => r.at },
        { label: "Float", num: true, render: (r) => inr(r.float) },
        { label: "Float diff.", num: true, render: (r) => <span className={r.variance < 0 ? "dx-bad" : r.variance > 0 ? "dx-good" : ""}>{r.variance == null ? "—" : inr(r.variance)}</span> },
        { label: "Gas", num: true, render: (r) => `${r.gas} kg` },
        { label: "EB overnight", num: true, render: (r) => r.eb },
        { label: "Checks", num: true, render: (r) => `${r.checks}/${r.checksTotal}` },
      ]} rows={[...rows].reverse().filter((r) => !focus || r.day === focus.id)}>
      {!rows.length ? <NoData message="No daily opening recorded" /> : (
        <Panes four>
          <Pane title="Cash float counted, per day"><ExpandBars data={rows} focus={focus} onPick={setFocus} fmtX={shortDM} valFmt={inr} bars={[{ key: "float", label: "Cash float", color: "#1dd1a1" }]} /></Pane>
          <Pane title="Gas balance & overnight electricity, per day"><ExpandBars data={rows} focus={focus} onPick={setFocus} fmtX={shortDM} bars={[{ key: "gas", label: "Gas (kg)", color: "#ff9f43" }, { key: "eb", label: "EB overnight", color: "#f6c945" }]} /></Pane>
          <Pane title="Checklist completion, per day"><ExpandBars data={chk.perDay} focus={focus} onPick={setFocus} fmtX={shortDM} bars={[{ key: "done", label: "Done", color: "#1dd1a1", stackId: "c" }, { key: "notDone", label: "Not done", color: "#ee5253", stackId: "c" }]} /></Pane>
          <Pane title="Checks done vs not done (by priority)"><ExpandDonut data={chk.slices} total={chk.total} center={`${chk.pct}%`} label="done" noun="Checks" src="check" focus={focus} onPick={setFocus} /></Pane>
        </Panes>
      )}
    </ChartExpand>
  );
}


/* ── waste management ─────────────────────────────────────────────── */
export function WasteCard({ waste, fromDate, toDate, navigate, onExpand }) {
  const loading = React.useContext(DxLoadCtx);
  const s = waste;
  const up = s && s.changePct != null && s.changePct > 0;
  return (
    <Card title="Food waste" period={periodText(fromDate, toDate)} onClick={() => navigate("/waste/report")} onExpand={onExpand}>
      {loading ? <ChartLoader /> : s === null ? <div className="dx-empty">Waste data is not available.</div> : !s.entries ? <div className="dx-empty">No waste logged for these dates.</div> : (
        <>
          <div className="dx-stats">
            <Stat label="Waste cost" value={inr(s.total)} tone={up ? "bad" : s.changePct != null ? "good" : undefined} sub={s.changePct == null ? "No earlier period" : `${up ? "▲" : "▼"} ${Math.abs(s.changePct)}% vs previous`} />
            <Stat label="Entries" value={s.entries} sub={`${inr(s.avgPerDay)} per day`} />
            <Stat label="This month" value={inr(s.month.spend)} tone={s.month.usedPct > 100 ? "bad" : undefined} sub={s.month.budget ? `${s.month.usedPct}% of ${inr(s.month.budget)} budget` : "No budget set"} />
            <Stat label="Top reason" value={s.byReason[0] ? s.byReason[0].label : "—"} sub={s.byReason[0] ? inr(s.byReason[0].cost) : undefined} />
          </div>
          <div className="dx-table-wrap">
            <table className="dx-table">
              <thead><tr><th>Most wasted</th><th className="dx-num">Entries</th><th className="dx-num">Cost</th></tr></thead>
              <tbody>{s.topItems.slice(0, 5).map((t) => <tr key={`${t.itemType}-${t.itemName}`} style={{ cursor: "pointer" }} onClick={(e) => { stop(e); if (onExpand) onExpand(e, { id: t.itemName, label: t.itemName, src: "item" }); }}><td>{t.itemName}</td><td className="dx-num">{t.entries}</td><td className="dx-num">{inr(t.cost)}</td></tr>)}</tbody>
            </table>
          </div>
        </>
      )}
    </Card>
  );
}

export function WasteExpand({ waste, fromDate, toDate }) {
  const [focus, setFocus] = useFocus();
  const s = waste;
  const reasons = (s ? s.byReason : []).map((r, i) => ({ key: r.key, label: r.label, value: r.cost, color: FALLBACK_COLORS[i % FALLBACK_COLORS.length] }));
  return (
    <ChartExpand title="Waste management" subtitle={periodText(fromDate, toDate)}
      stats={s ? [["Waste cost", inr(s.total), s.changePct > 0 ? "bad" : "good", s.changePct == null ? undefined : `${s.changePct > 0 ? "▲" : "▼"} ${Math.abs(s.changePct)}% vs previous period`], ["Entries", s.entries], ["Average per day", inr(s.avgPerDay)],
        ["This month", inr(s.month.spend), s.month.usedPct > 100 ? "bad" : undefined, s.month.budget ? `${s.month.usedPct}% of ${inr(s.month.budget)}` : "No budget set"]] : []}
      columns={[
        { label: "Item", render: (r) => r.itemName },
        { label: "Type", render: (r) => r.itemType },
        { label: "Entries", num: true, render: (r) => r.entries },
        { label: "Quantity", num: true, render: (r) => (r.mixedUnits ? "—" : `${r.quantity} ${r.unit}`) },
        { label: "Cost", num: true, render: (r) => inr(r.cost) },
      ]} rows={s ? s.topItems.filter((t) => !focus || focus.src !== "item" || t.itemName === focus.id) : []}>
      {!s || !s.entries ? <NoData message="No waste logged" /> : (
        <Panes>
          <Pane title="Waste cost per day"><ExpandBars data={s.byDay} xKey="date" focus={focus} onPick={setFocus} fmtX={shortDM} valFmt={inr} bars={[{ key: "cost", label: "Waste cost", color: "#ee5253" }]} /></Pane>
          <Pane title="Waste cost by reason (₹)"><ExpandDonut data={reasons} total={inr(s.total)} label="wasted" noun="Cost (₹)" src="reason" focus={focus} onPick={setFocus} /></Pane>
        </Panes>
      )}
    </ChartExpand>
  );
}

/* ── memo + ticket visuals ────────────────────────────────────────── */
const CLOSED_MEMO = new Set(["Resolved", "Closed", "Cancelled"]);

// Same order as the memo lifecycle on the server, so the donut always reads Open → Closed.
const MEMO_STATUS_ORDER = ["Open", "Under Investigation", "Action Required", "In Progress", "Awaiting Verification", "Resolved", "Closed", "Cancelled"];
const MEMO_STATUS_COLOR = { "Open": "#ee5253", "Under Investigation": "#a78bfa", "Action Required": "#ff9f43", "In Progress": "#54a0ff", "Awaiting Verification": "#f6c945", "Resolved": "#1dd1a1", "Closed": "#9ca3af", "Cancelled": "#d1d5db" };
// Ticket `status` is the public key sent to restaurants (see support/constants.js PUBLIC_STATUS).
const TICKET_STATUS_ORDER = ["received", "under_review", "in_progress", "awaiting_you", "testing", "preparing_release", "verifying", "reopened", "resolved", "closed"];
const TICKET_STATUS_COLOR = { received: "#ee5253", under_review: "#a78bfa", in_progress: "#54a0ff", awaiting_you: "#ff9f43", testing: "#06b6d4", preparing_release: "#f6c945", verifying: "#84cc16", reopened: "#ec4899", resolved: "#1dd1a1", closed: "#9ca3af" };
const PRIORITY_ORDER = ["critical", "high", "normal", "medium", "low"];
const PRIORITY_COLOR = { critical: "#ee5253", high: "#ff9f43", normal: "#54a0ff", medium: "#54a0ff", low: "#9ca3af" };
const FALLBACK_COLORS = ["#54a0ff", "#ff9f43", "#1dd1a1", "#a78bfa", "#f6c945", "#ee5253", "#06b6d4", "#ec4899"];
const prettyKey = (k) => String(k || "—").replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
const dayOf = (v) => String(v || "").slice(0, 10);

/** [{ key, label, value, color }] in the given order; anything not in `order` goes last. */
function tally(list, getKey, { order = [], colors = {}, labels = {} } = {}) {
  const m = new Map();
  list.forEach((x) => { const k = getKey(x) || "—"; m.set(k, (m.get(k) || 0) + 1); });
  const keys = [...m.keys()].sort((a, b) => {
    const ia = order.findIndex((o) => o.toLowerCase() === String(a).toLowerCase()), ib = order.findIndex((o) => o.toLowerCase() === String(b).toLowerCase());
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || m.get(b) - m.get(a);
  });
  return keys.map((k, i) => ({ key: k, label: labels[k] || prettyKey(k), value: m.get(k), color: colors[k] || colors[String(k).toLowerCase()] || FALLBACK_COLORS[i % FALLBACK_COLORS.length] }));
}

/** One bar per day from `from` to `to` (zero days filled in while the range is a month or less). */
function daySeries(days, from, to) {
  const m = new Map();
  days.filter(Boolean).forEach((d) => m.set(d, (m.get(d) || 0) + 1));
  const out = [];
  const span = Math.round((startOf(to) - startOf(from)) / 864e5) + 1;
  if (span > 0 && span <= 31) { for (let i = 0; i < span; i += 1) { const d = new Date(startOf(from)); d.setDate(d.getDate() + i); const k = toLocalISO(d); out.push({ day: k, count: m.get(k) || 0 }); } }
  else[...m.keys()].sort().forEach((k) => out.push({ day: k, count: m.get(k) }));
  return out;
}
/** A clicked chart point → the focus the expand view opens with. `src` says which breakdown it came from (status, priority, day …). */
const ptOf = (d) => (d && d.payload ? d.payload : d) || {};
const stop = (e) => { if (e && e.stopPropagation) e.stopPropagation(); };
const dimmed = (focus, src, id) => !!focus && focus.src === src && String(focus.id).toLowerCase() !== String(id).toLowerCase();
const shortDay = (d) => { const x = startOf(d); return `${String(x.getDate()).padStart(2, "0")}-${String(x.getMonth() + 1).padStart(2, "0")}`; };
/** "2026-07-31" → "31-07" (axis labels) */
const shortDM = (d) => { const m = /^\d{4}-(\d{2})-(\d{2})/.exec(String(d)); return m ? `${m[2]}-${m[1]}` : String(d); };

function Donut({ data, total, label, noun, src, onPick, center }) {
  return (
    <div className="dx-donut-wrap">
      <div className="dx-donut">
        <ResponsiveContainer debounce={200} width="100%" height="100%">
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="label" innerRadius="64%" outerRadius="94%" paddingAngle={data.length > 1 ? 2 : 0} stroke="none" isAnimationActive animationDuration={700}
              style={onPick ? { cursor: "pointer" } : undefined} onClick={(d, _i, e) => { const x = ptOf(d); if (onPick && x.key != null) { stop(e); onPick({ id: x.key, label: x.label, src }, e); } }}>
              {data.map((d) => <Cell key={d.key} fill={d.color} />)}
            </Pie>
            <Tooltip wrapperStyle={{ zIndex: 50, outline: "none" }} allowEscapeViewBox={{ x: true, y: true }}
              content={({ active, payload }) => (active && payload && payload.length
                ? <ChartTip active><TipBox title={payload[0].payload.label} accent={payload[0].payload.color} rows={[[noun, payload[0].payload.value], ["Share", `${Math.round((payload[0].payload.value / (total || 1)) * 100)}%`]]} /></ChartTip> : null)} />
          </PieChart>
        </ResponsiveContainer>
        <div className="dx-donut-center"><b>{center != null ? center : total}</b><span>{label}</span></div>
      </div>
      <ul className="dx-donut-legend">
        {data.map((d) => (<li key={d.key} style={onPick ? { cursor: "pointer" } : undefined} onClick={onPick ? (e) => { stop(e); onPick({ id: d.key, label: d.label, src }, e); } : undefined}><i style={{ background: d.color }} /><span>{d.label}</span><b>{d.value}</b></li>))}
      </ul>
    </div>
  );
}

/** Horizontal bars drawn with plain CSS — priority split, top categories. */
function BarRows({ rows, src, onPick }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <div className="dx-bars">
      {rows.map((r) => (
        <div className="dx-bar-row" key={r.key} title={`${r.label}: ${r.value}`} style={onPick ? { cursor: "pointer" } : undefined} onClick={onPick ? (e) => { stop(e); onPick({ id: r.key, label: r.label, src }, e); } : undefined}>
          <span className="dx-bar-label">{r.label}</span>
          <div className="dx-bar-track"><div className="dx-bar-fill" style={{ width: `${(r.value / max) * 100}%`, background: r.color }} /></div>
          <b>{r.value}</b>
        </div>
      ))}
    </div>
  );
}

function PerDay({ series, color, noun, onPick }) {
  return (
    <div className="dx-perday">
      <ResponsiveContainer debounce={200} width="100%" height="100%">
        <BarChart data={series} margin={{ top: 4, right: 4, left: -22, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="#eef0f3" />
          <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "#9ca3af" }} tickFormatter={shortDay} interval="preserveStartEnd" minTickGap={14} />
          <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "#9ca3af" }} />
          <Tooltip cursor={{ fill: "rgba(17,24,39,.04)" }} wrapperStyle={{ zIndex: 50, outline: "none" }} allowEscapeViewBox={{ x: true, y: true }}
            content={({ active, payload }) => (active && payload && payload.length ? <ChartTip active><TipBox title={fmtDate(payload[0].payload.day)} accent={color} rows={[[noun, payload[0].payload.count]]} /></ChartTip> : null)} />
          <Bar dataKey="count" fill={color} radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive animationDuration={700} style={onPick ? { cursor: "pointer" } : undefined} onClick={(d, _i, e) => { const x = ptOf(d); if (onPick && x.day) { stop(e); onPick({ id: x.day, label: x.day, src: "day" }, e); } }} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

const Section = ({ title, children }) => (<div className="dx-sec"><div className="dx-sec-title">{title}</div>{children}</div>);

const memoModel = (list, fromDate, toDate) => {
  const open = list.filter((m) => !CLOSED_MEMO.has(m.status));
  const urgent = open.filter((m) => ["critical", "high"].includes(String(m.priority).toLowerCase()));
  const solved = list.filter((m) => ["Resolved", "Closed"].includes(m.status));
  return {
    open, urgent, solved,
    byStatus: tally(list, (m) => m.status, { order: MEMO_STATUS_ORDER, colors: MEMO_STATUS_COLOR }),
    byPriority: tally(list, (m) => m.priority, { order: PRIORITY_ORDER, colors: PRIORITY_COLOR }),
    byType: tally(list, (m) => m.memoType).slice(0, 5),
    perDay: daySeries(list.map((m) => dayOf(m.incidentDate || m.createdAt)), fromDate, toDate),
  };
};

export function MemosCard({ memos, fromDate, toDate, navigate, onExpand }) {
  const loading = React.useContext(DxLoadCtx);
  const list = useMemo(() => memos || [], [memos]);
  const v = useMemo(() => memoModel(list, fromDate, toDate), [list, fromDate, toDate]);
  const pick = (f, e) => { if (onExpand) onExpand(e, f); };
  return (
    <Card title="Memos" period={periodText(fromDate, toDate)} badge={memos ? `${list.length} total` : ""} onClick={() => navigate("/memos")} onExpand={onExpand}>
      {loading ? <ChartLoader /> : memos === null ? <div className="dx-empty">No memo data available.</div> : !list.length ? <div className="dx-empty">No memos in these dates.</div> : (
        <>
          <div className="dx-stats dx-stats-4">
            <Stat label="Total" value={list.length} />
            <Stat label="Still open" value={v.open.length} tone={v.open.length ? "bad" : "good"} />
            <Stat label="Resolved / closed" value={v.solved.length} tone="good" />
            <Stat label="Critical / high open" value={v.urgent.length} tone={v.urgent.length ? "bad" : "good"} />
          </div>
          <Section title="By status"><Donut data={v.byStatus} total={list.length} label={list.length === 1 ? "memo" : "memos"} noun="Memos" src="status" onPick={pick} /></Section>
          <Section title="By priority"><BarRows rows={v.byPriority} src="priority" onPick={pick} /></Section>
          {v.byType.length > 0 && <Section title="Top memo types"><BarRows rows={v.byType} src="type" onPick={pick} /></Section>}
          {v.perDay.length > 1 && <Section title="Memos per day"><PerDay series={v.perDay} color="#54a0ff" noun="Memos" onPick={pick} /></Section>}
          <Section title="Needs attention">
            <ul className="dx-list">
              {[...list].sort((a, b) => Number(CLOSED_MEMO.has(a.status)) - Number(CLOSED_MEMO.has(b.status))).map((m) => (
                <li key={m.id} style={{ cursor: "pointer" }} onClick={(e) => { stop(e); pick({ id: m.id, label: m.title || m.id, src: "memo" }, e); }}><span className="dx-li-title">{m.title || m.id}</span><span className={`dx-pri dx-pri-${String(m.priority || "").toLowerCase()}`}>{m.priority}</span><span className="dx-li-status">{m.resolutionStatus || m.status}</span></li>
              ))}
              {!v.open.length && <li className="dx-li-none">Nothing open — everything above is closed.</li>}
            </ul>
          </Section>
        </>
      )}
    </Card>
  );
}

const ticketDone = (t) => ["resolved", "closed"].includes(t.status);
const ticketModel = (list, fromDate, toDate) => {
  const open = list.filter((t) => !ticketDone(t));
  const urgent = open.filter((t) => ["critical", "high"].includes(String(t.priority).toLowerCase()));
  const waiting = list.filter((t) => t.status === "awaiting_you");
  const labels = {}; list.forEach((t) => { if (t.status && t.statusLabel) labels[t.status] = t.statusLabel; });
  return {
    open, urgent, waiting,
    byStatus: tally(list, (t) => t.status, { order: TICKET_STATUS_ORDER, colors: TICKET_STATUS_COLOR, labels }),
    byPriority: tally(list, (t) => t.priority, { order: PRIORITY_ORDER, colors: PRIORITY_COLOR }),
    byCategory: tally(list, (t) => t.category).slice(0, 5),
    perDay: daySeries(list.map((t) => dayOf(t.createdAt)), fromDate, toDate),
  };
};
const ticketsInRange = (tickets, fromDate, toDate) => (tickets || []).filter((t) => { const d = dayOf(t.createdAt); return d >= fromDate && d <= toDate; });

export function TicketsCard({ tickets, fromDate, toDate, navigate, onExpand }) {
  const loading = React.useContext(DxLoadCtx);
  const list = useMemo(() => (tickets || []).filter((t) => { const d = dayOf(t.createdAt); return d >= fromDate && d <= toDate; }), [tickets, fromDate, toDate]);
  const done = (t) => ["resolved", "closed"].includes(t.status);
  const v = useMemo(() => ticketModel(list, fromDate, toDate), [list, fromDate, toDate]);
  const pick = (f, e) => { if (onExpand) onExpand(e, f); };
  return (
    <Card title="Complaints & tickets" period={periodText(fromDate, toDate)} badge={tickets ? `${list.length} total` : ""} onClick={() => navigate("/support")} onExpand={onExpand}>
      {loading ? <ChartLoader /> : tickets === null ? <div className="dx-empty">No ticket data available.</div> : !list.length ? <div className="dx-empty">No tickets raised in these dates.</div> : (
        <>
          <div className="dx-stats dx-stats-4">
            <Stat label="Total" value={list.length} />
            <Stat label="Still open" value={v.open.length} tone={v.open.length ? "bad" : "good"} />
            <Stat label="Resolved / closed" value={list.length - v.open.length} tone="good" />
            <Stat label="Waiting on you" value={v.waiting.length} tone={v.waiting.length ? "bad" : "good"} />
          </div>
          <Section title="By status"><Donut data={v.byStatus} total={list.length} label={list.length === 1 ? "ticket" : "tickets"} noun="Tickets" src="status" onPick={pick} /></Section>
          <Section title="By priority"><BarRows rows={v.byPriority} src="priority" onPick={pick} /></Section>
          {v.byCategory.length > 0 && <Section title="Top categories"><BarRows rows={v.byCategory} src="category" onPick={pick} /></Section>}
          {v.perDay.length > 1 && <Section title="Tickets raised per day"><PerDay series={v.perDay} color="#ff9f43" noun="Tickets" onPick={pick} /></Section>}
          <Section title="Needs attention">
            <ul className="dx-list">
              {[...list].sort((a, b) => Number(done(a)) - Number(done(b))).map((t) => (
                <li key={t.ticketId} style={{ cursor: "pointer" }} onClick={(e) => { stop(e); pick({ id: t.ticketId, label: t.title, src: "ticket" }, e); }}><span className="dx-li-title">{t.title}</span><span className={`dx-pri dx-pri-${String(t.priority || "").toLowerCase()}`}>{t.priority}</span><span className="dx-li-status">{t.statusLabel || t.status}</span></li>
              ))}
              {!v.open.length && <li className="dx-li-none">All tickets above are resolved.</li>}
            </ul>
          </Section>
        </>
      )}
    </Card>
  );
}

/** Per-day money shortage: counted cash against expected, and collected money against POS sales. */
export function MoneyShortageCard({ closings, isToday, opsDay, fromDate, toDate, navigate, onExpand }) {
  const loading = React.useContext(DxLoadCtx);
  const rows = useMemo(() => [...(closings || [])].sort((a, b) => String(b.date).localeCompare(String(a.date))), [closings]);
  const cashShort = r2(rows.reduce((t, c) => t + Math.max(0, -(Number(c.cash?.variance) || 0)), 0));
  const tallyShort = r2(rows.reduce((t, c) => t + Math.max(0, -(Number(c.tally?.difference) || 0)), 0));
  const surplus = r2(rows.reduce((t, c) => t + Math.max(0, Number(c.cash?.variance) || 0), 0));
  const tone = (v) => (v < 0 ? "bad" : v > 0 ? "good" : "");
  return (
    <Card title="Money shortage" period={isToday ? `Yesterday · ${fmtDate(opsDay)}` : periodText(fromDate, toDate)} badge={isToday ? "" : `${rows.length} closing${rows.length === 1 ? "" : "s"}`} onClick={() => navigate("/daily-closing")} onExpand={onExpand}>
      {loading ? <ChartLoader /> : closings === null ? <div className="dx-empty">Closing data is not available.</div> : !rows.length ? <div className="dx-empty">No daily closing recorded {isToday ? "yesterday" : "for these dates"}.</div> : (
        <>
          <div className="dx-stats dx-stats-3">
            <Stat label="Cash short" value={inr(cashShort)} tone={cashShort ? "bad" : "good"} sub="Counted below expected" />
            <Stat label="Tally short" value={inr(tallyShort)} tone={tallyShort ? "bad" : "good"} sub="Collected below POS sales" />
            <Stat label="Cash surplus" value={inr(surplus)} sub="Counted above expected" />
          </div>
          <div className="dx-table-wrap">
            <table className="dx-table">
              <thead><tr><th>Date</th><th className="dx-num">Expected cash</th><th className="dx-num">Counted</th><th className="dx-num">Cash variance</th><th className="dx-num">Tally diff.</th></tr></thead>
              <tbody>
                {rows.map((c) => (
                  <tr key={c.id || c.date} style={{ cursor: "pointer" }} onClick={(e) => { stop(e); if (onExpand) onExpand(e, { id: c.date, label: fmtDate(c.date), src: "day" }); }}>
                    <td>{fmtDate(c.date)}{c.status !== "submitted" && <span className="dx-draft">draft</span>}</td>
                    <td className="dx-num">{inr(c.cash?.expectedCash)}</td>
                    <td className="dx-num">{inr(c.cash?.cashInHand)}</td>
                    <td className={`dx-num dx-${tone(Number(c.cash?.variance) || 0)}`}>{inr(c.cash?.variance)}</td>
                    <td className={`dx-num dx-${tone(Number(c.tally?.difference) || 0)}`}>{inr(c.tally?.difference)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </Card>
  );
}

/* ══════════════ EXPANDED VIEWS (opened from the expand button of each card) ══════════════ */
const pillTone = (map, k) => map[k] || map[String(k).toLowerCase()] || "#9ca3af";
const sumBy = (rows, fn) => r2(rows.reduce((t, x) => t + fn(x), 0));
const num0 = (v) => Number(v) || 0;

/** Left pane / right pane inside the chart area of an expanded view. */
const Panes = ({ children, four }) => <div className={`dx-expand-multi${four ? " dx-multi-4" : ""}`}>{children}</div>;
const Pane = ({ title, children }) => <div className="dx-expand-pane"><h6>{title}</h6><div className="dx-expand-pane-fill">{children}</div></div>;

function ExpandDonut({ data, total, label, noun, src, focus, onPick, center }) {
  return (
    <div className="dx-expand-donut">
      <div className="dx-expand-donut-chart">
        <ResponsiveContainer debounce={200} width="100%" height="100%">
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="label" innerRadius="58%" outerRadius="94%" paddingAngle={data.length > 1 ? 2 : 0} stroke="none" isAnimationActive animationDuration={700}
              style={{ cursor: "pointer" }} onClick={(d) => { const x = ptOf(d); if (x.key != null) onPick({ id: x.key, label: x.label, src }); }}>
              {data.map((d) => <Cell key={d.key} fill={d.color} fillOpacity={dimmed(focus, src, d.key) ? 0.25 : 1} />)}
            </Pie>
            <Tooltip wrapperStyle={{ zIndex: 50, outline: "none" }} allowEscapeViewBox={{ x: true, y: true }}
              content={({ active, payload }) => (active && payload && payload.length
                ? <ChartTip active><TipBox title={payload[0].payload.label} accent={payload[0].payload.color} rows={[[noun, payload[0].payload.value], ["Share", `${Math.round((payload[0].payload.value / (total || 1)) * 100)}%`]]} /></ChartTip> : null)} />
          </PieChart>
        </ResponsiveContainer>
        <div className="dx-donut-center"><b>{center != null ? center : total}</b><span>{label}</span></div>
      </div>
      <ul className="dx-donut-legend dx-expand-donut-legend">
        {data.map((d) => (<li key={d.key} style={{ cursor: "pointer", opacity: dimmed(focus, src, d.key) ? 0.4 : 1 }} onClick={() => onPick({ id: d.key, label: d.label, src })}><i style={{ background: d.color }} /><span>{d.label}</span><b>{d.value}</b></li>))}
      </ul>
    </div>
  );
}

/** Bars per x value. bars = [{ key, label, color, stackId? }]; colorBySign paints each bar green / red by its sign. */
function ExpandBars({ data, bars, xKey = "day", fmtX = (v) => v, valFmt = (v) => v, colorBySign = false, src = "day", focus, onPick }) {
  if (!data.length) return <NoData />;
  return (
    <ResponsiveContainer debounce={200} width="100%" height="100%">
      <BarChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="#eef0f3" />
        <XAxis dataKey={xKey} axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: "#6b7280" }} tickFormatter={fmtX} interval="preserveStartEnd" minTickGap={14} />
        <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: "#6b7280" }} width={48} tickFormatter={(v) => (Math.abs(v) >= 1000 ? `${+(v / 1000).toFixed(1)}k` : v)} />
        {colorBySign && <ReferenceLine y={0} stroke="#9ca3af" />}
        <Tooltip cursor={{ fill: "rgba(17,24,39,.04)" }} wrapperStyle={{ zIndex: 50, outline: "none" }} allowEscapeViewBox={{ x: true, y: true }}
          content={({ active, payload }) => (active && payload && payload.length
            ? <ChartTip active><TipBox title={fmtX(payload[0].payload[xKey])} rows={bars.map((b) => [b.label, valFmt(num0(payload[0].payload[b.key]), b), colorBySign ? (num0(payload[0].payload[b.key]) < 0 ? "bad" : num0(payload[0].payload[b.key]) > 0 ? "good" : undefined) : undefined])} /></ChartTip> : null)} />
        {bars.map((b) => (
          <Bar key={b.key} dataKey={b.key} fill={b.color} stackId={b.stackId} maxBarSize={36} radius={b.stackId ? 0 : [4, 4, 0, 0]} isAnimationActive animationDuration={700}
            style={{ cursor: "pointer" }} onClick={(d) => { const x = ptOf(d); if (x[xKey] != null) onPick({ id: x[xKey], label: String(fmtX(x[xKey])), src }); }}>
            {data.map((d, i) => <Cell key={i} fill={colorBySign ? (num0(d[b.key]) < 0 ? "#ee5253" : "#1dd1a1") : b.color} fillOpacity={dimmed(focus, src, d[xKey]) ? 0.25 : 1} />)}
          </Bar>
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}

const lc = (v) => String(v == null ? "" : v).toLowerCase();
/** Does a memo / ticket match the clicked data point? (an unknown source matches everything) */
const memoHit = (m, f) => !f || (f.src === "day" ? dayOf(m.incidentDate || m.createdAt) === f.id : f.src === "status" ? m.status === f.id : f.src === "priority" ? lc(m.priority) === lc(f.id) : f.src === "type" ? (m.memoType || "—") === f.id : f.src === "memo" ? m.id === f.id : true);
const ticketHit = (t, f) => !f || (f.src === "day" ? dayOf(t.createdAt) === f.id : f.src === "status" ? t.status === f.id : f.src === "priority" ? lc(t.priority) === lc(f.id) : f.src === "category" ? (t.category || "—") === f.id : f.src === "ticket" ? t.ticketId === f.id : true);
const dateCell = (d) => fmtDate(String(d || "").slice(0, 10) || null);

export function MemosExpand({ memos, fromDate, toDate }) {
  const [focus, setFocus] = useFocus();
  const list = useMemo(() => memos || [], [memos]);
  const v = useMemo(() => memoModel(list, fromDate, toDate), [list, fromDate, toDate]);
  const rows = useMemo(() => [...list].sort((a, b) => Number(CLOSED_MEMO.has(a.status)) - Number(CLOSED_MEMO.has(b.status))), [list]);
  const rate = list.length ? Math.round((v.solved.length / list.length) * 100) : 0;
  return (
    <ChartExpand title="Memos" subtitle={fromDate === toDate ? fmtDate(fromDate) : `${fmtDate(fromDate)} → ${fmtDate(toDate)}`}
      stats={[["Total memos", list.length], ["Still open", v.open.length, v.open.length ? "bad" : "good"], ["Resolved / closed", v.solved.length, "good", `${rate}% resolution rate`], ["Critical / high open", v.urgent.length, v.urgent.length ? "bad" : "good"],
        ["Top memo type", v.byType[0] ? v.byType[0].label : "—", undefined, v.byType[0] ? `${v.byType[0].value} memo${v.byType[0].value === 1 ? "" : "s"}` : undefined],
        ["Top priority", v.byPriority[0] ? v.byPriority[0].label : "—", undefined, v.byPriority.map((p) => `${p.label} ${p.value}`).join(" · ")]]}
      columns={[
        { label: "Memo", render: (m) => <span className="dx-expand-strong">{m.title || m.id}</span> },
        { label: "Type", render: (m) => m.memoType || "—" },
        { label: "Priority", render: (m) => <Pill color={pillTone(PRIORITY_COLOR, m.priority)}>{prettyKey(m.priority)}</Pill> },
        { label: "Status", render: (m) => <Pill color={pillTone(MEMO_STATUS_COLOR, m.status)}>{m.resolutionStatus || m.status || "—"}</Pill> },
        { label: "Date", render: (m) => dateCell(m.incidentDate || m.createdAt) },
      ]} rows={rows.filter((m) => memoHit(m, focus))}>
      {!list.length ? <NoData message="No memos in these dates" /> : (
        <Panes>
          <Pane title="By status"><ExpandDonut data={v.byStatus} total={list.length} label={list.length === 1 ? "memo" : "memos"} noun="Memos" src="status" focus={focus} onPick={setFocus} /></Pane>
          <Pane title={v.perDay.length > 1 ? "Memos per day" : "By priority"}>
            {v.perDay.length > 1
              ? <ExpandBars data={v.perDay} bars={[{ key: "count", label: "Memos", color: "#54a0ff" }]} fmtX={shortDay} focus={focus} onPick={setFocus} />
              : <ExpandBars data={v.byPriority.map((p) => ({ day: p.label, count: p.value }))} bars={[{ key: "count", label: "Memos", color: "#54a0ff" }]} src="priority" focus={focus} onPick={setFocus} />}
          </Pane>
        </Panes>
      )}
    </ChartExpand>
  );
}

export function TicketsExpand({ tickets, fromDate, toDate }) {
  const [focus, setFocus] = useFocus();
  const list = useMemo(() => ticketsInRange(tickets, fromDate, toDate), [tickets, fromDate, toDate]);
  const v = useMemo(() => ticketModel(list, fromDate, toDate), [list, fromDate, toDate]);
  const rows = useMemo(() => [...list].sort((a, b) => Number(ticketDone(a)) - Number(ticketDone(b))), [list]);
  const solved = list.length - v.open.length;
  return (
    <ChartExpand title="Complaints & tickets" subtitle={fromDate === toDate ? fmtDate(fromDate) : `${fmtDate(fromDate)} → ${fmtDate(toDate)}`}
      stats={[["Total tickets", list.length], ["Still open", v.open.length, v.open.length ? "bad" : "good"], ["Resolved / closed", solved, "good", list.length ? `${Math.round((solved / list.length) * 100)}% resolution rate` : undefined], ["Waiting on you", v.waiting.length, v.waiting.length ? "bad" : "good"],
        ["Critical / high open", v.urgent.length, v.urgent.length ? "bad" : "good"],
        ["Top category", v.byCategory[0] ? prettyKey(v.byCategory[0].label) : "—", undefined, v.byCategory[0] ? `${v.byCategory[0].value} ticket${v.byCategory[0].value === 1 ? "" : "s"}` : undefined]]}
      columns={[
        { label: "Ticket", render: (t) => <span className="dx-expand-strong">{t.title}</span> },
        { label: "Category", render: (t) => prettyKey(t.category) },
        { label: "Priority", render: (t) => <Pill color={pillTone(PRIORITY_COLOR, t.priority)}>{prettyKey(t.priority)}</Pill> },
        { label: "Status", render: (t) => <Pill color={pillTone(TICKET_STATUS_COLOR, t.status)}>{t.statusLabel || prettyKey(t.status)}</Pill> },
        { label: "Raised", render: (t) => dateCell(t.createdAt) },
      ]} rows={rows.filter((t) => ticketHit(t, focus))}>
      {!list.length ? <NoData message="No tickets raised in these dates" /> : (
        <Panes>
          <Pane title="By status"><ExpandDonut data={v.byStatus} total={list.length} label={list.length === 1 ? "ticket" : "tickets"} noun="Tickets" src="status" focus={focus} onPick={setFocus} /></Pane>
          <Pane title={v.perDay.length > 1 ? "Tickets raised per day" : "By priority"}>
            {v.perDay.length > 1
              ? <ExpandBars data={v.perDay} bars={[{ key: "count", label: "Tickets", color: "#ff9f43" }]} fmtX={shortDay} focus={focus} onPick={setFocus} />
              : <ExpandBars data={v.byPriority.map((p) => ({ day: p.label, count: p.value }))} bars={[{ key: "count", label: "Tickets", color: "#ff9f43" }]} src="priority" focus={focus} onPick={setFocus} />}
          </Pane>
        </Panes>
      )}
    </ChartExpand>
  );
}

const closingDay = (c) => {
  const t = c.tally || {};
  return {
    day: c.date, draft: c.status !== "submitted", by: c.closedBy || c.submittedByName || "—",
    cash: num0(t.cash), upi: num0(t.upi), card: num0(t.card), other: num0(t.other), pos: num0(t.systemSales),
    collected: r2(num0(t.cash) + num0(t.upi) + num0(t.card) + num0(t.other)), tallyDiff: num0(t.difference),
    eb: r2((c.electricity || []).reduce((n, m) => n + num0(m.consumption), 0)),
    gas: r2((c.cylinders || []).reduce((n, m) => n + num0(m.remainingKg), 0)),
    expected: num0(c.cash?.expectedCash), counted: num0(c.cash?.cashInHand), variance: num0(c.cash?.variance),
  };
};

export function ClosingExpand({ closings, isToday, opsDay, fromDate, toDate }) {
  const [focus, setFocus] = useFocus();
  const chk = useMemo(() => checkModel(closings), [closings]);
  const rows = useMemo(() => [...(closings || [])].sort((a, b) => String(a.date).localeCompare(String(b.date))).map(closingDay), [closings]);
  const latest = rows[rows.length - 1];
  const label = isToday ? `Yesterday · ${fmtDate(opsDay)}` : fromDate === toDate ? fmtDate(fromDate) : `${fmtDate(fromDate)} → ${fmtDate(toDate)}`;
  const short = sumBy(rows, (r) => Math.max(0, -r.variance));
  return (
    <ChartExpand title={isToday ? "Yesterday's closing" : "Closing summary"} subtitle={label}
      stats={[["Closings", rows.length], ["Total collected", inr(sumBy(rows, (r) => r.collected)), undefined, `POS sales ${inr(sumBy(rows, (r) => r.pos))}`],
        ["Electricity used", `${sumBy(rows, (r) => r.eb)} units`], ["Gas left (latest)", latest ? `${latest.gas} kg` : "—", undefined, latest ? `Reading of ${fmtDate(latest.day)}` : undefined],
        ["Money shortage", inr(short), short ? "bad" : "good", "Counted cash below expected"]]}
      columns={[
        { label: "Date", render: (r) => <>{fmtDate(r.day)}{r.draft && <span className="dx-draft">draft</span>}</> },
        { label: "Closed by", render: (r) => r.by },
        { label: "EB units", num: true, render: (r) => r.eb },
        { label: "Gas left", num: true, render: (r) => `${r.gas} kg` },
        { label: "Collected", num: true, render: (r) => inr(r.collected) },
        { label: "POS sales", num: true, render: (r) => inr(r.pos) },
        { label: "Cash variance", num: true, render: (r) => <span className={r.variance < 0 ? "dx-bad" : r.variance > 0 ? "dx-good" : ""}>{inr(r.variance)}</span> },
      ]} rows={[...rows].reverse().filter((r) => !focus || r.day === focus.id)}>
      {!rows.length ? <NoData message="No daily closing recorded" /> : (
        <Panes four>
          <Pane title="Collected by mode, per day">
            <ExpandBars data={rows} focus={focus} onPick={setFocus} fmtX={shortDM} valFmt={inr}
              bars={[{ key: "cash", label: "Cash", color: "#1dd1a1", stackId: "c" }, { key: "upi", label: "GPay / UPI", color: "#54a0ff", stackId: "c" }, { key: "card", label: "Card", color: "#a78bfa", stackId: "c" }, { key: "other", label: "Other", color: "#d1d5db", stackId: "c" }]} />
          </Pane>
          <Pane title="Electricity units, per day">
            <ExpandBars data={rows} focus={focus} onPick={setFocus} fmtX={shortDM} bars={[{ key: "eb", label: "EB units", color: "#f6c945" }]} />
          </Pane>
          <Pane title="Checklist completion, per day"><ExpandBars data={chk.perDay} focus={focus} onPick={setFocus} fmtX={shortDM} bars={[{ key: "done", label: "Done", color: "#1dd1a1", stackId: "c" }, { key: "notDone", label: "Not done", color: "#ee5253", stackId: "c" }]} /></Pane>
          <Pane title="Checks done vs not done (by priority)"><ExpandDonut data={chk.slices} total={chk.total} center={`${chk.pct}%`} label="done" noun="Checks" src="check" focus={focus} onPick={setFocus} /></Pane>
        </Panes>
      )}
    </ChartExpand>
  );
}

export function ShortageExpand({ closings, isToday, opsDay }) {
  const [focus, setFocus] = useFocus();
  const rows = useMemo(() => [...(closings || [])].sort((a, b) => String(a.date).localeCompare(String(b.date))).map(closingDay), [closings]);
  const cashShort = sumBy(rows, (r) => Math.max(0, -r.variance));
  const tallyShort = sumBy(rows, (r) => Math.max(0, -r.tallyDiff));
  const surplus = sumBy(rows, (r) => Math.max(0, r.variance));
  const shortDays = rows.filter((r) => r.variance < 0 || r.tallyDiff < 0);
  const worst = rows.reduce((b, r) => (r.variance < 0 && (!b || r.variance < b.variance) ? r : b), null);
  const tone = (x) => (x < 0 ? "dx-bad" : x > 0 ? "dx-good" : "");
  return (
    <ChartExpand title="Money shortage" subtitle={isToday ? `Yesterday · ${fmtDate(opsDay)}` : `${rows.length} closing${rows.length === 1 ? "" : "s"}`}
      stats={[["Cash short", inr(cashShort), cashShort ? "bad" : "good", "Counted below expected"], ["Tally short", inr(tallyShort), tallyShort ? "bad" : "good", "Collected below POS sales"], ["Cash surplus", inr(surplus), undefined, "Counted above expected"],
        ["Days with a shortage", shortDays.length, shortDays.length ? "bad" : "good", `of ${rows.length} closing${rows.length === 1 ? "" : "s"}`],
        ["Worst day", worst ? fmtDate(worst.day) : "—", worst ? "bad" : undefined, worst ? `${inr(worst.variance)} cash variance` : undefined],
        ["Avg shortage / short day", inr(shortDays.length ? (cashShort + tallyShort) / shortDays.length : 0)]]}
      columns={[
        { label: "Date", render: (r) => <>{fmtDate(r.day)}{r.draft && <span className="dx-draft">draft</span>}</> },
        { label: "Expected cash", num: true, render: (r) => inr(r.expected) },
        { label: "Counted", num: true, render: (r) => inr(r.counted) },
        { label: "Cash variance", num: true, render: (r) => <span className={tone(r.variance)}>{inr(r.variance)}</span> },
        { label: "Collected", num: true, render: (r) => inr(r.collected) },
        { label: "POS sales", num: true, render: (r) => inr(r.pos) },
        { label: "Tally diff.", num: true, render: (r) => <span className={tone(r.tallyDiff)}>{inr(r.tallyDiff)}</span> },
      ]} rows={[...rows].reverse().filter((r) => !focus || r.day === focus.id)}>
      {!rows.length ? <NoData message="No daily closing recorded" /> : (
        <Panes>
          <Pane title="Cash variance per day (counted − expected)"><ExpandBars data={rows} focus={focus} onPick={setFocus} fmtX={shortDM} valFmt={inr} colorBySign bars={[{ key: "variance", label: "Cash variance", color: "#1dd1a1" }]} /></Pane>
          <Pane title="Tally difference per day (collected − POS sales)"><ExpandBars data={rows} focus={focus} onPick={setFocus} fmtX={shortDM} valFmt={inr} colorBySign bars={[{ key: "tallyDiff", label: "Tally difference", color: "#1dd1a1" }]} /></Pane>
        </Panes>
      )}
    </ChartExpand>
  );
}
