/**
 * KdsShared.js — Dishky Admin Panel · KDS building blocks used by all three screens:
 * timers (icon + words + colour), status pills, special-request notes, and a small accessible dialog.
 */
import React, { useEffect, useRef } from "react";
import { useTick } from "./kdsHooks";
import { STATUS_ICON, STATUS_LABEL, fmtClock, urgencyOf, waitOf } from "./kdsModel";

const LVL_ICON = { ok: "●", warn: "▲", late: "⚠" };

/** Time left / time late for the worst of these dishes. Only these small labels re-render every second. */
export const LineTimer = React.memo(function LineTimer({ lines }) {
  const now = useTick();
  let worst = { level: "ok", ratio: -1, label: "" };
  lines.forEach((l) => { const u = urgencyOf(l, now); if (u.ratio > worst.ratio && u.level !== "done") worst = u; });
  if (worst.ratio < 0) return null;
  return (
    <span className={`kds-timer lvl-${worst.level}`} title="Time left to serve on time">
      <i aria-hidden="true">{LVL_ICON[worst.level]}</i>
      {worst.label}
    </span>
  );
});

/** How long a ready dish has been waiting to go out. */
export const WaitTimer = React.memo(function WaitTimer({ since }) {
  const now = useTick();
  const w = waitOf(since, now);
  return (
    <span className={`kds-timer lvl-${w.level}`} title="How long it has been waiting at the pass">
      <i aria-hidden="true">{LVL_ICON[w.level]}</i>
      Waiting {w.label}{w.level === "late" ? " — take it out now" : ""}
    </span>
  );
});

export const Since = React.memo(function Since({ ms, prefix }) {
  const now = useTick();
  return <span className="kds-since">{prefix} {fmtClock(now - ms)}</span>;
});

export const Clock = React.memo(function Clock() {
  const now = useTick();
  return <time className="kds-clock" dateTime={new Date(now).toISOString()}>{new Date(now).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</time>;
});

export const StatusPill = ({ status }) => (
  <span className={`kds-pill st-${status.replace(/\s+/g, "-")}`}><i aria-hidden="true">{STATUS_ICON[status]}</i>{STATUS_LABEL[status]}</span>
);

export const NoteBlock = ({ text, label = "Special request" }) => (
  text ? <div className="kds-note" role="note"><b><span aria-hidden="true">⚠ </span>{label}:</b> {text}</div> : null
);

export const Empty = ({ icon = "✓", title, hint }) => (
  <div className="kds-empty"><span className="kds-empty-icon" aria-hidden="true">{icon}</span><strong>{title}</strong><span>{hint}</span></div>
);

export const Progress = ({ done, total, label }) => (
  <div className="kds-progress" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} aria-label={label}>
    <div className="kds-progress-bar"><div style={{ width: `${total ? (done / total) * 100 : 0}%` }} /></div>
    <span>{done} of {total} {label}</span>
  </div>
);

/** Accessible dialog: takes focus, closes on Esc or a click outside, returns focus when closed. */
export function Dialog({ title, onClose, children, footer, wide }) {
  const ref = useRef(null);
  useEffect(() => {
    const prev = document.activeElement;
    const first = ref.current?.querySelector("button, input, select, [tabindex]:not([tabindex='-1'])");
    if (first) first.focus();
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("keydown", onKey); if (prev && prev.focus) prev.focus(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="kds-modal-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={ref} className={`kds-modal${wide ? " kds-modal--wide" : ""}`} role="dialog" aria-modal="true" aria-label={title}>
        <header><h2>{title}</h2><button type="button" className="kds-icon-btn" onClick={onClose} aria-label="Close">✕</button></header>
        <div className="kds-modal-body">{children}</div>
        {footer ? <footer>{footer}</footer> : null}
      </div>
    </div>
  );
}

/** "Why?" picker used by Can't make / Send back. */
export function ReasonDialog({ title, intro, reasons, confirmLabel, danger, onConfirm, onClose }) {
  const [reason, setReason] = React.useState(reasons[0]);
  return (
    <Dialog
      title={title}
      onClose={onClose}
      footer={<>
        <button type="button" className="kds-btn" onClick={onClose}>Not now</button>
        <button type="button" className={`kds-btn ${danger ? "kds-btn-danger" : "kds-btn-primary"}`} onClick={() => onConfirm(reason)}>{confirmLabel}</button>
      </>}
    >
      {intro ? <p className="kds-dialog-intro">{intro}</p> : null}
      <fieldset className="kds-reasons">
        <legend className="kds-sr">Reason</legend>
        {reasons.map((r) => (
          <label key={r} className={`kds-reason${reason === r ? " on" : ""}`}>
            <input type="radio" name="kds-reason" checked={reason === r} onChange={() => setReason(r)} />
            <span>{r}</span>
          </label>
        ))}
      </fieldset>
    </Dialog>
  );
}
