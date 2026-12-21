/**
 * KdsViews.js — Dishky Admin Panel · Kitchen Display System (KDS)
 * The three working views — Kitchen (dish-centric batches), Tickets (order-centric) and Pass (ready to serve) —
 * plus the "small orders waiting" strip. Presentational: all data and actions come in through props.
 */
import React from "react";
import { useTick } from "./kdsHooks";
import { COURSE_LABEL, ST, STATUS_ICON, STATUS_LABEL, fmtClock, urgencyOf } from "./kdsModel";

const LVL_ICON = { ok: "●", warn: "▲", late: "⚠" };
const where = (t) => (t.table ? `Table ${t.table}` : "Take away");
const shortWhere = (t) => (t.table ? `T${t.table}` : "TA");

/* Timers: icon + words + colour, never colour alone. Only these small components re-render every second. */
export const LineTimer = React.memo(function LineTimer({ lines }) {
  const now = useTick();
  let worst = { level: "ok", ratio: -1, label: "" };
  lines.forEach((l) => { const u = urgencyOf(l, now); if (u.ratio > worst.ratio && u.level !== "done") worst = u; });
  if (worst.ratio < 0) return null;
  return <span className={`kds-timer lvl-${worst.level}`}><i aria-hidden="true">{LVL_ICON[worst.level]}</i>{worst.label}</span>;
});

const Since = React.memo(function Since({ ms, prefix }) {
  const now = useTick();
  return <span className="kds-since">{prefix} {fmtClock(now - ms)}</span>;
});

const StatusPill = ({ status }) => (
  <span className={`kds-pill st-${status.replace(/\s+/g, "-")}`}><i aria-hidden="true">{STATUS_ICON[status]}</i>{STATUS_LABEL[status]}</span>
);

const NoteFlag = ({ text }) => (text ? <div className="kds-note" role="note"><b aria-hidden="true">⚠</b> {text}</div> : null);

const Empty = ({ title, hint }) => (
  <div className="kds-empty"><strong>{title}</strong><span>{hint}</span></div>
);

