/**
 * kdsModel.js — Dishky Admin Panel · Kitchen Display System (KDS)
 *
 * Pure logic, no React and no network. Everything the three KDS screens show is derived here from
 * `adminData.orders` + the menu + the KDS settings, so it can be tested on its own.
 *
 *   Kitchen  (chef)     — what to cook next: identical dishes from every open order merged into batches
 *   Service  (waiter)   — what is ready to take out, grouped by table / take-away order
 *   Board    (manager)  — how every order is doing, in three stages
 *
 * Stored dish statuses are unchanged (so Orders, billing, printing, reports and the customer app keep working);
 * the KDS only gives them kitchen names:
 *   placed → "To start"   preparing → "Cooking"   service pickup → "Ready"   completed → "Served"
 */

export const ST = { NEW: "placed", COOKING: "preparing", READY: "service pickup", SERVED: "completed", CANCELLED: "cancelled" };
export const STATUS_LABEL = { placed: "To start", preparing: "Cooking", "service pickup": "Ready", completed: "Served", cancelled: "Cancelled" };
export const STATUS_ICON = { placed: "○", preparing: "◔", "service pickup": "✔", completed: "✔✔", cancelled: "✕" };
export const NEXT = { placed: "preparing", preparing: "service pickup", "service pickup": "completed" };
export const PREV = { preparing: "placed", "service pickup": "preparing", completed: "service pickup" };

export const COURSES = ["beverage", "starter", "main", "side", "dessert"];
export const COURSE_LABEL = { beverage: "Drinks", starter: "Starters", main: "Mains", side: "Sides & breads", dessert: "Desserts" };
const COURSE_RANK = { beverage: 0, starter: 1, main: 2, side: 3, dessert: 4 };

export const LIVE_WINDOW_MS = 24 * 3600 * 1000;   // an order still open after a day is old data, not a live order
export const READY_WARN_MS = 3 * 60000;           // a ready dish waiting this long is getting cold…
export const READY_LATE_MS = 5 * 60000;           // …and this long needs someone NOW

export const CANT_MAKE_REASONS = ["Out of stock", "Equipment problem", "Needs more time", "Other"];
export const SEND_BACK_REASONS = ["Cold", "Wrong dish", "Something missing", "Other"];

export const DEFAULT_SETTINGS = {
  // Chef-driven flow: a dish becomes "Cooking" when a chef starts it and stays "Ready" until it is served.
  // When ON, the Orders page stops auto-starting dishes after 1 minute and auto-completing them after 1 minute.
  // OFF until a manager turns it on, so existing venues keep today's behaviour.
  manualFlow: false,
  defaultTargetMin: 7,
  stations: ["Tandoor & Grill", "Starters & Fry", "Soups & Salads", "Mains", "Breads", "Desserts", "Beverages", "General"],
  categoryStation: {},          // { [categoryId]: stationName }
  categoryCourse: {},           // { [categoryId]: course }
  categoryPrep: {},             // { [categoryId]: minutes }
  servePolicy: { dineIn: "as-ready", takeaway: "hold" }, // "as-ready" | "hold" (hold = hand over only when every dish is ready)
};

export const mergeSettings = (s) => ({
  ...DEFAULT_SETTINGS,
  ...(s || {}),
  categoryStation: { ...(s?.categoryStation || {}) },
  categoryCourse: { ...(s?.categoryCourse || {}) },
  categoryPrep: { ...(s?.categoryPrep || {}) },
  servePolicy: { ...DEFAULT_SETTINGS.servePolicy, ...(s?.servePolicy || {}) },
  stations: Array.isArray(s?.stations) && s.stations.length ? s.stations : DEFAULT_SETTINGS.stations,
});

export const normStatus = (s) => String(s || "placed").toLowerCase().trim();
export const itemQty = (i) => Number(i?.qty ?? i?.quantity ?? 1) || 1;
export const isDineIn = (o) => String(o?.mode || (o?.tableNo != null && o?.tableNo !== "" ? "dine in" : "take away")).toLowerCase().includes("dine");

/** "order_123" → "123": what people say out loud. */
export const shortId = (id) => String(id ?? "").replace(/^order_/i, "");

/** Where an order is going, in words: "Table 4" / "Take away". */
export const whereOf = (t) => (t.table ? `Table ${t.table}` : t.dineIn ? "Dine in" : "Take away");

