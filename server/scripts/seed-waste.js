#!/usr/bin/env node
/**
 * seed-waste.js — Dishky server, demo data for Waste Management
 * Adds 10 realistic waste entries (spread over the last two weeks)
 * and sets a monthly budget. Talks to the RUNNING API, so every rule is enforced as in the app.
 *
 * USAGE (from server/, API must be running; log in as a Super Admin / Manager)
 *   node scripts/seed-waste.js --restaurant <slug> [--venue "Sam Cafe"] [--email you@x.com] [--password ***]
 *   options: --api http://localhost:4000   --force (add again even if already seeded)
 *   env: SEED_API, SEED_RESTAURANT, SEED_EMAIL, SEED_PASSWORD, SEED_VENUE
 * Re-runnable: skipped when entries already exist (use --force).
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

// [daysAgo, time, item, type, qty, unit, ₹/unit, reason, reasonOther, stage, stageOther, by, notes]
const ENTRIES = [
  [1, "09:40", "Paneer", "ingredient", 1.5, "kg", 340, "expired", "", "storage", "", "Karthik R", "Found past use-by date during morning stock check."],
  [2, "15:20", "Chicken Biryani", "dish", 6, "portion", 210, "overproduction", "", "service", "", "Meena S", "Lunch buffet prepared for 80 covers, only 64 sold."],
  [3, "11:05", "Tomato", "ingredient", 4.2, "kg", 38, "spoilage", "", "storage", "", "Karthik R", "Crate left outside the cold room overnight, soft and leaking."],
  [4, "20:35", "Butter Chicken", "dish", 3, "portion", 245, "customer_return", "", "customer", "", "Anitha P", "Table 7 said gravy was too spicy and sent it back."],
  [5, "13:10", "Onion", "ingredient", 3.5, "kg", 32, "preparation_loss", "", "preparation", "", "Ravi K", "Peeling and trimming loss for the weekend batch."],
  [6, "18:50", "Paneer Butter Masala Gravy", "dish", 2.8, "l", 180, "spillage", "", "other", "While moving the pot to the pass", "Ravi K", "Large pot slipped while being carried to the pass."],
  [7, "10:15", "Takeaway Container 750ml", "packaging", 120, "pcs", 6.5, "damaged", "", "storage", "", "Suresh M", "Carton soaked by a leaking pipe in the dry store."],
  [8, "14:30", "Curd", "ingredient", 5, "l", 70, "other", "Fridge door left open overnight", "storage", "", "Karthik R", "Whole 5 l tub turned sour."],
  [10, "21:15", "Masala Dosa", "dish", 4, "portion", 95, "wrong_order", "", "service", "", "Meena S", "Order punched as Rava Dosa; four portions remade."],
  [12, "16:45", "Chicken", "ingredient", 2.2, "kg", 230, "quality_reject", "", "storage", "", "Suresh M", "Supplier delivery had an off smell; discarded on receiving."],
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

  const existing = await call("GET", "/waste", undefined, { venueId: venue.id, search: "Found past use-by date during morning stock check" });
  if (existing.length && !flag("force")) { console.log(`Demo entries already exist (${existing.length}). Use --force to add again.`); return; }

  await call("PUT", "/waste/settings", { venueId: venue.id, monthlyBudget: 15000 }, { venueId: venue.id });
  for (const [d, time, itemName, itemType, quantity, unit, unitCost, reason, reasonOther, stage, stageOther, by, notes] of ENTRIES) {
    await call("POST", "/waste", { venueId: venue.id, date: ymd(d), time, itemName, itemType, quantity, unit, unitCost, reason, reasonOther, stage, stageOther, notes, recordedByName: by }, { venueId: venue.id });
    console.log(`  ✓ ${itemName}`);
  }
  console.log("Done — 10 waste entries added.");
})().catch((e) => { console.error(`Failed: ${e.message}`); process.exit(1); });
