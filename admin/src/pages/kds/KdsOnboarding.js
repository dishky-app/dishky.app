/**
 * KdsOnboarding.js — Dishky Admin Panel · KDS role picker and quick guide.
 * A kitchen screen is used by different people for different jobs, so the first thing the screen asks is
 * "who is using this?" — and it remembers the answer on that device.
 */
import React from "react";
import { Dialog } from "./KdsShared";

export const ROLES = [
  { key: "chef", label: "Kitchen", icon: "🔥", who: "Chefs and cooks", does: "See what to cook next. Identical dishes from every order are grouped so you cook them together. Start a dish, then mark it ready." },
  { key: "service", label: "Service", icon: "🍽", who: "Waiters, runners and the take-away counter", does: "See what is ready to go out, table by table. Mark it served, send a dish back, and see anything the kitchen can’t make." },
  { key: "board", label: "Board", icon: "📋", who: "Manager or expo", does: "See every order and how far along it is. Mark an order as rush, or step in on any dish." },
];

export function RolePicker({ onPick, onClose }) {
  return (
    <Dialog title="Who is using this screen?" onClose={onClose} wide>
      <p className="kds-dialog-intro">Pick your job. The screen is set up for it, and it remembers your choice on this device. You can switch any time from the top.</p>
      <div className="kds-role-grid">
        {ROLES.map((r) => (
          <button key={r.key} type="button" className="kds-role-card" onClick={() => onPick(r.key)}>
            <span className="kds-role-icon" aria-hidden="true">{r.icon}</span>
            <strong>{r.label}</strong>
            <em>{r.who}</em>
            <span>{r.does}</span>
          </button>
        ))}
      </div>
    </Dialog>
  );
}

export function HelpDialog({ onClose }) {
  return (
    <Dialog title="How the kitchen display works" onClose={onClose} wide footer={<button type="button" className="kds-btn kds-btn-primary" onClick={onClose}>Got it</button>}>
      <div className="kds-help">
        <section>
          <h3>The life of a dish</h3>
          <ol className="kds-flow">
            <li><span className="kds-pill st-placed"><i aria-hidden="true">○</i>To start</span><small>Order placed</small></li>
            <li><span className="kds-pill st-preparing"><i aria-hidden="true">◔</i>Cooking</span><small>Chef taps Start</small></li>
            <li><span className="kds-pill st-service-pickup"><i aria-hidden="true">✔</i>Ready</span><small>Chef taps Ready</small></li>
            <li><span className="kds-pill st-completed"><i aria-hidden="true">✔✔</i>Served</span><small>Service taps Served</small></li>
          </ol>
        </section>
        <section>
          <h3>Kitchen</h3>
          <p>Cards are sorted with the most urgent first. The big button moves the whole batch. Tap one order’s name on the card to move just that order. <b>Can’t make</b> tells Service straight away — nothing is cancelled or billed.</p>
        </section>
        <section>
          <h3>Service</h3>
          <p>Each card is a table or take-away order. <b>Served</b> clears a dish. <b>Send back</b> returns a cold or wrong dish to the kitchen. Take-away orders are held until everything is ready (you can change this in Settings).</p>
        </section>
        <section>
          <h3>Board</h3>
          <p>Orders move left to right. The star marks an order as <b>Rush</b> — it jumps to the top on every screen. Use the link on a card to bill, edit or cancel a dish.</p>
        </section>
        <section>
          <h3>Timers</h3>
          <p><b>● On time</b> · <b>▲ Getting close</b> · <b>⚠ Late</b>. Every timer has an icon and words, so it still works if you can’t tell the colours apart. A dish counts from when the guest ordered it, or from when it was sent back.</p>
        </section>
        <section>
          <h3>Mistakes</h3>
          <p>After you move a dish, an <b>Undo</b> button stays on screen for a few seconds.</p>
        </section>
      </div>
    </Dialog>
  );
}