/* ── Menu lookup (dishId → dish + category) ─────────────────────────── */
export function buildCatalog(categories) {
  const dishes = new Map();
  const cats = new Map();
  (categories || []).forEach((cat) => {
    const cname = cat.name || cat.title || "";
    cats.set(String(cat.id), { id: String(cat.id), name: cname, parent: "" });
    (cat.dishes || []).forEach((d) => dishes.set(String(d.id), { dish: d, categoryId: String(cat.id) }));
    (cat.subCategories || []).forEach((sub) => {
      cats.set(String(sub.id), { id: String(sub.id), name: sub.name || sub.title || "", parent: cname });
      (sub.dishes || []).forEach((d) => dishes.set(String(d.id), { dish: d, categoryId: String(sub.id) }));
    });
  });
  return { dishes, cats };
}

export const catalogCategories = (catalog) =>
  [...catalog.cats.values()].sort((a, b) => (a.parent + a.name).localeCompare(b.parent + b.name));

/* ── Station / course guessing (only a starting point — everything is editable) ── */
const STATION_RULES = [
  [/tandoor|grill|bbq|kebab|tikka|barbecue/i, "Tandoor & Grill"],
  [/naan|roti|bread|kulcha|paratha|bun/i, "Breads"],
  [/starter|appetizer|appetiser|snack|fry|fried|roll|chaat|pakora|finger/i, "Starters & Fry"],
  [/soup|salad/i, "Soups & Salads"],
  [/dessert|sweet|ice ?cream|cake|kulfi|pudding/i, "Desserts"],
  [/drink|beverage|juice|shake|lassi|tea\b|coffee|mocktail|soda|smoothie/i, "Beverages"],
  [/rice|biryani|pulao|noodle|pasta|curry|gravy|main|dal\b|thali|combo/i, "Mains"],
];
const COURSE_RULES = [
  [/drink|beverage|juice|shake|lassi|tea\b|coffee|mocktail|soda|smoothie/i, "beverage"],
  [/dessert|sweet|ice ?cream|cake|kulfi|pudding/i, "dessert"],
  [/starter|appetizer|appetiser|snack|soup|salad|chaat|pakora|finger|tikka|roll/i, "starter"],
  [/naan|roti|bread|kulcha|paratha|raita|side|papad/i, "side"],
];
const firstMatch = (rules, text) => { for (const [re, v] of rules) if (re.test(text)) return v; return null; };

export function resolveMeta(item, catalog, settings) {
  const found = catalog.dishes.get(String(item.dishId));
  const dish = found?.dish;
  const catId = String(item.categoryId ?? found?.categoryId ?? "");
  const cat = catalog.cats.get(catId);
  const catText = `${cat?.parent || ""} ${cat?.name || ""}`;
  const dishText = String(item.dishName || dish?.name || "");

  // precedence: the dish's own field → the settings mapping for its category → a guess from names → default
  const station = dish?.station || settings.categoryStation[catId] || firstMatch(STATION_RULES, catText) || firstMatch(STATION_RULES, dishText) || "General";
  const course = dish?.course || settings.categoryCourse[catId] || firstMatch(COURSE_RULES, catText) || firstMatch(COURSE_RULES, dishText) || "main";
  const prep = Number(dish?.prepMinutes) || Number(settings.categoryPrep[catId]) || Number(settings.defaultTargetMin) || 7;
  return { station, course: COURSE_RANK[course] != null ? course : "main", targetMin: Math.min(120, Math.max(1, prep)) };
}

/* ── Time helpers ───────────────────────────────────────────────────── */
const toMs = (v) => { const t = v ? new Date(v).getTime() : NaN; return Number.isFinite(t) ? t : 0; };
export const orderCreatedMs = (o) => {
  const t = toMs(o.createdAt);
  if (t) return t;
  const d = new Date(o.date || 0); d.setHours(23, 59, 59, 0);
  return Number.isFinite(d.getTime()) ? d.getTime() : 0;
};

export const fmtClock = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/** { level: "ok" | "warn" | "late" | "done", ratio, label } — colour is never the only signal (label + icon are shown too). */
export function urgencyOf(line, now) {
  if (line.status === ST.READY || line.status === ST.SERVED || line.status === ST.CANCELLED) return { level: "done", ratio: 0, label: "" };
  const target = line.targetMin * 60000;
  const elapsed = Math.max(0, now - line.createdMs);
  const ratio = target ? elapsed / target : 0;
  if (elapsed <= target) return { level: ratio >= 0.7 ? "warn" : "ok", ratio, label: `${fmtClock(target - elapsed)} left` };
  return { level: "late", ratio, label: `${fmtClock(elapsed - target)} late` };
}
export const worstOf = (list, now) => list.reduce((w, l) => { const u = urgencyOf(l, now); return u.ratio > w.ratio ? u : w; }, { level: "ok", ratio: 0, label: "" });

