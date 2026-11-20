#!/usr/bin/env node
/**
 * seed-opening.js — Dishky server, demo data for Daily Opening
 * Adds 10 realistic submitted opening checklists for the last 10 days (yesterday back). Each one starts from what the
 * previous closing left (cylinder balances, EB readings, cash in hand) so the differences look real: a little overnight
 * EB use, a cylinder swap, a small float difference now and then. Talks to the RUNNING API, so every rule is enforced.
 *
 * USAGE (from server/, API must be running; log in as a Super Admin / Manager)
 *   node scripts/seed-opening.js --restaurant <slug> [--venue "Sam Cafe"] [--email you@x.com] [--password ***]
 *   options: --api http://localhost:4000
 *   env: SEED_API, SEED_RESTAURANT, SEED_EMAIL, SEED_PASSWORD, SEED_VENUE
 * Re-runnable: a day that already has an opening is skipped. Run seedSampleData.js first for matching closings.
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
const cfg = { api: "", slug: "", cookie: "", venueId: "" };
async function call(method, path, body, query = {}) {
  const q = new URLSearchParams(query);
  const res = await fetch(`${cfg.api}${path}${q.toString() ? `?${q}` : ""}`, {
    method,
    headers: { "Content-Type": "application/json", "X-Requested-With": "fetch", "X-Restaurant": cfg.slug, ...(cfg.cookie ? { Cookie: cfg.cookie } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  for (const c of (res.headers.getSetCookie ? res.headers.getSetCookie() : [])) if (c.startsWith("dishkyid=")) cfg.cookie = c.split(";")[0];
  let data = null; try { data = await res.json(); } catch { /* empty */ }
  if (!res.ok) throw new Error((data && data.error) || `HTTP ${res.status}`);
  return data;
}
const ymd = (daysAgo) => { const d = new Date(); d.setDate(d.getDate() - daysAgo); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

const OPEN_AT = ["07:35", "07:50", "08:05", "07:40", "08:20", "07:30", "09:05", "07:45", "08:10", "07:55"];
const OVERNIGHT = [[3.2, 1.4], [2.8, 1.1], [4.1, 1.8], [3.5, 1.2], [2.6, 0.9], [5.2, 2.1], [3.0, 1.3], [3.8, 1.5], [2.9, 1.0], [4.4, 1.7]];
const FLOAT_DIFF = [0, 0, -50, 0, 0, 100, 0, 0, -100, 0];
const NOTES = [
  "Opened on time. Walk-in cooler at 3°C.", "Delivery of vegetables arrived at 7:20, checked and stored.", "Gas cylinder 2 had a slow leak at the joint — tightened and re-checked.",
  "Dishwasher inspected, running fine.", "Power cut for 10 minutes before opening, inverter took over.", "Weekend prep started early, 14 reservations on the book.",
  "Float short by ₹100 — counted twice, cashier informed.", "Fryer oil changed before opening.", "All stations set. Morning staff on time.", "Water supply low until 8:30, tank refilled.",
];
const CHECK_LABELS = [
  "Doors, windows and shutters unlocked", "Lights, fans and AC switched on", "Refrigerators and freezers running at the right temperature", "Kitchen and dining area clean and set up",
  "Gas cylinder regulators checked, no leaks", "POS and printers switched on", "Cash float counted", "Staff attendance taken",
];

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
  cfg.venueId = venue.id;
  console.log(`Branch: ${venue.name}`);

  let added = 0;
  for (let i = 0; i < 10; i++) {
    const date = ymd(10 - i);                                   // oldest first, so each opening builds on the one before's closing
    const p = await call("GET", "/opening/prefill", undefined, { venueId: venue.id, date });
    const cylinders = (p.cylinders.length ? p.cylinders : [{ label: "Cylinder 1", type: "LPG 19 kg", previousKg: 14.5, inUse: true }, { label: "Cylinder 2", type: "LPG 19 kg", previousKg: 17.8, inUse: false }])
      .map((c, k) => ({ label: c.label, type: c.type, inUse: !!c.inUse, notes: "", remainingKg: c.previousKg == null ? (k === 0 ? 14.5 : 17.8) : c.previousKg }));
    const electricity = (p.electricity.length ? p.electricity : [{ label: "Main EB", serviceNo: "0231-445-8812", previousReading: 48210 + i * 95 }, { label: "Kitchen EB", serviceNo: "0231-445-8813", previousReading: 21340 + i * 44 }])
      .map((m, k) => ({ label: m.label, serviceNo: m.serviceNo || "", meterReset: false, reading: Math.round(((m.previousReading == null ? 1000 : m.previousReading) + OVERNIGHT[i][k % 2]) * 100) / 100 }));
    const base = p.expectedFloat == null ? 3000 : p.expectedFloat;
    const body = {
      venueId: venue.id, date, openedAt: OPEN_AT[i], cylinders, electricity,
      cash: { openingFloat: Math.max(0, base + FLOAT_DIFF[i]) },
      checks: (p.checks && p.checks.length ? p.checks.map((c) => c.label) : CHECK_LABELS).map((label) => ({ label, done: true })),
      notes: NOTES[i],
    };
    try {
      const doc = await call("POST", "/opening", body, { venueId: venue.id });
      await call("POST", `/opening/${doc.id}/submit`, {});
      added++; console.log(`  ✓ ${date}  opened ${OPEN_AT[i]}`);
    } catch (e) {
      if (/already exists/i.test(e.message)) console.log(`  – ${date} already has an opening`); else throw e;
    }
  }
  console.log(`Done — ${added} opening checklist(s) added.`);
})().catch((e) => { console.error(`Failed: ${e.message}`); process.exit(1); });
