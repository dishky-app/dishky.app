/**
 * DashboardChecklist.js — Dishky Admin Panel
 * Dashboard board for the daily OPENING and CLOSING checklists of one chosen day (default: today).
 * Every item of each checklist is listed; ticked items are green with a ✓, un-ticked items are red with an empty box
 * and the reason that was given. A filter (All / Unchecked / Checked) narrows both lists.
 */
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api";
import socket from "../socket";
import { useVenue } from "../context/VenueContext";
import { CustomDatePicker } from "../components/CustomDatePicker";
import { todayStr } from "../utils/dateRangeUtils";
import { fmtDate } from "../utils/dateUtils";
import { usePageState } from "../utils/pageState";
import "./DashboardChecklist.css";

const FILTERS = [["all", "All"], ["open", "Unchecked"], ["done", "Checked"]];

function Panel({ kind, doc, loading, failed, filter, onOpen }) {
  const word = kind === "closing" ? "Closing" : "Opening";
  const checks = (doc && doc.checks) || [];
  const done = checks.filter((c) => c.done).length;
  const open = checks.length - done;
  const pct = checks.length ? Math.round((done / checks.length) * 100) : 0;
  const shown = checks.filter((c) => (filter === "done" ? c.done : filter === "open" ? !c.done : true));
  const status = !doc ? "Not started" : doc.status === "submitted" ? "Submitted" : "Draft";
  const tone = !doc ? "idle" : doc.status === "submitted" ? "ok" : "warn";

  return (
    <section className="dcl-panel">
      <header className="dcl-panel-head">
        <h4>{word} checklist</h4>
        <span className={`dcl-status dcl-status-${tone}`}>{status}</span>
        <button type="button" className="dcl-link" onClick={() => onOpen(doc)}>{doc ? "Open" : "Start"} →</button>
      </header>

      {loading ? <div className="dcl-empty">Loading…</div> : failed ? <div className="dcl-empty">Checklist data is not available.</div> : !doc ? (
        <div className="dcl-empty">The {kind} checklist has not been started for this day.</div>
      ) : !checks.length ? <div className="dcl-empty">This checklist has no items.</div> : (
        <>
          <div className="dcl-summary">
            <span className="dcl-count dcl-count-done"><i>✓</i><b>{done}</b> checked</span>
            <span className={`dcl-count dcl-count-open${open ? "" : " is-zero"}`}><i>✕</i><b>{open}</b> unchecked</span>
            <span className="dcl-pct">{pct}%</span>
          </div>
          <div className="dcl-bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${pct}%` }} /></div>
          {!shown.length ? <div className="dcl-empty">No {filter === "done" ? "checked" : "unchecked"} items.</div> : (
            <ul className="dcl-list">
              {shown.map((c, i) => (
                <li key={c.itemId || i} className={`dcl-item ${c.done ? "is-done" : "is-open"}`}>
                  <span className="dcl-mark" aria-label={c.done ? "Checked" : "Unchecked"}>{c.done ? "✓" : ""}</span>
                  <span className="dcl-text">
                    <span className="dcl-label">{c.label}</span>
                    {!c.done && <em className={`dcl-reason${c.reason ? "" : " none"}`}>{c.reason ? `Reason: ${c.reason}` : "No reason given"}</em>}
                  </span>
                  <span className={`chk-pri chk-pri-${c.priority || "medium"}`}>{c.priority || "medium"}</span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}

export default function DashboardChecklist() {
  const { venueParam, venueId } = useVenue();
  const navigate = useNavigate();
  const today = todayStr();
  const [day, setDay] = usePageState("checklistDay", today);
  const [filter, setFilter] = usePageState("checklistFilter", "all");
  const [state, setState] = useState({ opening: null, closing: null, loading: true, failed: false });

  const load = useCallback(async () => {
    const vp = venueParam();
    const get = (p) => api.get(p, { params: { ...vp, from: day, to: day } }).then((r) => (Array.isArray(r.data) ? r.data.find((d) => d.date === day) || null : null));
    try {
      const [opening, closing] = await Promise.all([get("/opening"), get("/closing")]);
      setState({ opening, closing, loading: false, failed: false });
    } catch {
      setState({ opening: null, closing: null, loading: false, failed: true });
    }
  }, [day, venueParam]);

  useEffect(() => { setState((s) => ({ ...s, loading: true })); load(); }, [load, venueId]);

  // real time: a checklist saved / submitted anywhere refreshes the board
  useEffect(() => {
    const onChange = (e) => { if (e && (e.resource === "openingChecklists" || e.resource === "closingChecklists")) load(); };
    socket.on("data-change", onChange);
    return () => socket.off("data-change", onChange);
  }, [load]);

  const totals = useMemo(() => {
    const all = [...((state.opening && state.opening.checks) || []), ...((state.closing && state.closing.checks) || [])];
    const done = all.filter((c) => c.done).length;
    return { total: all.length, done, open: all.length - done };
  }, [state]);

  const openDoc = (kind) => (doc) => navigate(doc ? `/daily-${kind}/${doc.id}` : `/daily-${kind}`);

  return (
    <div className="dcl-board">
      <div className="dcl-head">
        <div>
          <h3>Opening &amp; closing checklist</h3>
          <p>{fmtDate(day)}{day === today ? " · today" : ""}{totals.total ? ` · ${totals.done} checked, ${totals.open} unchecked` : ""}</p>
        </div>
        <div className="dcl-tools">
          <div className="dcl-filter" role="group" aria-label="Show items">
            {FILTERS.map(([k, l]) => <button key={k} type="button" className={filter === k ? "active" : ""} aria-pressed={filter === k} onClick={() => setFilter(k)}>{l}</button>)}
          </div>
          <CustomDatePicker label="Day" value={day} max={today} onChange={(s) => s && setDay(s)} />
          {day !== today && <button type="button" className="dcl-link" onClick={() => setDay(today)}>Today</button>}
        </div>
      </div>
      <div className="dcl-grid">
        <Panel kind="opening" doc={state.opening} loading={state.loading} failed={state.failed} filter={filter} onOpen={openDoc("opening")} />
        <Panel kind="closing" doc={state.closing} loading={state.loading} failed={state.failed} filter={filter} onOpen={openDoc("closing")} />
      </div>
    </div>
  );
}