/** How long a READY dish has been waiting to go out. */
export function waitOf(readyMs, now) {
  const el = Math.max(0, now - (readyMs || now));
  const level = el >= READY_LATE_MS ? "late" : el >= READY_WARN_MS ? "warn" : "ok";
  return { level, ms: el, label: fmtClock(el) };
}

/* ── Orders → live "tickets" with kitchen-ready dish lines ──────────── */
export function buildTickets(orders, catalog, settingsIn, now = Date.now()) {
  const settings = mergeSettings(settingsIn);
  const out = [];
  (orders || []).forEach((o) => {
    const os = normStatus(o.status);
    if (os === "cancelled" || os === "completed") return;
    const created = orderCreatedMs(o);
    if (!created || now - created > LIVE_WINDOW_MS) return;

    const lines = (o.items || []).map((it, idx) => {
      const meta = resolveMeta(it, catalog, settings);
      const status = normStatus(it.status);
      const flag = it.kitchenFlag && it.kitchenFlag.type ? { type: it.kitchenFlag.type, reason: it.kitchenFlag.reason || "", at: toMs(it.kitchenFlag.at) } : null;
      let createdMs = toMs(it.createdAt) || created;
      // a dish sent back is timed from the moment it was sent back, not from when the guest ordered it
      if (flag?.type === "remake" && flag.at && (status === ST.NEW || status === ST.COOKING)) createdMs = flag.at;
      return {
        key: `${o.id}#${idx}`, orderId: o.id, idx,
        dishId: it.dishId != null ? String(it.dishId) : "", name: it.dishName || it.name || "Dish", qty: itemQty(it),
        status, notes: String(it.notes || "").trim(), size: it.selectedSize || "", spice: it.spiciness || "", custom: !!it.isCustomized,
        station: meta.station, course: meta.course, courseRank: COURSE_RANK[meta.course], targetMin: meta.targetMin,
        createdMs, startedMs: toMs(it.startedAt), readyMs: toMs(it.readyAt || it.pickupAt),
        late: it.pickupStatus === "late", flag,
      };
    });
    const active = lines.filter((l) => l.status !== ST.CANCELLED);
    if (!active.length) return;
    const dishCount = (st) => active.filter((l) => l.status === st).length;
    const qtyOf = (st) => active.filter((l) => l.status === st).reduce((n, l) => n + l.qty, 0);
    out.push({
      id: o.id, order: o, lines, active,
      dineIn: isDineIn(o), table: o.tableNo != null && o.tableNo !== "" ? String(o.tableNo) : "", customer: o.userName || "",
      rush: !!o.priority, createdMs: created, addedLater: active.some((l) => l.createdMs - created > 60000 && !l.flag),
      counts: { new: dishCount(ST.NEW), cooking: dishCount(ST.COOKING), ready: dishCount(ST.READY), served: dishCount(ST.SERVED), total: active.length,
        newQty: qtyOf(ST.NEW), cookingQty: qtyOf(ST.COOKING), readyQty: qtyOf(ST.READY) },
    });
  });
  return out;
}

/* ── Filters ────────────────────────────────────────────────────────── */
export function matchesFilters(ticket, line, f = {}) {
  if (f.mode === "dine" && !ticket.dineIn) return false;
  if (f.mode === "take" && ticket.dineIn) return false;
  if (line) {
    if (f.station && f.station !== "all" && line.station !== f.station) return false;
  }
  const q = String(f.search || "").trim().toLowerCase();
  if (q) {
    const hay = `${ticket.id} ${shortId(ticket.id)} ${ticket.table} ${ticket.customer} ${(line ? [line] : ticket.lines).map((l) => l.name).join(" ")}`.toLowerCase();
    if (!hay.includes(q)) return false;
  }
  return true;
}

/* ═════════ KITCHEN — one card per dish, merged across orders, in two lanes ═════════ */
const batchKey = (l) => [l.dishId || l.name.toLowerCase(), l.size, l.spice, l.custom ? 1 : 0, l.notes.toLowerCase(), l.flag?.type || ""].join("|");   // flagged dishes are never mixed with normal ones

