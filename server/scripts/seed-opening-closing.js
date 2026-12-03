#!/usr/bin/env node
/**
 * seed-opening-closing.js — Dishky server, demo data for the Daily OPENING and Daily CLOSING checklists
 *
 * Adds 10 days of checklists (9 days ago … today), oldest first so every day builds on the one before:
 *   • each OPENING starts from what the previous closing left (cylinder balances, EB readings, cash float)
 *   • each CLOSING continues the EB meters and gas balances, with a believable tally (POS vs cash / UPI / card)
 *   • the tick lists use the branch's REAL checklist items, with a realistic mix of ticked and UN-ticked items — every
 *     un-ticked item carries a reason, so the Dashboard → Checklist tab (checked vs unchecked) has something to show
 *   • past days are submitted; TODAY's opening is submitted and TODAY's closing is a half-filled draft whose
 *     un-ticked items have no reason yet ("in progress")
 * Talks to the RUNNING API, so every server rule is enforced (reading never lower than the last, reasons for un-ticked
 * items before submit, one checklist per branch per day).
 *
 * USAGE (from server/, API must be running; log in as a Super Admin / Manager)
 *   node scripts/seed-opening-closing.js --restaurant <slug> [--venue "Sam Cafe"] [--email you@x.com] [--password ***]
 *   options:  --api http://localhost:4000   server address
 *             --replace                     delete this branch's checklists for those 10 days first, then re-create them
 *             --no-today                    stop at yesterday (10 days: 10 … 1 days ago) and leave today empty
 *   env:      SEED_API, SEED_RESTAURANT, SEED_EMAIL, SEED_PASSWORD, SEED_VENUE
 * Re-runnable: a day that already has a checklist is skipped (unless --replace).
 */
