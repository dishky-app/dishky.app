/**
 * KdsService.js — Dishky Admin Panel · KDS "Service" screen (for waiters, runners and the take-away counter)
 *
 * One question: "what is ready to take out?". One card per table / take-away order with its ready dishes and one big
 * "Served" button. Shows how long the food has been waiting (hot food gets cold), what is still coming, and any
 * problem the kitchen has reported — so nobody promises a guest a dish the kitchen cannot make.
 */
import React from "react";
import { LineTimer, NoteBlock, Empty, WaitTimer } from "./KdsShared";
import { ST, shortId, whereOf } from "./kdsModel";

const names = (lines) => lines.map((l) => `${l.name}${l.qty > 1 ? ` ×${l.qty}` : ""}`).join(", ");

const ServeCard = React.memo(function ServeCard({ t, onAct, onSendBack, canWrite, isFresh }) {
  const fresh = isFresh(t.id);
  const serveAll = () => onAct(t.readyLines, ST.SERVED, `Served ${t.readyLines.length} for ${whereOf(t)}`);
  return (
    <article className={`kds-serve wait-${t.wait.level}${t.rush ? " is-rush" : ""}${fresh ? " is-fresh" : ""}`}>
      <header className="kds-serve-head">
        <div>
          <h3 className={t.dineIn ? "is-dine" : "is-take"}>{whereOf(t)}</h3>
          <p className="kds-serve-sub">Order #{shortId(t.id)}{t.customer ? ` · ${t.customer}` : ""}</p>
        </div>
        <div className="kds-tags">
          {t.rush && <span className="kds-tag kds-tag--rush"><span aria-hidden="true">★ </span>Rush</span>}
          <WaitTimer since={t.readySince} />
        </div>
      </header>

      <ul className="kds-serve-list">
        {t.readyLines.map((l) => (
          <li key={l.key}>
            <span className="kds-serve-dish"><i aria-hidden="true">✔</i><span><b>{l.name}</b>{l.qty > 1 ? <em> ×{l.qty}</em> : null}</span></span>
            <NoteBlock text={l.notes} />
            <div className="kds-serve-dish-actions">
              <button type="button" className="kds-btn kds-btn-sm kds-btn-serve" disabled={!canWrite} onClick={() => onAct([l], ST.SERVED, `Served ${l.name} — ${whereOf(t)}`)}>Served</button>
              <button type="button" className="kds-btn kds-btn-sm kds-btn-quiet" disabled={!canWrite} onClick={() => onSendBack(l, t)}><span aria-hidden="true">↩ </span>Send back</button>
            </div>
          </li>
        ))}
      </ul>

      {t.pending.length > 0 && (
        <p className="kds-still"><b>Still in the kitchen:</b> {names(t.pending)}</p>
      )}

      <footer className="kds-serve-foot">
        {t.readyLines.length > 1 && t.serve.ok && (
          <button type="button" className="kds-btn kds-btn-big kds-btn-serve" disabled={!canWrite} onClick={serveAll}>
            <span aria-hidden="true">✔ </span>All served ({t.readyLines.length})
          </button>
        )}
        {!t.serve.ok && (
          <>
            <p className="kds-hold"><b>Hold:</b> {t.serve.waitingOn} more {t.serve.waitingOn === 1 ? "dish is" : "dishes are"} still being made. Hand over when the whole order is ready.</p>
            <button type="button" className="kds-btn kds-btn-quiet" disabled={!canWrite} onClick={serveAll}>Hand over what’s ready anyway</button>
          </>
        )}
      </footer>
    </article>
  );
});

export const ServiceView = React.memo(function ServiceView({ data, onAct, onSendBack, onClearFlag, onOpenOrder, canWrite, isFresh }) {
  return (
    <div className="kds-service">
      {data.alerts.length > 0 && (
        <section className="kds-alerts" role="alert" aria-label="Kitchen reports">
          <h2><span aria-hidden="true">⚠ </span>Kitchen reports — tell the guest</h2>
          {data.alerts.map(({ ticket, line }) => (
            <div className="kds-alert" key={line.key}>
              <p>
                The kitchen <b>can’t make {line.name}{line.qty > 1 ? ` ×${line.qty}` : ""}</b> for <b>{whereOf(ticket)}</b> (order #{shortId(ticket.id)})
                {line.flag.reason ? <> — {line.flag.reason}</> : null}.
                <span> Tell the guest, then cancel the dish on the Orders page.</span>
              </p>
              <div className="kds-alert-actions">
                <button type="button" className="kds-btn kds-btn-sm kds-btn-primary" onClick={() => onOpenOrder(ticket.id)}>Open order to cancel</button>
                <button type="button" className="kds-btn kds-btn-sm" disabled={!canWrite} onClick={() => onClearFlag([line])}>Dismiss</button>
              </div>
            </div>
          ))}
        </section>
      )}

      <section aria-label="Ready to serve">
        <h2 className="kds-section-title">Ready to serve <b>{data.ready.length}</b></h2>
        {data.ready.length === 0 ? (
          <Empty title="Nothing is waiting at the pass" hint="Dishes appear here the moment the kitchen marks them ready." />
        ) : (
          <div className="kds-serve-grid">
            {data.ready.map((t) => <ServeCard key={t.id} t={t} onAct={onAct} onSendBack={onSendBack} canWrite={canWrite} isFresh={isFresh} />)}
          </div>
        )}
      </section>

      {data.coming.length > 0 && (
        <section aria-label="Coming up" className="kds-coming">
          <h2 className="kds-section-title">Coming up <b>{data.coming.length}</b></h2>
          <ul>
            {data.coming.map((t) => (
              <li key={t.id} className={t.rush ? "is-rush" : ""}>
                <span className="kds-coming-where">{whereOf(t)}</span>
                <span className="kds-coming-what">{t.counts.total} {t.counts.total === 1 ? "dish" : "dishes"} · {t.counts.cooking > 0 ? `${t.counts.cooking} cooking` : "not started"}</span>
                <LineTimer lines={t.active} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
});