export function buildChef(tickets, filters, now = Date.now()) {
  const map = new Map();
  tickets.forEach((t) => {
    t.lines.forEach((l) => {
      if (l.status !== ST.NEW && l.status !== ST.COOKING) return;
      if (!matchesFilters(t, l, { ...filters, station: "all" })) return;
      const k = `${l.station}::${batchKey(l)}::${l.status}`;
      if (!map.has(k)) map.set(k, { key: k, name: l.name, size: l.size, spice: l.spice, notes: l.notes, custom: l.custom, station: l.station, course: l.course, courseRank: l.courseRank, status: l.status, portions: [], rush: false });
      const b = map.get(k);
      b.portions.push({ line: l, ticket: t });
      if (t.rush) b.rush = true;
    });
  });
  const cards = [...map.values()].map((b) => ({
    ...b,
    qty: b.portions.reduce((n, p) => n + p.line.qty, 0),
    worst: worstOf(b.portions.map((p) => p.line), now),
    oldestMs: Math.min(...b.portions.map((p) => p.line.createdMs)),
    reported: b.portions.find((p) => p.line.flag?.type === "cant_make")?.line.flag || null,
    remake: b.portions.some((p) => p.line.flag?.type === "remake"),
  }));
  const rank = (a, b) => (b.rush - a.rush) || (b.worst.ratio - a.worst.ratio) || (a.courseRank - b.courseRank) || (a.oldestMs - b.oldestMs);
  cards.sort(rank);

  const stationQty = new Map();
  cards.forEach((c) => stationQty.set(c.station, (stationQty.get(c.station) || 0) + c.qty));
  const shown = filters.station && filters.station !== "all" ? cards.filter((c) => c.station === filters.station) : cards;
  return {
    stationQty,                                           // Map(stationName → portions still to make)
    total: cards.reduce((n, c) => n + c.qty, 0),
    start: shown.filter((c) => c.status === ST.NEW),
    cooking: shown.filter((c) => c.status === ST.COOKING),
  };
}

/* ═════════ SERVICE — what is ready to go out ═════════ */
export function canServeNow(ticket, settingsIn) {
  const s = mergeSettings(settingsIn);
  const policy = ticket.dineIn ? s.servePolicy.dineIn : s.servePolicy.takeaway;
  if (policy !== "hold") return { ok: true, waitingOn: 0 };
  const waiting = ticket.active.filter((l) => l.status === ST.NEW || l.status === ST.COOKING).length;
  return { ok: waiting === 0, waitingOn: waiting };
}

export function buildService(tickets, filters, settingsIn, now = Date.now()) {
  const ready = tickets
    .filter((t) => t.counts.ready > 0 && matchesFilters(t, null, { ...filters, station: "all" }))
    .map((t) => {
      const readyLines = t.active.filter((l) => l.status === ST.READY);
      const readySince = Math.min(...readyLines.map((l) => l.readyMs || now));
      const pending = t.active.filter((l) => l.status === ST.NEW || l.status === ST.COOKING);
      return { ...t, readyLines, pending, readySince, serve: canServeNow(t, settingsIn), wait: waitOf(readySince, now) };
    })
    .sort((a, b) => (b.rush - a.rush) || (a.readySince - b.readySince));

  const coming = tickets
    .filter((t) => t.counts.ready === 0 && (t.counts.cooking > 0 || t.counts.new > 0) && matchesFilters(t, null, { ...filters, station: "all" }))
    .map((t) => ({ ...t, worst: worstOf(t.active, now) }))
    .sort((a, b) => (b.rush - a.rush) || (b.worst.ratio - a.worst.ratio));

  const alerts = [];
  tickets.forEach((t) => t.active.forEach((l) => {
    if (l.flag?.type === "cant_make" && l.status !== ST.SERVED) alerts.push({ ticket: t, line: l });
  }));
  return { ready, coming, alerts };
}

/* ═════════ BOARD — every order, in three stages ═════════ */
export function buildBoard(tickets, filters, now = Date.now()) {
  const cols = { waiting: [], progress: [], ready: [] };
  tickets.forEach((t) => {
    if (!matchesFilters(t, null, { ...filters, station: "all" })) return;
    const w = worstOf(t.active, now);
    const done = t.counts.ready + t.counts.served;
    const item = { ...t, worst: w, flagged: t.active.some((l) => l.flag?.type === "cant_make") };
    if (done === t.counts.total && t.counts.ready > 0) cols.ready.push(item);
    else if (t.counts.cooking === 0 && done === 0) cols.waiting.push(item);
    else cols.progress.push(item);
  });
  const by = (a, b) => (b.rush - a.rush) || (b.worst.ratio - a.worst.ratio) || (a.createdMs - b.createdMs);
  cols.waiting.sort(by); cols.progress.sort(by);
  cols.ready.sort((a, b) => (b.rush - a.rush) || (a.createdMs - b.createdMs));
  return cols;
}