require("dotenv").config();
const readline = require("readline");
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 && args[i + 1] && !args[i + 1].startsWith("--") ? args[i + 1] : d; };
const flag = (n) => args.includes(`--${n}`);
const ask = (q, hidden) => new Promise((res) => {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  if (hidden) rl._writeToOutput = (s) => { if (s.includes(q)) rl.output.write(s); else rl.output.write("*"); };
  rl.question(q, (a) => { rl.close(); if (hidden) console.log(); res(a.trim()); });
});
const cfg = { api: "", slug: "", cookie: "" };
async function call(method, path, body, query = {}) {
  const q = new URLSearchParams(query);
  const res = await fetch(`${cfg.api}${path}${q.toString() ? `?${q}` : ""}`, {
    method,
    headers: { "Content-Type": "application/json", "X-Requested-With": "fetch", "X-Restaurant": cfg.slug, ...(cfg.cookie ? { Cookie: cfg.cookie } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  for (const c of (res.headers.getSetCookie ? res.headers.getSetCookie() : [])) if (c.startsWith("dishkyid=")) cfg.cookie = c.split(";")[0];
  let data = null; try { data = await res.json(); } catch { /* empty */ }
  if (!res.ok) throw Object.assign(new Error((data && data.error) || `HTTP ${res.status}`), { status: res.status, data });
  return data;
}
const ymd = (daysAgo) => { const d = new Date(); d.setDate(d.getDate() - daysAgo); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

/* ── per day, oldest → newest (index 0 = 9 days ago … index 9 = today) ── */
const OPEN_AT = ["07:35", "07:50", "08:05", "07:40", "08:20", "07:30", "09:05", "07:45", "08:10", "07:55"];
const CLOSE_AT = ["22:35", "23:05", "22:50", "23:20", "22:40", "23:45", "22:55", "23:10", "22:30", "22:20"];
const CLOSE_BY = ["Karthik R", "Divya M", "Karthik R", "Suresh B", "Divya M", "Karthik R", "Suresh B", "Divya M", "Karthik R", "Suresh B"];
const OVERNIGHT = [[3.2, 1.4], [2.8, 1.1], [4.1, 1.8], [3.5, 1.2], [2.6, 0.9], [5.2, 2.1], [3.0, 1.3], [3.8, 1.5], [2.9, 1.0], [4.4, 1.7]];   // EB units used overnight
const DAY_USE = [[118, 64], [124, 66], [121, 61], [131, 70], [136, 73], [149, 78], [115, 60], [122, 65], [128, 68], [126, 67]];                 // EB units used in service
const FLOAT_DIFF = [0, 0, -50, 0, 0, 100, 0, 0, -100, 0];                                                                                       // opening float vs what closing left
const GAS_USE = [[1.1, 0.0], [0.9, 0.2], [1.2, 0.0], [1.0, 0.3], [1.4, 0.0], [1.6, 0.4], [0.8, 0.0], [1.1, 0.2], [1.0, 0.0], [1.2, 0.0]];       // kg burnt per day
// [POS sales, cash, UPI, card, cash paid out, cash-in-hand difference vs expected]
const SALES = [
  [38250, 11800, 17650, 8800, 1450, 0], [41420, 12950, 19200, 9270, 980, -250], [35880, 10400, 16500, 8980, 1200, 0], [47610, 15600, 21400, 10610, 2100, -600],
  [52340, 16900, 23500, 11940, 1750, 0], [58720, 18250, 26100, 14370, 2300, 150], [36410, 10950, 16200, 9260, 900, 0], [39990, 12100, 17840, 10050, 1100, -120],
  [43180, 13300, 19650, 10230, 1650, 0], [30120, 9400, 13700, 7020, 800, 0],
];
const OPEN_NOTES = ["Opened on time. Walk-in cooler at 3°C.", "Vegetable delivery arrived 7:20, checked and stored.", "Cylinder 2 had a slow leak at the joint — tightened and re-checked.",
  "Dishwasher inspected, running fine.", "Power cut for 10 minutes before opening, inverter took over.", "Weekend prep started early, 14 reservations on the book.",
  "Float short by ₹100 — counted twice, cashier informed.", "Fryer oil changed before opening.", "All stations set. Morning staff on time.", "Water supply low until 8:30, tank refilled."];
const CLOSE_NOTES = ["Smooth evening. All stations cleaned and handed over.", "Cash ₹250 short at the count — rechecking the counter float.", "Cylinder 2 swapped before service. Fryer oil changed.",
  "Busy dinner. Two table payments were settled on UPI after the count.", "Weekend rush, 14 reservations. Everything tallied.", "Extra ₹150 in the drawer — customer left the change as a tip.",
  "Quiet day. Deep-cleaned the grill station.", "₹120 short, likely a change error at the counter. Counter staff reminded.", "Fridge 3 compressor was noisy — maintenance informed.", "Closing in progress — cash count pending."];

/* Un-ticked items per day: positions in the branch's list (0 = first item) → reason. Days not listed have everything ticked. */
const REASONS = [
  "Not applicable today", "Done by the evening shift but not ticked", "Waiting for the electrician — logged for tomorrow", "Staff short, will do first thing tomorrow",
  "Supplier delivery delayed", "Checked verbally with the manager", "Equipment under repair", "Left for the next shift", "Power cut at the time — redone later",
];
const OPEN_MISS = [[], [6], [], [1, 3], [], [4], [7], [], [2, 5], [3]];            // today (index 9): 1 un-ticked, with a reason
const CLOSE_MISS = [[], [5], [3], [], [1, 6], [], [2], [5, 7], [], [2, 5, 6, 7]];  // today (index 9): a draft — these are still open

(async () => {
  cfg.api = (opt("api") || process.env.SEED_API || `http://localhost:${process.env.PORT || 4000}`).replace(/\/$/, "");
  cfg.slug = (opt("restaurant") || process.env.SEED_RESTAURANT || (await ask("Restaurant slug: "))).toLowerCase();
  const email = opt("email") || process.env.SEED_EMAIL || (await ask("Email: "));
  const password = opt("password") || process.env.SEED_PASSWORD || (await ask(`Password for ${email}: `, true));
  await call("POST", "/staff-auth/login", { email, password });
  const venues = (await call("GET", "/venues")) || [];
  const want = (opt("venue") || process.env.SEED_VENUE || "").toLowerCase();
  const venue = (want && venues.find((v) => v.id === want || String(v.name).toLowerCase() === want)) || venues.find((v) => v.isMainBranch) || venues[0];
  if (!venue) throw new Error("This restaurant has no branch");
  const vq = { venueId: venue.id };
  console.log(`Branch: ${venue.name}`);

  const noToday = flag("no-today");
  const days = noToday ? [10, 9, 8, 7, 6, 5, 4, 3, 2, 1] : [9, 8, 7, 6, 5, 4, 3, 2, 1, 0];     // days ago, oldest first
  const replace = flag("replace");
  let opened = 0, closed = 0, skipped = 0, removed = 0;

  /** wipes an existing checklist of that kind/day (reopen first when it is submitted) */
  async function wipe(kind, date) {
    const list = (await call("GET", `/${kind}`, undefined, { ...vq, from: date, to: date })) || [];
    const doc = list.find((d) => d.date === date);
    if (!doc) return;
    if (doc.status !== "draft") await call("POST", `/${kind}/${doc.id}/reopen`, {}, vq);
    await call("DELETE", `/${kind}/${doc.id}`, undefined, vq); removed++;
  }
  const exists = async (kind, date) => ((await call("GET", `/${kind}`, undefined, { ...vq, from: date, to: date })) || []).some((d) => d.date === date);

  /** the branch's own checklist items, a few of them left un-ticked */
  const tick = (items, miss, withReason, salt) => items.map((c, k) => {
    const open = miss.includes(k % Math.max(items.length, 1));
    return { itemId: c.itemId, label: c.label, priority: c.priority, done: !open, reason: open && withReason ? REASONS[(k + salt) % REASONS.length] : "" };
  });

  for (let i = 0; i < days.length; i++) {
    const date = ymd(days[i]);
    const di = noToday ? i : i;                                   // index into the per-day tables
    const today = days[i] === 0;

    /* ── OPENING ── */
    try {
      if (replace) await wipe("opening", date);
      if (!replace && await exists("opening", date)) { console.log(`  – ${date} opening already exists`); skipped++; }
      else {
        const p = await call("GET", "/opening/prefill", undefined, { ...vq, date });
        const cylinders = (p.cylinders.length ? p.cylinders : [{ label: "Cylinder 1", type: "LPG 19 kg", previousKg: 14.5, inUse: true }, { label: "Cylinder 2", type: "LPG 19 kg", previousKg: 17.8, inUse: false }])
          .map((c, k) => ({ label: c.label, type: c.type, inUse: !!c.inUse, notes: k === 1 && di === 2 ? "Slow leak at the joint — tightened" : "", remainingKg: c.previousKg == null ? (k === 0 ? 14.5 : 17.8) : c.previousKg }));
        const electricity = (p.electricity.length ? p.electricity : [{ label: "Main EB", serviceNo: "0231-445-8812", previousReading: 48210 }, { label: "Kitchen EB", serviceNo: "0231-445-8813", previousReading: 19870 }])
          .map((m, k) => ({ label: m.label, serviceNo: m.serviceNo || "", meterReset: false, reading: r2((m.previousReading == null ? 1000 : m.previousReading) + OVERNIGHT[di][k % 2]) }));
        const base = p.expectedFloat == null ? 3000 : p.expectedFloat;
        const doc = await call("POST", "/opening", {
          venueId: venue.id, date, openedAt: OPEN_AT[di], cylinders, electricity, cash: { openingFloat: Math.max(0, base + FLOAT_DIFF[di]) },
          checks: tick(p.checks, OPEN_MISS[di], true, di), notes: OPEN_NOTES[di],
        }, vq);
        await call("POST", `/opening/${doc.id}/submit`, {}, vq);
        opened++; console.log(`  ✓ ${date}  opening  ${OPEN_AT[di]}  (${OPEN_MISS[di].length} un-ticked)`);
      }
    } catch (e) { throw new Error(`${date} opening: ${e.message}`); }

    /* ── CLOSING ── */
    try {
      if (replace) await wipe("closing", date);
      if (!replace && await exists("closing", date)) { console.log(`  – ${date} closing already exists`); skipped++; continue; }
      const p = await call("GET", "/closing/prefill", undefined, { ...vq, date });
      const op = ((await call("GET", "/opening", undefined, { ...vq, from: date, to: date })) || []).find((d) => d.date === date);
      const float = op && op.cash ? op.cash.openingFloat : 3000;
      const [sys, cash, upi, card, exp, delta] = SALES[di];
      const expected = r2(float + cash - exp);
      const cylinders = (p.cylinders.length ? p.cylinders : [{ label: "Cylinder 1", type: "LPG 19 kg", inUse: true }, { label: "Cylinder 2", type: "LPG 19 kg", inUse: false }])
        .map((c, k) => {
          const o = op && (op.cylinders || []).find((x) => x.label === c.label);
          const start = o ? o.remainingKg : (k === 0 ? 14.5 : 17.8);
          return { label: c.label, type: c.type, inUse: !!c.inUse, notes: "", remainingKg: Math.max(0.5, r2(start - GAS_USE[di][k % 2])) };
        });
      const electricity = (p.electricity.length ? p.electricity : [{ label: "Main EB", serviceNo: "0231-445-8812", previousReading: 48210 }, { label: "Kitchen EB", serviceNo: "0231-445-8813", previousReading: 19870 }])
        .map((m, k) => {
          const o = op && (op.electricity || []).find((x) => x.label === m.label);
          const start = o ? o.reading : (m.previousReading == null ? 1000 : m.previousReading);
          return { label: m.label, serviceNo: m.serviceNo || "", meterReset: false, reading: r2(start + DAY_USE[di][k % 2]) };
        });
      const doc = await call("POST", "/closing", {
        venueId: venue.id, date, closedAt: CLOSE_AT[di], cylinders, electricity,
        tally: { systemSales: sys, cash, upi, card, other: 0 },
        cash: { openingFloat: float, cashExpenses: exp, cashInHand: r2(expected + delta) },
        checks: tick(p.checks, CLOSE_MISS[di], !today, di + 3), notes: CLOSE_NOTES[di], closedBy: CLOSE_BY[di],
      }, vq);
      if (today) { console.log(`  ✓ ${date}  closing  draft (in progress, ${CLOSE_MISS[di].length} items still open)`); closed++; }
      else { await call("POST", `/closing/${doc.id}/submit`, {}, vq); closed++; console.log(`  ✓ ${date}  closing  ${CLOSE_AT[di]}  (${CLOSE_MISS[di].length} un-ticked)`); }
    } catch (e) { throw new Error(`${date} closing: ${e.message}`); }
  }
  console.log(`Done — ${opened} opening and ${closed} closing checklist(s) added${skipped ? `, ${skipped} skipped (already there)` : ""}${removed ? `, ${removed} replaced` : ""}.`);
  console.log("Open Dashboard → Checklist to see checked vs unchecked items for any of these days.");
})().catch((e) => { console.error(`Failed: ${e.message}`); process.exit(1); });
