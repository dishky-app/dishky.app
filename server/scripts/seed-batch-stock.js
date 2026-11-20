#!/usr/bin/env node
/**
 * seed-batch-stock.js — Dishky server, groups existing stock into batches (lots)
 * ----------------------------------------------------------------------------
 * Reads every stock balance that has NO batch number (opening stock and older receipts) and splits it into 1–4 dated
 * batches per item and storage location: batch number, manufacturing date, expiry date (for perishables and items that
 * track expiry), received 1–38 days ago. Quantity and stock value stay exactly the same: each batch keeps the unit cost
 * of the stock it came from, and the lots add up to the original quantity to the milli-unit.
 *
 * How it posts (all through the RUNNING API, so every business rule is enforced and every move lands in the ledger):
 *   1. one "adjustment in" per new batch (reason "Grouped into batches"),
 *   2. then one "adjustment out" of the whole unbatched quantity.
 * Lots go in BEFORE the old quantity comes out, so an interrupted run can never lose stock. If a run IS interrupted between
 * the two steps, that item's quantity shows doubled until you re-run (the script reports it as failed). Every posting has a
 * fixed idempotency key and the split is deterministic, so re-running replays the same postings and completes the move.
 *
 * Skipped on purpose: balances that are already in a batch, balances that are empty, and unbatched balances that have
 * reserved / quarantined / damaged quantity (those buckets are not moved between batches). They are listed at the end.
 *
 * USAGE (from server/, API must be running; log in as an owner / manager with stock write permission)
 *   node scripts/seed-batch-stock.js --restaurant <slug>                 # ALL branches
 *   node scripts/seed-batch-stock.js --restaurant <slug> --venue "Sam Cafe"   # one branch
 *   node scripts/seed-batch-stock.js --restaurant <slug> --dry-run       # show the plan, post nothing
 *   options: --api http://localhost:4000  --email you@x.com  --password ***
 *   env: SEED_API, SEED_RESTAURANT, SEED_EMAIL, SEED_PASSWORD, SEED_VENUE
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

const DAY = 864e5;
const cfg = { api: "", slug: "", cookie: "" };
async function call(method, path, body, { venueId, key, query = {} } = {}) {
  const q = new URLSearchParams(query);
  if (venueId) q.set("venueId", venueId);
  const url = `${cfg.api}${path}${q.toString() ? `?${q}` : ""}`;
  const headers = { "Content-Type": "application/json", "X-Requested-With": "fetch", "X-Restaurant": cfg.slug };
  if (cfg.cookie) headers.Cookie = cfg.cookie;
  if (key) headers["Idempotency-Key"] = key;
  try {
    const res = await fetch(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    for (const c of (res.headers.getSetCookie ? res.headers.getSetCookie() : [])) if (c.startsWith("dishkyid=")) cfg.cookie = c.split(";")[0];
    let data = null; try { data = await res.json(); } catch { /* empty body */ }
    if (!res.ok) return { ok: false, status: res.status, error: (data && data.error) || `HTTP ${res.status}` };
    return { ok: true, status: res.status, data };
  } catch (e) { return { ok: false, status: 0, error: `Cannot reach ${url} (${e.message})` }; }
}
/** every page of a list endpoint */
async function all(path, venueId, query = {}) {
  const out = []; const limit = 200;
  for (let page = 1; page < 500; page++) {
    const r = await call("GET", path, undefined, { venueId, query: { ...query, limit, page } });
    if (!r.ok) throw new Error(`${path}: ${r.error}`);
    const rows = Array.isArray(r.data) ? r.data : r.data.data || [];
    out.push(...rows);
    if (Array.isArray(r.data) || rows.length < limit || out.length >= (r.data.total ?? Infinity)) break;
  }
  return out;
}

/* ───────────────────────── planning (pure, deterministic) ───────────────────────── */
const hash = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const rngOf = (seed) => { let a = hash(seed) || 1; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const WHOLE_UNITS = new Set(["pcs", "pc", "nos", "no", "pack", "packet", "box", "bottle", "can", "dozen", "bunch", "roll", "bag", "tray", "kit", "unit", "units"]);
const toMilli = (n) => Math.round(Number(n) * 1000);
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);

