#!/usr/bin/env node
/**
 * seed-supplier-memos.js — Dishky server, puts 10 realistic supplier memos into the Supplier Memos module
 * ----------------------------------------------------------------------------
 * Ten everyday kitchen-purchasing situations (short supply, price mismatch, spoiled produce, late dairy, wrong GST, cold-chain breach,
 * agreed rate card ...) are raised through the RUNNING API against your real suppliers (matched by name/category where it fits, otherwise spread round-robin), linked to one of
 * each supplier's own orders / receipts / invoices / returns where they have any, and walked through the real workflow
 * (review -> waiting for supplier -> resolved -> closed, or cancelled) with comments, so the list, the KPI strip, the overdue
 * flags and the supplier page all show believable data. Dates are relative to the day you run it.
 *
 * Safe to re-run: a memo whose subject already exists for the same supplier is skipped. Nothing else is touched.
 * Needs at least one supplier (run seed-purchase-inventory.js first, or add suppliers in the app).
 *
 * USAGE (from server/, API must be running; log in as an owner / manager with Supplier Memos write permission)
 *   node scripts/seed-supplier-memos.js --restaurant <slug> [--venue "Sam Cafe"] [--dry-run]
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

const cfg = { api: "", slug: "", cookie: "" };
async function call(method, path, body, { venueId, query = {} } = {}) {
  const q = new URLSearchParams(query);
  if (venueId) q.set("venueId", venueId);
  const url = `${cfg.api}${path}${q.toString() ? `?${q}` : ""}`;
  const headers = { "Content-Type": "application/json", "X-Requested-With": "fetch", "X-Restaurant": cfg.slug };
  if (cfg.cookie) headers.Cookie = cfg.cookie;
  try {
    const res = await fetch(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    for (const c of (res.headers.getSetCookie ? res.headers.getSetCookie() : [])) if (c.startsWith("dishkyid=")) cfg.cookie = c.split(";")[0];
    let data = null; try { data = await res.json(); } catch { /* empty body */ }
    if (!res.ok) return { ok: false, status: res.status, error: (data && data.error) || `HTTP ${res.status}` };
    return { ok: true, status: res.status, data };
  } catch (e) { return { ok: false, status: 0, error: `Cannot reach ${url} (${e.message})` }; }
}
const list = async (path, venueId, query = {}) => { const r = await call("GET", path, undefined, { venueId, query: { limit: 200, ...query } }); return r.ok ? (Array.isArray(r.data) ? r.data : r.data.data || []) : []; };

const ymd = (daysAgo, now) => new Date(now - daysAgo * 864e5).toISOString().slice(0, 10);

/**
 * The ten memos. `ago` = days since the incident, `due` = days from now the matter should be settled by (negative = already late),
 * `link` = which of the supplier's documents to point at, `steps` = what happened next, in order.
 */
