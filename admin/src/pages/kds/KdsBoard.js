/**
 * KdsBoard.js — Dishky Admin Panel · KDS "Board" screen (for the manager / expo)
 *
 * One question: "how is every order doing?". Orders move left to right: Waiting → In the kitchen → Ready to serve.
 * Late orders float to the top of their column; every dish can be moved from here too.
 */
import React from "react";
import { LineTimer, NoteBlock, Progress, Since, StatusPill, Empty } from "./KdsShared";
import { ST, shortId, whereOf } from "./kdsModel";

const NEXT_LABEL = { placed: "Start", preparing: "Ready", "service pickup": "Served" };
const NEXT_STATUS = { placed: ST.COOKING, preparing: ST.READY, "service pickup": ST.SERVED };

const OrderCard = React.memo(function OrderCard({ t, onAct, onRush, onOpen, canWrite, isFresh }) {
  const done = t.counts.ready + t.counts.served;
  return (
    <article className={`kds-order lvl-${t.worst.level}${t.rush ? " is-rush" : ""}${isFresh(t.id) ? " is-fresh" : ""}`}>
      <header>
        <div>
          <h3>{whereOf(t)}</h3>
          <p>Order #{shortId(t.id)}{t.customer ? ` · ${t.customer}` : ""} · <Since ms={t.createdMs} prefix="waiting" /></p>
        </div>
        <button type="button" className={`kds-star${t.rush ? " on" : ""}`} disabled={!canWrite} aria-pressed={t.rush}
          title={t.rush ? "Remove rush" : "Mark as rush — jumps to the top everywhere"} onClick={() => onRush(t.order, !t.rush)}>
          <span aria-hidden="true">★</span><span className="kds-sr"> Rush</span>
        </button>
      </header>
      <Progress done={done} total={t.counts.total} label="dishes ready or served" />
      {t.flagged && <p className="kds-order-flag"><span aria-hidden="true">⚠ </span>The kitchen reported a problem with a dish.</p>}
      <ul className="kds-order-lines">
        {t.active.map((l) => (
          <li key={l.key} className={`st-${l.status.replace(/\s+/g, "-")}`}>
            <StatusPill status={l.status} />
            <span className="kds-order-dish">{l.name}{l.qty > 1 ? <em> ×{l.qty}</em> : null}
              {l.flag?.type === "remake" && (l.status === ST.NEW || l.status === ST.COOKING) ? <span className="kds-tag kds-tag--remake"><span aria-hidden="true">↻ </span>Remake</span> : null}
              {l.flag?.type === "cant_make" ? <span className="kds-tag kds-tag--cant"><span aria-hidden="true">⚠ </span>Can’t make</span> : null}
              <NoteBlock text={l.notes} />
            </span>
            {(l.status === ST.NEW || l.status === ST.COOKING) && <LineTimer lines={[l]} />}
            {NEXT_LABEL[l.status] && (
              <button type="button" className="kds-btn kds-btn-sm" disabled={!canWrite}
                onClick={() => onAct([l], NEXT_STATUS[l.status], `${NEXT_LABEL[l.status]}: ${l.name} — ${whereOf(t)}`)}>{NEXT_LABEL[l.status]}</button>
            )}
          </li>
        ))}
      </ul>
      <footer><button type="button" className="kds-link" onClick={() => onOpen(t.id)}>Bill · edit · cancel a dish →</button></footer>
    </article>
  );
});

const COLS = [
  ["waiting", "Waiting to start", "No order is waiting."],
  ["progress", "In the kitchen", "Nothing is being cooked."],
  ["ready", "Ready to serve", "No order is fully ready."],
];

export const BoardView = React.memo(function BoardView({ cols, onAct, onRush, onOpen, canWrite, isFresh }) {
  const total = cols.waiting.length + cols.progress.length + cols.ready.length;
  if (!total) return <Empty title="No open orders" hint="Nothing matches the current search, or the kitchen is all caught up." />;
  return (
    <div className="kds-board">
      {COLS.map(([key, title, none]) => (
        <section key={key} className={`kds-col col-${key}`} aria-label={title}>
          <h2><span>{title}</span><b>{cols[key].length}</b></h2>
          {cols[key].length === 0 ? <p className="kds-lane-empty">{none}</p> : cols[key].map((t) => (
            <OrderCard key={t.id} t={t} onAct={onAct} onRush={onRush} onOpen={onOpen} canWrite={canWrite} isFresh={isFresh} />
          ))}
        </section>
      ))}
    </div>
  );
});