/** Split `total` milli-units into 1–4 lots (whole units for countable items, quarter-units otherwise). Parts always add up to `total`. */
function splitLots(total, unit, rnd) {
  const whole = WHOLE_UNITS.has(String(unit).toLowerCase()) && total % 1000 === 0;
  const step = whole ? 1000 : 250;
  const steps = Math.floor(total / step);
  const lots = steps >= 8 ? 2 + Math.floor(rnd() * 3) : steps >= 4 ? 2 + Math.floor(rnd() * 2) : steps >= 2 ? 2 : 1;
  if (lots === 1) return [total];
  const w = Array.from({ length: lots }, () => 0.6 + rnd());
  const wSum = w.reduce((a, b) => a + b, 0);
  const parts = w.map((x) => Math.max(1, Math.floor((steps * x) / wSum)) * step);
  let diff = total - parts.reduce((a, b) => a + b, 0);
  parts[0] += diff;                                  // oldest lot absorbs the rounding remainder (always ≥ 1 step)
  return parts.filter((p) => p > 0);
}

const PERISHABLE = /(milk|curd|yogh?urt|paneer|cheese|butter|cream|ghee|egg|chicken|mutton|beef|fish|prawn|seafood|meat|vegetable|tomato|onion|potato|carrot|beans|cabbage|spinach|leaf|leaves|coriander|mint|curry|ginger|garlic|chilli|lemon|fruit|banana|mango|apple|bread|bun|cake|juice|batter|sauce|mayonnaise|dough)/i;
/** shelf life in days: [min, max] */
function shelfLife(item, loc) {
  const n = `${item.name} ${item.brand || ""}`;
  if (/(milk|curd|yogh?urt|paneer|cream|batter|dough)/i.test(n)) return [5, 9];
  if (/(chicken|mutton|beef|fish|prawn|seafood|meat)/i.test(n)) return loc && /frozen|freez/i.test(`${loc.type} ${loc.name}`) ? [60, 120] : [3, 6];
  if (/(egg)/i.test(n)) return [14, 21];
  if (/(bread|bun|cake)/i.test(n)) return [3, 6];
  if (/(vegetable|tomato|onion|potato|carrot|beans|cabbage|spinach|leaf|leaves|coriander|mint|curry|ginger|garlic|chilli|lemon|fruit|banana|mango|apple)/i.test(n)) return [5, 10];
  if (/(butter|cheese|ghee|mayonnaise|sauce)/i.test(n)) return [60, 150];
  if (item.itemType === "beverage") return [90, 240];
  if (item.itemType === "packaging" || item.itemType === "cleaning") return [365, 730];
  return [150, 365];                                  // dry goods, oils, spices, flour
}

/** Full plan for one balance: [{ batchNo, qtyMilli, mfgDate, expiryDate }] — deterministic for the same balance. */
function planBalance(row, item, loc, now = Date.now()) {
  const rnd = rngOf(`${row.venueId}|${row.itemId}|${row.locationId}`);
  const total = toMilli(row.onHand);
  const parts = splitLots(total, item.baseUnit, rnd);
  const wantsExpiry = !!item.trackExpiry || PERISHABLE.test(item.name);
  const [minLife, maxLife] = shelfLife(item, loc);
  const prefix = String(item.sku || item.name).replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, 12) || "ITEM";
  const n = parts.length;
  return parts.map((qtyMilli, k) => {
    // k = 0 is the oldest lot; the newest is a few days old
    const band = [[21, 38], [12, 20], [5, 11], [1, 4]][n === 1 ? 1 : Math.round((k * 3) / (n - 1))];
    const ageDays = band[0] + Math.floor(rnd() * (band[1] - band[0] + 1));
    const received = now - ageDays * DAY;
    const mfg = received - Math.floor(rnd() * 3) * DAY;
    let expiry = null;
    if (wantsExpiry) {
      const life = minLife + Math.floor(rnd() * (maxLife - minLife + 1));
      expiry = Math.max(mfg + life * DAY, now + (2 + k) * DAY);   // never already expired
    }
    return { batchNo: `${prefix}-${iso(received).replace(/-/g, "").slice(2)}-${String.fromCharCode(65 + k)}`, qtyMilli, mfgDate: iso(mfg), expiryDate: expiry ? iso(expiry) : null };
  });
}