function buildMemos(now = Date.now()) {
  const day = (n) => ymd(-n, now);
  return [
    { key: "short-supply", hint: /veg|farm|produce|fresh|mandi/i, memoType: "debit_note", priority: "high", subject: "Short supply on vegetable delivery — 8 kg tomatoes not delivered", ownerName: "Purchase manager", supplierContact: "Dispatch desk",
      description: "Delivery challan shows 40 kg of tomatoes but only 32 kg was weighed at the receiving dock. Driver signed the shortfall on our copy. Debit note to be raised for the 8 kg difference at the invoiced rate.",
      claimAmount: 360, ago: 9, due: -2, link: ["po", "grn"], supplierRef: "CH-48213",
      steps: [["comment", "Spoke to the supplier's dispatch desk; they accept the weighing slip."], ["resolve", { resolution: "Supplier agreed the shortfall and issued a credit note for 8 kg at the invoiced rate.", settlementMode: "credit_note", settledAmount: 360, settlementRef: "CN-2611-0142" }]] },
    { key: "oil-price", hint: /oil|grocer|provision|kirana|wholesale|trader/i, memoType: "price_dispute", priority: "high", subject: "Sunflower oil billed above the agreed PO rate", ownerName: "Accounts executive", supplierContact: "Accounts department",
      description: "Invoice bills refined sunflower oil (15 kg tin) at a higher rate than the purchase order. The difference applies to the full quantity delivered. Invoice is on hold until the rate is corrected.",
      claimAmount: 2150, ago: 6, due: 4, link: ["po", "invoice"],
      steps: [["review"], ["comment", "Rate confirmation mail from the supplier (dated the PO week) attached to the purchase file."]] },
    { key: "spoiled-greens", hint: /veg|farm|produce|fresh|mandi/i, memoType: "quality_complaint", priority: "normal", subject: "Wilted coriander and spinach — 14 kg unusable", ownerName: "Executive chef", supplierContact: "Account manager",
      description: "Leafy greens arrived wilted with yellowing, found while sorting at the pass. 14 kg could not be used and was binned. Photos taken at receiving. Asked the supplier for a replacement lot or a credit.",
      claimAmount: 1260, ago: 4, due: 3, link: ["grn"],
      steps: [["review"], ["comment", "Photos and the weight of the discarded greens sent to the supplier on WhatsApp."], ["await-supplier"]] },
    { key: "late-dairy", hint: /dairy|milk|amul|curd/i, memoType: "late_delivery", priority: "high", subject: "Milk and curd delivered 3 hours late — breakfast service affected", ownerName: "Store manager", supplierContact: "Delivery supervisor",
      description: "Standing 5:30 AM dairy delivery arrived at 8:40 AM. Breakfast ran short of milk for 40 minutes and we bought emergency stock from a local shop. Third late delivery this month; asking for a written commitment on the slot.",
      claimAmount: 0, ago: 2, due: 5, link: ["po"], steps: [] },
    { key: "gst-error", hint: /grocer|provision|kirana|rice|wholesale|trader/i, memoType: "billing_error", priority: "normal", subject: "GST charged at 18% on packaged rice instead of 5%", ownerName: "Accounts executive", supplierContact: "Accounts department",
      description: "Invoice applies 18% GST on branded packaged basmati rice. The applicable rate on these items is 5%. The excess tax needs a corrected invoice or a credit note before we can pay.",
      claimAmount: 1875, ago: 18, due: -6, link: ["invoice"],
      steps: [["review"], ["comment", "Supplier accepted the error and promised a revised invoice."], ["resolve", { resolution: "Corrected invoice received; the excess tax is credited against the next order.", settlementMode: "credit_note", settledAmount: 1875, settlementRef: "CN-ONV-0098" }], ["close"]] },
    { key: "onion-quantity", hint: /veg|farm|produce|fresh|mandi/i, memoType: "quantity_dispute", priority: "normal", subject: "Invoice bills 120 kg onions; only 100 kg was received", ownerName: "Purchase manager", supplierContact: "Sales executive",
      description: "Goods receipt records 100 kg onions against an invoice for 120 kg. The 20 kg difference is not on the challan either. Requested a corrected invoice; payment of the full amount is blocked meanwhile.",
      claimAmount: 1400, ago: 12, due: -3, link: ["grn", "invoice"], steps: [["comment", "Reminder sent to the sales executive; no reply yet."]] },
    { key: "crate-credit", hint: /veg|farm|produce|fresh|mandi/i, memoType: "credit_note", priority: "low", subject: "Credit note CN/2411/087 for damaged tomato crates returned", ownerName: "Accounts executive", supplierContact: "Accounts department",
      description: "Supplier issued a credit note for the crates returned last week as damaged. To be adjusted against the next payment instead of a cash refund.",
      claimAmount: 2640, ago: 15, due: -5, link: ["return"], supplierRef: "CN/2411/087",
      steps: [["resolve", { resolution: "Credit note verified against the return and adjusted against the next supplier payment.", settlementMode: "payment_adjustment", settledAmount: 2640, settlementRef: "CN/2411/087" }]] },
    { key: "rate-card", hint: /dairy|milk|amul|paneer/i, memoType: "contract_note", priority: "low", subject: "Agreed paneer and curd rates for the month — fixed for 30 days", ownerName: "Purchase manager", supplierContact: "Owner",
      description: "After the discussion with the owner, paneer and curd rates are fixed for 30 days regardless of the market. Any change needs a week's written notice. Recorded here so receiving and accounts can check invoices against it.",
      claimAmount: 0, ago: 20, due: -10, link: [],
      steps: [["resolve", { resolution: "Rate card shared with receiving and accounts; invoices checked against it during the period.", settlementMode: "no_action", settledAmount: 0, settlementRef: "" }], ["close"]] },
    { key: "cold-chain", hint: /chicken|poultry|meat|fish|seafood/i, memoType: "quality_complaint", priority: "urgent", subject: "Chicken delivered above safe temperature — cold chain breach", ownerName: "Executive chef", supplierContact: "Account manager",
      description: "Probe reading at receiving was 9°C on a chilled chicken delivery (limit 5°C). The lot was rejected and not taken into stock. Need the supplier's cold-chain log for the vehicle and a credit for the rejected 24 kg.",
      claimAmount: 4800, ago: 1, due: 2, link: ["po", "grn"],
      steps: [["review"], ["comment", "Temperature photo and rejection note shared with the supplier. Asked for the vehicle's cold-chain log."]] },
    { key: "duplicate", hint: /grocer|provision|kirana|dry|wholesale|trader/i, memoType: "general", priority: "low", subject: "Request to move the dry-goods delivery slot to before 7 AM", ownerName: "Store manager", supplierContact: "Delivery supervisor",
      description: "Asked whether the weekly dry-goods drop can move to before 7 AM so it does not clash with lunch prep.", claimAmount: 0, ago: 7, due: 7, link: [],
      steps: [["cancel", { reason: "Raised twice by mistake; the same request is already tracked in the delivery-slot discussion." }]] },
  ];
}