/* ═════════ KITCHEN VIEW — identical dishes across orders = one batch ═════════ */
export const KitchenView = React.memo(function KitchenView({ stations, onAct, canWrite, onPickOrder }) {
  if (!stations.length) return <Empty title="Nothing to cook right now" hint="New dishes appear here the moment an order is placed." />;
  return (
    <div className="kds-stations">
      {stations.map((st) => (
        <section key={st.name} className="kds-station" aria-label={`${st.name} station`}>
          <header className="kds-station-head"><h3>{st.name}</h3><span>{st.qty} to make</span></header>
          <div className="kds-station-body">
            {st.batches.map((b) => (
              <article key={b.key} className={`kds-card lvl-${b.worst.level}${b.rush ? " is-rush" : ""}`}>
                <div className="kds-card-top">
                  <h4>{b.name}{b.size ? <small> · {b.size}</small> : null}{b.spice ? <small> · {b.spice}</small> : null}</h4>
                  <span className="kds-qty" aria-label={`${b.totalQty} portions`}>×{b.totalQty}</span>
                </div>
                <div className="kds-card-meta">
                  <span className="kds-course">{COURSE_LABEL[b.course]}</span>
                  {b.rush ? <span className="kds-rush">★ Rush</span> : null}
                  <LineTimer lines={b.portions.map((p) => p.line)} />
                </div>
                <NoteFlag text={b.notes} />
                <ul className="kds-chips" aria-label="Orders in this batch">
                  {b.portions.map(({ line, ticket }) => (
                    <li key={line.key}>
                      <button type="button" disabled={!canWrite}
                        className={`kds-chip st-${line.status.replace(/\s+/g, "-")}${ticket.rush ? " is-rush" : ""}`}
                        title={line.status === ST.NEW ? "Tap to start just this one" : "Tap to mark just this one ready"}
                        onClick={() => onAct([line], line.status === ST.NEW ? ST.COOKING : ST.READY, `${line.status === ST.NEW ? "Started" : "Ready:"} ${line.name} (#${ticket.id})`)}>
                        <i aria-hidden="true">{STATUS_ICON[line.status]}</i>
                        <span>#{ticket.id} · {shortWhere(ticket)}</span>
                        {line.qty > 1 ? <b>×{line.qty}</b> : null}
                      </button>
                    </li>
                  ))}
                </ul>
                <div className="kds-card-actions">
                  {b.newP.length > 0 && (
                    <button type="button" className="kds-btn kds-btn-start" disabled={!canWrite}
                      onClick={() => onAct(b.newP.map((p) => p.line), ST.COOKING, `Started ${b.newQty}× ${b.name}`)}>
                      ▶ Start all ({b.newQty})
                    </button>
                  )}
                  {b.cookP.length > 0 && (
                    <button type="button" className="kds-btn kds-btn-ready" disabled={!canWrite}
                      onClick={() => onAct(b.cookP.map((p) => p.line), ST.READY, `Ready: ${b.cookQty}× ${b.name}`)}>
                      ✔ Ready all ({b.cookQty})
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
});

/* ═════════ "Small orders waiting" strip ═════════ */
export const WaitingStrip = React.memo(function WaitingStrip({ orders, onPick }) {
  if (!orders.length) return null;
  return (
    <div className="kds-waiting" role="status">
      <strong>Waiting, not started:</strong>
      {orders.slice(0, 6).map((t) => (
        <button key={t.id} type="button" className={`kds-waiting-chip lvl-${t.worst.level}`} onClick={() => onPick(t.id)}>
          #{t.id} · {where(t)} · {t.counts.total} {t.counts.total === 1 ? "dish" : "dishes"} · {t.worst.label}
        </button>
      ))}
    </div>
  );
});

/* ═════════ TICKETS VIEW — one card per order ═════════ */
const Progress = ({ done, total, label }) => (
  <div className="kds-progress" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} aria-label={label}>
    <div className="kds-progress-bar"><div style={{ width: `${total ? (done / total) * 100 : 0}%` }} /></div>
    <span>{done}/{total} {label}</span>
  </div>
);

const NEXT_LABEL = { placed: "Start", preparing: "Ready", "service pickup": "Serve" };
const NEXT_STATUS = { placed: ST.COOKING, preparing: ST.READY, "service pickup": ST.SERVED };

export const TicketsView = React.memo(function TicketsView({ tickets, onAct, canWrite, onRush, onOpenInOrders }) {
  if (!tickets.length) return <Empty title="No open orders" hint="Nothing matches the current filters, or the kitchen is all caught up." />;
  return (
    <div className="kds-tickets">
      {tickets.map((t) => {
        const doneCount = t.counts.ready + t.counts.served;
        const lines = [...t.lines].sort((a, b) => a.courseRank - b.courseRank || a.idx - b.idx);
        const newL = t.active.filter((l) => l.status === ST.NEW);
        const cookL = t.active.filter((l) => l.status === ST.COOKING);
        const readyL = t.active.filter((l) => l.status === ST.READY);
        let lastCourse = null;
        return (
          <article key={t.id} className={`kds-ticket lvl-${t.worst.level}${t.rush ? " is-rush" : ""}`}>
            <header className="kds-ticket-head">
              <div>
                <h3>#{t.id} <span>{where(t)}</span></h3>
                <div className="kds-ticket-sub">
                  {t.dineIn ? "Dine in" : "Take away"}{t.customer ? ` · ${t.customer}` : ""} · <Since ms={t.createdMs} prefix="waiting" />
                  {t.addedLater ? <span className="kds-added"> · + added</span> : null}
                </div>
              </div>
              <button type="button" className={`kds-star${t.rush ? " on" : ""}`} disabled={!canWrite} aria-pressed={t.rush}
                title={t.rush ? "Remove rush" : "Mark as rush"} onClick={() => onRush(t.order, !t.rush)}>★<span className="sr-only"> Rush</span></button>
            </header>
            <Progress done={doneCount} total={t.counts.total} label="ready or served" />
            <ul className="kds-lines">
              {lines.map((l) => {
                const head = l.courseRank !== lastCourse && l.status !== ST.CANCELLED ? (lastCourse = l.courseRank, COURSE_LABEL[l.course]) : null;
                const cancelled = l.status === ST.CANCELLED;
                return (
                  <React.Fragment key={l.key}>
                    {head ? <li className="kds-course-head" aria-hidden="true">{head}</li> : null}
                    <li className={`kds-line st-${l.status.replace(/\s+/g, "-")}${cancelled ? " is-cancelled" : ""}`}>
                      <StatusPill status={l.status} />
                      <div className="kds-line-main">
                        <span className="kds-line-name">{l.name}{l.size ? <small> · {l.size}</small> : null}{l.spice ? <small> · {l.spice}</small> : null} <b>×{l.qty}</b></span>
                        <NoteFlag text={l.notes} />
                      </div>
                      {(l.status === ST.NEW || l.status === ST.COOKING) && <LineTimer lines={[l]} />}
                      {l.status === ST.READY && l.late ? <span className="kds-timer lvl-late"><i aria-hidden="true">⚠</i>was late</span> : null}
                      {NEXT_LABEL[l.status] && (
                        <button type="button" className={`kds-btn kds-btn-sm kds-btn-${l.status === ST.NEW ? "start" : l.status === ST.COOKING ? "ready" : "serve"}`} disabled={!canWrite}
                          onClick={() => onAct([l], NEXT_STATUS[l.status], `${NEXT_LABEL[l.status]}: ${l.name} (#${t.id})`)}>{NEXT_LABEL[l.status]}</button>
                      )}
                    </li>
                  </React.Fragment>
                );
              })}
            </ul>
            <footer className="kds-ticket-foot">
              {newL.length > 0 && <button type="button" className="kds-btn kds-btn-start" disabled={!canWrite} onClick={() => onAct(newL, ST.COOKING, `Started ${newL.length} for #${t.id}`)}>▶ Start all ({newL.length})</button>}
              {cookL.length > 0 && <button type="button" className="kds-btn kds-btn-ready" disabled={!canWrite} onClick={() => onAct(cookL, ST.READY, `Ready: ${cookL.length} for #${t.id}`)}>✔ Ready all ({cookL.length})</button>}
              {readyL.length > 0 && <button type="button" className="kds-btn kds-btn-serve" disabled={!canWrite} onClick={() => onAct(readyL, ST.SERVED, `Served ${readyL.length} for #${t.id}`)}>Serve ready ({readyL.length})</button>}
              <button type="button" className="kds-link" onClick={() => onOpenInOrders(t.id)}>Bill · edit · cancel dish ↗</button>
            </footer>
          </article>
        );
      })}
    </div>
  );
});

/* ═════════ PASS VIEW — ready dishes waiting to go out ═════════ */
export const PassView = React.memo(function PassView({ passes, onAct, canWrite, onRush }) {
  if (!passes.length) return <Empty title="Nothing waiting at the pass" hint="Dishes marked Ready show up here until someone serves them." />;
  return (
    <div className="kds-tickets">
      {passes.map((t) => {
        const pending = t.active.filter((l) => l.status === ST.NEW || l.status === ST.COOKING);
        const holdMsg = !t.serve.ok ? `Hold — ${t.serve.waitingOn} more ${t.serve.waitingOn === 1 ? "dish" : "dishes"} to come` : "";
        return (
          <article key={t.id} className={`kds-ticket kds-pass lvl-ok${t.rush ? " is-rush" : ""}`}>
            <header className="kds-ticket-head">
              <div>
                <h3>#{t.id} <span>{where(t)}</span></h3>
                <div className="kds-ticket-sub">{t.dineIn ? "Dine in" : "Take away"} · <Since ms={t.readySince} prefix="ready for" /></div>
              </div>
              {t.rush ? <span className="kds-rush">★ Rush</span> : null}
            </header>
            <Progress done={t.counts.ready + t.counts.served} total={t.counts.total} label="ready or served" />
            <ul className="kds-lines">
              {t.readyLines.map((l) => (
                <li key={l.key} className="kds-line st-service-pickup">
                  <StatusPill status={l.status} />
                  <div className="kds-line-main"><span className="kds-line-name">{l.name} <b>×{l.qty}</b></span><NoteFlag text={l.notes} /></div>
                  <button type="button" className="kds-btn kds-btn-sm kds-btn-serve" disabled={!canWrite}
                    onClick={() => onAct([l], ST.SERVED, `Served ${l.name} (#${t.id})`)}>Serve</button>
                </li>
              ))}
            </ul>
            {pending.length > 0 && (
              <div className="kds-still">Still to come: {pending.map((l) => `${l.name}${l.qty > 1 ? ` ×${l.qty}` : ""} (${STATUS_LABEL[l.status].toLowerCase()})`).join(", ")}</div>
            )}
            <footer className="kds-ticket-foot">
              <button type="button" className="kds-btn kds-btn-serve" disabled={!canWrite || !t.serve.ok}
                onClick={() => onAct(t.readyLines, ST.SERVED, `Served ${t.readyLines.length} for #${t.id}`)}>
                {t.serve.ok ? `Serve ready (${t.readyLines.length})` : holdMsg}
              </button>
              {!t.serve.ok && (
                <button type="button" className="kds-link" disabled={!canWrite}
                  onClick={() => onAct(t.readyLines, ST.SERVED, `Served ${t.readyLines.length} for #${t.id}`)}>Hand over anyway</button>
              )}
            </footer>
          </article>
        );
      })}
    </div>
  );
});