/* ───────────────────────── main ───────────────────────── */
async function main() {
  cfg.api = (opt("api") || process.env.SEED_API || `http://localhost:${process.env.PORT || 4000}`).replace(/\/$/, "");
  cfg.slug = (opt("restaurant") || process.env.SEED_RESTAURANT || "").trim().toLowerCase();
  if (!cfg.slug) cfg.slug = (await ask("Restaurant slug: ")).toLowerCase();
  const email = opt("email") || process.env.SEED_EMAIL || (await ask("Email: "));
  const password = opt("password") || process.env.SEED_PASSWORD || (await ask(`Password for ${email}: `, true));
  if (!cfg.slug || !email || !password) throw new Error("Restaurant slug, email and password are required");
  const dry = flag("dry-run");

  const login = await call("POST", "/staff-auth/login", { email, password });
  if (!login.ok) throw new Error(`Login failed: ${login.error}`);
  const venues = (await call("GET", "/venues")).data || [];
  const want = (opt("venue") || process.env.SEED_VENUE || "").toLowerCase();
  const targets = want ? venues.filter((v) => v.id === want || String(v.name).toLowerCase() === want) : venues;
  if (!targets.length) throw new Error(want ? `No branch "${want}". Branches: ${venues.map((v) => v.name).join(", ")}` : "This restaurant has no branch");
  console.log(`${dry ? "DRY RUN — " : ""}Branches: ${targets.map((v) => v.name).join(", ")}`);

  const totals = { balances: 0, batches: 0, skippedBatched: 0, skippedEmpty: 0, skippedBuckets: [], failed: 0 };
  for (const venue of targets) {
    console.log(`\n▶ ${venue.name}`);
    const [items, locations, stock] = await Promise.all([all("/inventory/items", venue.id), all("/inventory/locations", venue.id), all("/inventory/stock", venue.id, { includeEmpty: "true" })]);
    const itemById = new Map(items.map((i) => [i.id, i])); const locById = new Map(locations.map((l) => [l.id, l]));
    for (const row of stock) {
      if (row.batchNo) { totals.skippedBatched++; continue; }
      if (!(Number(row.onHand) > 0)) { totals.skippedEmpty++; continue; }
      const item = itemById.get(row.itemId); const loc = locById.get(row.locationId);
      if (!item) continue;
      if (Number(row.reserved) > 0 || Number(row.quarantined) > 0 || Number(row.damaged) > 0) { totals.skippedBuckets.push(`${venue.name}: ${item.name} @ ${(loc && loc.name) || row.locationId}`); continue; }
      const plan = planBalance({ ...row, venueId: venue.id }, item, loc);
      const sumMilli = plan.reduce((a, p) => a + p.qtyMilli, 0);
      if (sumMilli !== toMilli(row.onHand)) { console.log(`  ✗ ${item.name}: plan does not add up, skipped`); totals.failed++; continue; }
      totals.balances++;
      const label = `${item.name} @ ${(loc && loc.name) || row.locationId}: ${row.onHand} ${item.baseUnit} → ${plan.map((p) => `${p.qtyMilli / 1000}`).join(" + ")}`;
      if (dry) { console.log(`  • ${label}\n      ${plan.map((p) => `${p.batchNo}${p.expiryDate ? ` (exp ${p.expiryDate})` : ""}`).join(", ")}`); totals.batches += plan.length; continue; }
      let good = true;
      for (const p of plan) {                                  // 1) lots in
        const r = await call("POST", "/inventory/stock/adjust", {
          itemId: row.itemId, locationId: row.locationId, direction: "in", qty: p.qtyMilli / 1000, unit: item.baseUnit, unitCost: row.unitCost,
          batchNo: p.batchNo, mfgDate: p.mfgDate, expiryDate: p.expiryDate, reason: "Grouped into batches",
        }, { venueId: venue.id, key: `rebatch:in:${venue.id}:${row.itemId}:${row.locationId}:${p.batchNo}` });
        if (!r.ok) { console.log(`  ✗ ${item.name} ${p.batchNo}: ${r.error}`); good = false; break; }
      }
      if (good) {                                              // 2) the unbatched quantity out
        const r = await call("POST", "/inventory/stock/adjust", {
          itemId: row.itemId, locationId: row.locationId, direction: "out", qty: row.onHand, unit: item.baseUnit, batchNo: "", reason: "Grouped into batches",
        }, { venueId: venue.id, key: `rebatch:out:${venue.id}:${row.itemId}:${row.locationId}` });
        if (!r.ok) { console.log(`  ✗ ${item.name}: could not remove the unbatched quantity (${r.error}). Lots were added; fix and re-run.`); good = false; }
      }
      if (good) { totals.batches += plan.length; console.log(`  ✓ ${label}`); } else totals.failed++;
    }
  }
  console.log(`\n${dry ? "Would group" : "Grouped"} ${totals.balances} unbatched stock row(s) into ${totals.batches} batch(es).`);
  console.log(`Already batched: ${totals.skippedBatched} · empty: ${totals.skippedEmpty} · failed: ${totals.failed}`);
  if (totals.skippedBuckets.length) console.log(`Skipped (reserved / quarantined / damaged quantity):\n  - ${totals.skippedBuckets.join("\n  - ")}`);
  if (totals.failed) process.exitCode = 1;
}

if (require.main === module) main().catch((e) => { console.error(`\n✗ ${e.message}`); process.exit(1); });
module.exports = { splitLots, planBalance, rngOf };