/** Pick one of the supplier's documents for each requested link kind (varying by memo so they do not all use the first one). */
function pickLinks(spec, idx, docs) {
  const out = {};
  const table = { po: ["poId", docs.orders], grn: ["grnId", docs.receipts], invoice: ["invoiceId", docs.invoices], return: ["returnId", docs.returns] };
  for (const k of spec.link) { const [field, rows] = table[k]; if (rows && rows.length) out[field] = rows[idx % rows.length].id; }
  return out;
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
  const want = String(opt("venue") || process.env.SEED_VENUE || "").trim().toLowerCase();
  const venue = want ? venues.find((v) => v.id === want || String(v.name).toLowerCase() === want) : venues[0];
  if (!venue) throw new Error(want ? `No branch "${want}". Branches: ${venues.map((v) => v.name).join(", ")}` : "This restaurant has no branch");
  const suppliers = (await list("/inventory/suppliers", venue.id)).filter((s) => !s.status || s.status === "active");
  if (!suppliers.length) throw new Error("No active suppliers. Add suppliers (or run seed-purchase-inventory.js) first.");
  console.log(`Branch: ${venue.name} · ${suppliers.length} active supplier(s)${dry ? " · DRY RUN" : ""}`);

  const existing = await list("/receiving/memos", venue.id);
  const have = new Set(existing.map((m) => `${m.supplierId}|${m.subject}`));
  const docsOf = {};
  const specs = buildMemos();
  let made = 0, skipped = 0, failed = 0;
  for (let i = 0; i < specs.length; i++) {
    const s = specs[i];
    // prefer a supplier whose name or category fits the story (a dairy for milk, a poultry for chicken); otherwise spread round-robin
    const fit = suppliers.find((x) => s.hint.test(`${x.name} ${x.category || ""} ${x.type || ""}`));
    const sup = fit || suppliers[i % suppliers.length];
    if (have.has(`${sup.id}|${s.subject}`)) { skipped++; console.log(`  = ${s.subject} (already exists)`); continue; }
    if (!docsOf[sup.id]) {
      const q = { supplierId: sup.id };
      docsOf[sup.id] = { orders: await list("/purchase/orders", venue.id, q), receipts: await list("/receiving/grns", venue.id, q), invoices: await list("/finance/invoices", venue.id, q), returns: await list("/receiving/returns", venue.id, q) };
    }
    const links = pickLinks(s, i, docsOf[sup.id]);
    const now = Date.now();
    const body = { supplierId: sup.id, memoType: s.memoType, priority: s.priority, subject: s.subject, description: s.description, supplierRef: s.supplierRef || "", supplierContact: s.supplierContact, ownerName: s.ownerName, claimAmount: s.claimAmount || "", incidentDate: ymd(s.ago, now), dueDate: ymd(-s.due, now), ...links };
    if (dry) { console.log(`  + ${sup.name}: ${s.subject} [${s.memoType}] ${Object.keys(links).join("/") || "no links"} -> ${s.steps.map((x) => x[0]).join(", ") || "open"}`); continue; }
    const created = await call("POST", "/receiving/memos", body, { venueId: venue.id });
    if (!created.ok) { failed++; console.log(`  ✗ ${s.subject}: ${created.error}`); continue; }
    const id = created.data.id;
    let ok = true;
    for (const [kind, extra] of s.steps) {
      const r = kind === "comment" ? await call("POST", `/receiving/memos/${id}/comment`, { comment: extra }, { venueId: venue.id })
        : kind === "resolve" ? await call("POST", `/receiving/memos/${id}/resolve`, extra, { venueId: venue.id })
          : await call("POST", `/receiving/memos/${id}/${kind}`, extra || {}, { venueId: venue.id });
      if (!r.ok) { ok = false; failed++; console.log(`  ✗ ${created.data.memoNo} ${kind}: ${r.error}`); break; }
    }
    if (ok) { made++; console.log(`  ✓ ${created.data.memoNo} ${sup.name}: ${s.subject}`); }
  }
  console.log(`\n${dry ? "Would create" : "Created"}: ${dry ? specs.length - skipped : made} · already there: ${skipped} · failed: ${failed}`);
  if (failed) process.exitCode = 1;
}

module.exports = { buildMemos, pickLinks };
if (require.main === module) main().catch((e) => { console.error(`\n✗ ${e.message}`); process.exit(1); });
