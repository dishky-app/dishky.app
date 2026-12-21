/**
 * KdsChef.js — Dishky Admin Panel · KDS "Kitchen" screen (for chefs)
 *
 * One question: "what do I cook next?". Two lanes — To start → Cooking — and one card per dish, with identical dishes
 * from every open order merged into a single batch. One big button per card moves the WHOLE batch; tapping an
 * order chip moves just that order's portion. Ready dishes leave this screen (they appear on Service).
 */
import React from "react";
import { LineTimer, NoteBlock, Empty } from "./KdsShared";
import { COURSE_LABEL, ST, shortId, whereOf } from "./kdsModel";

const DishCard = React.memo(function DishCard({ card, onAct, onCantMake, onClearReport, canWrite, isFresh }) {
  const starting = card.status === ST.NEW;
  const lines = card.portions.map((p) => p.line);
  const fresh = card.portions.some((p) => isFresh(p.ticket.id));
  const sub = [card.size, card.spice, COURSE_LABEL[card.course]].filter(Boolean).join(" · ");
  const verb = starting ? "Start" : "Ready";

  return (
    <article className={`kds-dish lvl-${card.worst.level}${card.rush ? " is-rush" : ""}${fresh ? " is-fresh" : ""}${card.reported ? " is-reported" : ""}`}>
      <header className="kds-dish-head">
        <div>
          <h3>{card.name}</h3>
          <p className="kds-dish-sub">{sub}</p>
        </div>
        <span className="kds-qty" aria-label={`${card.qty} portions`}>×{card.qty}</span>
      </header>

      <div className="kds-tags">
        {fresh && <span className="kds-tag kds-tag--new">New</span>}
        {card.rush && <span className="kds-tag kds-tag--rush"><span aria-hidden="true">★ </span>Rush</span>}
        {card.remake && <span className="kds-tag kds-tag--remake"><span aria-hidden="true">↻ </span>Remake</span>}
        <LineTimer lines={lines} />
      </div>

      <NoteBlock text={card.notes} />

      {card.reported && (
        <div className="kds-reported" role="note">
          <span><b><span aria-hidden="true">⚠ </span>Service has been told:</b> {card.reported.reason || "can’t make"}</span>
          <button type="button" className="kds-link" disabled={!canWrite} onClick={() => onClearReport(lines)}>I can make it after all</button>
        </div>
      )}

      <ul className="kds-for" aria-label="Orders in this batch">
        {card.portions.map(({ line, ticket }) => (
          <li key={line.key}>
            <button
              type="button"
              disabled={!canWrite}
              className={`kds-chip${ticket.rush ? " is-rush" : ""}`}
              onClick={() => onAct([line], starting ? ST.COOKING : ST.READY, `${starting ? "Started" : "Ready:"} ${line.name} — ${whereOf(ticket)}`)}
              title={starting ? "Start only this order’s portion" : "Mark only this order’s portion ready"}
            >
              <span>{whereOf(ticket)}</span>
              <small>#{shortId(ticket.id)}</small>
              {line.qty > 1 ? <b>×{line.qty}</b> : null}
            </button>
          </li>
        ))}
      </ul>
      {card.portions.length > 1 && <p className="kds-tip">Tap an order to {verb.toLowerCase()} just that one.</p>}

      <footer className="kds-dish-actions">
        <button
          type="button"
          className={`kds-btn kds-btn-big ${starting ? "kds-btn-start" : "kds-btn-ready"}`}
          disabled={!canWrite}
          onClick={() => onAct(lines, starting ? ST.COOKING : ST.READY, `${starting ? "Started" : "Ready:"} ${card.qty}× ${card.name}`)}
        >
          <span aria-hidden="true">{starting ? "▶" : "✔"}</span> {verb}{card.qty > 1 ? ` ×${card.qty}` : ""}
        </button>
        {!card.reported && (
          <button type="button" className="kds-btn kds-btn-quiet" disabled={!canWrite} onClick={() => onCantMake(card)}>
            <span aria-hidden="true">⚠ </span>Can’t make
          </button>
        )}
      </footer>
    </article>
  );
});

export const ChefView = React.memo(function ChefView({ data, stations, station, setStation, onAct, onCantMake, onClearReport, canWrite, isFresh }) {
  const names = stations.filter((s) => (data.stationQty.get(s) || 0) > 0 || s === station);
  const laneQty = (cards) => cards.reduce((n, c) => n + c.qty, 0);

  return (
    <div className="kds-chef">
      <div className="kds-stations" role="group" aria-label="Station">
        <button type="button" aria-pressed={station === "all"} className={`kds-station-chip${station === "all" ? " on" : ""}`} onClick={() => setStation("all")}>
          All stations <b>{data.total}</b>
        </button>
        {names.map((s) => (
          <button key={s} type="button" aria-pressed={station === s} className={`kds-station-chip${station === s ? " on" : ""}`} onClick={() => setStation(s)}>
            {s} <b>{data.stationQty.get(s) || 0}</b>
          </button>
        ))}
      </div>

      {data.start.length === 0 && data.cooking.length === 0 ? (
        <Empty
          title={station === "all" ? "Nothing to cook right now" : `Nothing for ${station} right now`}
          hint="New dishes appear here the moment an order is placed."
        />
      ) : (
        <div className="kds-lanes">
          <section className="kds-lane lane-start" aria-label="To start">
            <h2><span>To start</span><b>{laneQty(data.start)}</b></h2>
            {data.start.length === 0 ? <p className="kds-lane-empty">All started. Nice work.</p> : data.start.map((c) => (
              <DishCard key={c.key} card={c} onAct={onAct} onCantMake={onCantMake} onClearReport={onClearReport} canWrite={canWrite} isFresh={isFresh} />
            ))}
          </section>
          <section className="kds-lane lane-cooking" aria-label="Cooking">
            <h2><span>Cooking</span><b>{laneQty(data.cooking)}</b></h2>
            {data.cooking.length === 0 ? <p className="kds-lane-empty">Nothing cooking yet. Start a dish on the left.</p> : data.cooking.map((c) => (
              <DishCard key={c.key} card={c} onAct={onAct} onCantMake={onCantMake} onClearReport={onClearReport} canWrite={canWrite} isFresh={isFresh} />
            ))}
          </section>
        </div>
      )}
    </div>
  );
});