/** Small orders still waiting behind big ones — the exact case the KDS exists to prevent. */
export function waitingSmallOrders(tickets, now = Date.now(), maxDishes = 3) {
  return tickets
    .filter((t) => t.counts.total <= maxDishes && t.counts.cooking === 0 && t.counts.ready === 0 && t.counts.served === 0)
    .map((t) => ({ ticket: t, w: worstOf(t.active, now) }))
    .filter((x) => x.w.ratio >= 0.5)
    .sort((a, b) => b.w.ratio - a.w.ratio)
    .map((x) => ({ ...x.ticket, worst: x.w }));
}

/* ── Header numbers ─────────────────────────────────────────────────── */
export function buildStats(tickets, now = Date.now()) {
  let toStart = 0, cooking = 0, ready = 0, late = 0, oldest = null;
  tickets.forEach((t) => t.active.forEach((l) => {
    if (l.status === ST.NEW) toStart += l.qty;
    else if (l.status === ST.COOKING) cooking += l.qty;
    else if (l.status === ST.READY) ready += l.qty;
    if (l.status === ST.NEW || l.status === ST.COOKING) {
      const el = now - l.createdMs;
      if (urgencyOf(l, now).level === "late") late += 1;
      if (!oldest || el > oldest.ms) oldest = { ms: el, orderId: t.id };
    }
  }));
  return { toStart, cooking, ready, late, oldest };
}

/* ── Applying changes locally (optimistic; the server's reply replaces it) ── */
export const toChanges = (lines, to) => lines.map((l) => ({ orderId: l.orderId, itemIndex: l.idx, from: l.status, targetMin: l.targetMin, to }));

export function deriveOrderStatus(items, current) {
  if (normStatus(current) === "cancelled") return "cancelled";
  const active = (items || []).filter((i) => normStatus(i.status) !== "cancelled");
  if (!active.length) return "cancelled";
  if (active.every((i) => normStatus(i.status) === "completed")) return "completed";
  if (active.some((i) => ["preparing", "service pickup"].includes(normStatus(i.status)))) return "preparing";
  return "placed";
}

export function applyChangesLocally(orders, changes, to, nowIso = new Date().toISOString()) {
  const byOrder = new Map();
  changes.forEach((c) => { if (!byOrder.has(c.orderId)) byOrder.set(c.orderId, []); byOrder.get(c.orderId).push(c); });
  return (orders || []).map((o) => {
    const mine = byOrder.get(o.id);
    if (!mine) return o;
    const items = (o.items || []).map((it, idx) => {
      const c = mine.find((m) => m.itemIndex === idx);
      if (!c) return it;
      const next = { ...it, status: to };
      if (to === ST.COOKING && c.from === ST.NEW) next.startedAt = nowIso;
      if (to === ST.READY && c.from === ST.COOKING) {
        next.pickupAt = nowIso; next.readyAt = nowIso;
        const start = toMs(it.createdAt) || toMs(o.createdAt);
        next.pickupStatus = Date.now() - start <= (c.targetMin || 7) * 60000 ? "on_time" : "late";
      }
      if (to === ST.COOKING && c.from === ST.READY) { delete next.pickupAt; delete next.readyAt; delete next.pickupStatus; }
      if (to === ST.NEW) delete next.startedAt;
      if (to === ST.SERVED) next.servedAt = nowIso;
      if (to === ST.READY && c.from === ST.SERVED) delete next.servedAt;
      return next;
    });
    return { ...o, items, status: deriveOrderStatus(items, o.status) };
  });
}

export function applyFlagLocally(orders, targets, flag, nowIso = new Date().toISOString()) {
  const set = new Set(targets.map((t) => `${t.orderId}#${t.itemIndex}`));
  return (orders || []).map((o) => {
    if (!targets.some((t) => t.orderId === o.id)) return o;
    const items = (o.items || []).map((it, idx) => {
      if (!set.has(`${o.id}#${idx}`)) return it;
      const next = { ...it };
      if (flag) next.kitchenFlag = { type: flag.type, reason: flag.reason || "", at: nowIso }; else delete next.kitchenFlag;
      return next;
    });
    return { ...o, items };
  });
}
