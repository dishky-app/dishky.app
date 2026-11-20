/**
 * waste.js — waste management.
 *
 * Staff log every bit of food / ingredient / packaging that is thrown away: what, how much, why, at which stage, with an
 * optional photo. The server prices it (quantity × unit cost) and pushes every change to all open admin screens in real
 * time (`data-change` events, resource "waste").
 *
 *   • Entries   — one document per wasted item. When the reason or the stage is "Other", the person says what it was
 *                 (reasonOther / stageOther).
 *   • Settings  — per branch: monthly waste budget (₹).
 *   • Summary   — totals, by reason / stage / type / day, top wasted items, change vs the previous period, month-to-date
 *                 spend against the budget.
 *
 * Stored in the schemaless tenant-scoped collections `wasteEntries` and `wasteSettings`. Money is rupees with two
 * decimals; cost is always computed here, never trusted from the browser.
 *
 *   GET    /waste?from=&to=&reason=&type=&search=&venueId=   list (newest first, max 1000)
 *   GET    /waste/summary?from=&to=&venueId=
 *   GET    /waste/settings?venueId=             PUT /waste/settings   (Super Admin / Manager)
 *   GET    /waste/meta                          reasons, stages, types, units
 *   GET    /waste/:id
 *   POST   /waste                               log an entry
 *   PUT    /waste/:id                           edit (a manager, or the person who logged it)
 *   DELETE /waste/:id                           Super Admin / Manager
 */
const express = require("express");
const crypto = require("crypto");
const { getModel } = require("../../core/genericModel");
const { asPlainString, safeErrorMessage, validateOptionalDataUrlFile } = require("../../core/validation");

const REASONS = [
  { key: "expired", label: "Expired" },
  { key: "spoilage", label: "Spoiled / gone bad" },
  { key: "overproduction", label: "Over-production" },
  { key: "preparation_loss", label: "Preparation loss" },
  { key: "plate_waste", label: "Plate waste (left by guest)" },
  { key: "customer_return", label: "Returned by customer" },
  { key: "wrong_order", label: "Wrong / remade order" },
  { key: "spillage", label: "Spillage / dropped" },
  { key: "damaged", label: "Damaged packaging" },
  { key: "quality_reject", label: "Quality reject" },
  { key: "other", label: "Other" },
];
const STAGES = [
  { key: "storage", label: "Storage" },
  { key: "preparation", label: "Preparation" },
  { key: "cooking", label: "Cooking" },
  { key: "service", label: "Service / counter" },
  { key: "customer", label: "Customer side" },
  { key: "other", label: "Other" },
];
const TYPES = [
  { key: "ingredient", label: "Ingredient" },
  { key: "dish", label: "Prepared dish" },
  { key: "packaging", label: "Packaging" },
  { key: "other", label: "Other" },
];
const UNITS = ["kg", "g", "l", "ml", "pcs", "portion"];
const REASON_KEYS = REASONS.map((r) => r.key), STAGE_KEYS = STAGES.map((r) => r.key), TYPE_KEYS = TYPES.map((r) => r.key);
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

const bad = (message, code, status = 400) => Object.assign(new Error(message), { status, code, expose: true });
const r2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
const r3 = (n) => Math.round((Number(n) + Number.EPSILON) * 1000) / 1000;
const str = (v, max) => asPlainString(v).replace(/\s+/g, " ").trim().slice(0, max);
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const today = () => new Date().toISOString().slice(0, 10);
const addDays = (d, n) => { const x = new Date(`${d}T00:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const daysBetween = (a, b) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 864e5) + 1;

function scopeFilter(req) {
  if (req.admin.roleGroup === "Super Admin") { const venueId = asPlainString(req.query.venueId); return venueId ? { venueId } : {}; }
  return { venueId: req.admin.venueId };
}
function venueForCreate(req) {
  if (req.admin.roleGroup === "Super Admin") return asPlainString(req.body.venueId) || asPlainString(req.query.venueId) || null;
  return req.admin.venueId;
}
const isManager = (req) => req.admin.roleGroup === "Super Admin" || req.admin.roleGroup === "Manager";

function num(v, label, { required = false, positive = false, max = 1e9 } = {}) {
  if (v === "" || v === undefined || v === null) { if (required) throw bad(`${label} is required`, "REQUIRED"); return null; }
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0 || n > max || (positive && n <= 0)) throw bad(`${label} must be ${positive ? "greater than 0" : "0 or more"}`, "BAD_NUMBER");
  return n;
}

/** Clean + validate an entry body and add the derived cost. */
function build(body) {
  const date = asPlainString(body.date);
  if (!DATE_RE.test(date) || Number.isNaN(Date.parse(date))) throw bad("Choose the date of the waste", "BAD_DATE");
  if (date > addDays(today(), 1)) throw bad("The date cannot be in the future", "BAD_DATE");
  const itemName = str(body.itemName, 120);
  if (!itemName) throw bad("Say what was wasted", "REQUIRED");
  const reason = asPlainString(body.reason);
  if (!REASON_KEYS.includes(reason)) throw bad("Choose a reason", "BAD_REASON");
  const reasonOther = reason === "other" ? str(body.reasonOther, 80) : "";
  if (reason === "other" && !reasonOther) throw bad("Say what the other reason is", "REQUIRED");
  const stage = STAGE_KEYS.includes(body.stage) ? body.stage : "preparation";
  const stageOther = stage === "other" ? str(body.stageOther, 80) : "";
  if (stage === "other" && !stageOther) throw bad("Say where else it happened", "REQUIRED");
  const quantity = r3(num(body.quantity, "Quantity", { required: true, positive: true, max: 1e6 }));
  const unit = UNITS.includes(body.unit) ? body.unit : "kg";
  const unitCost = r2(num(body.unitCost, "Cost per unit", { max: 1e7 }) || 0);
  const time = TIME_RE.test(asPlainString(body.time)) ? asPlainString(body.time) : "";
  const out = {
    date, time, itemName,
    itemType: TYPE_KEYS.includes(body.itemType) ? body.itemType : "ingredient",
    itemId: str(body.itemId, 80),
    quantity, unit, unitCost, cost: r2(quantity * unitCost),
    reason, reasonOther,
    stage, stageOther,
    notes: str(body.notes, 500),
  };
  if (body.photo !== undefined) {
    if (!body.photo) { out.photo = ""; out.photoType = ""; }
    else {
      const chk = validateOptionalDataUrlFile(body.photo);
      if (!chk.ok || !chk.mimeType || !chk.mimeType.startsWith("image/")) throw bad(chk.error || "The photo must be an image", "BAD_PHOTO");
      out.photo = body.photo; out.photoType = chk.mimeType;
    }
  }
  return out;
}

function buildRouter({ requireAuth, requireRole, logAudit, emitChange }) {
  const router = express.Router();
  const Entries = () => getModel("wasteEntries");
  const Settings = () => getModel("wasteSettings");
  const mgr = requireRole("Super Admin", "Manager");
  const audit = (req, id, action, after) => { try { logAudit && logAudit(req, { action, resource: "wasteEntries", targetId: id, after }); } catch { /* best effort */ } };
  const fail = (res, err) => {
    if (err && err.expose) return res.status(err.status || 400).json({ error: err.message, code: err.code });
    console.error("waste", err && err.message); res.status(500).json({ error: safeErrorMessage(err) });
  };
  // List rows leave the photo out (it can be large); the single-entry call includes it.
  const view = (d, withPhoto = false) => { const { _id, __v, restaurantId, photo, status, reviewedBy, reviewedByName, reviewedAt, reviewNote, ...rest } = d;   // status / review fields: removed feature, old documents may still carry them
   return withPhoto ? { ...rest, photo: photo || "" } : { ...rest, hasPhoto: !!photo }; };
  const push = (action, doc) => { try { emitChange && emitChange("waste", action, view(doc)); } catch { /* realtime is best effort */ } };
  const find = (req) => Entries().findOne({ id: asPlainString(req.params.id), ...scopeFilter(req) }).lean();
  const settingsFor = async (venueId) => {
    const s = venueId ? await Settings().findOne({ id: `waste_settings_${venueId}` }).lean() : null;
    return { monthlyBudget: s && s.monthlyBudget != null ? s.monthlyBudget : 0 };
  };

  function rangeQuery(req) {
    const q = { ...scopeFilter(req) };
    const from = asPlainString(req.query.from), to = asPlainString(req.query.to);
    if ((from && !DATE_RE.test(from)) || (to && !DATE_RE.test(to))) throw bad("Dates must be YYYY-MM-DD", "BAD_DATE");
    if (from || to) q.date = { ...(from ? { $gte: from } : {}), ...(to ? { $lte: to } : {}) };
    return { q, from, to };
  }

  router.get("/meta", requireAuth, (_req, res) => res.json({ reasons: REASONS, stages: STAGES, types: TYPES, units: UNITS }));

  router.get("/settings", requireAuth, async (req, res) => {
    try { res.json(await settingsFor(scopeFilter(req).venueId || asPlainString(req.query.venueId))); } catch (err) { fail(res, err); }
  });
  router.put("/settings", requireAuth, mgr, async (req, res) => {
    try {
      const venueId = venueForCreate(req);
      if (!venueId) return res.status(400).json({ error: "venueId is required (Super Admin must specify one)", code: "VENUE_REQUIRED" });
      const monthlyBudget = r2(num(req.body.monthlyBudget, "Monthly budget", { max: 1e9 }) || 0);
      const id = `waste_settings_${venueId}`;
      const set = { monthlyBudget, updatedAt: new Date().toISOString(), updatedByName: req.admin.name };
      await Settings().updateOne({ id }, { $set: set, $unset: { approvalThreshold: "" }, $setOnInsert: { id, venueId } }, { upsert: true });
      audit(req, id, "settings", { monthlyBudget });
      try { emitChange && emitChange("waste", "settings", { id, venueId, monthlyBudget }); } catch { /* best effort */ }
      res.json({ monthlyBudget });
    } catch (err) { fail(res, err); }
  });

  router.get("/summary", requireAuth, async (req, res) => {
    try {
      const { q, from: f, to: t } = rangeQuery(req);
      const to = t || today();
      const from = f || addDays(to, -29);
      q.date = { $gte: from, $lte: to };
      const rows = (await Entries().find(q).select("-photo").limit(5000).lean());
      const agg = (key, labels) => {
        const m = new Map();
        rows.forEach((r) => { const k = r[key] || "other"; const x = m.get(k) || { key: k, label: (labels.find((l) => l.key === k) || {}).label || k, cost: 0, entries: 0 }; x.cost += r.cost || 0; x.entries += 1; m.set(k, x); });
        return [...m.values()].map((x) => ({ ...x, cost: r2(x.cost) })).sort((a, b) => b.cost - a.cost);
      };
      const byDayMap = new Map();
      for (let d = from, i = 0; d <= to && i < 800; d = addDays(d, 1), i++) byDayMap.set(d, { date: d, cost: 0, entries: 0 });
      rows.forEach((r) => { const x = byDayMap.get(r.date); if (x) { x.cost += r.cost || 0; x.entries += 1; } });
      const items = new Map();
      rows.forEach((r) => {
        const k = `${r.itemType}:${String(r.itemName).toLowerCase()}`;
        const x = items.get(k) || { itemName: r.itemName, itemType: r.itemType, unit: r.unit, quantity: 0, cost: 0, entries: 0, mixedUnits: false };
        if (x.unit !== r.unit) x.mixedUnits = true;
        x.quantity += r.quantity || 0; x.cost += r.cost || 0; x.entries += 1; items.set(k, x);
      });
      const total = r2(rows.reduce((s, r) => s + (r.cost || 0), 0));
      // previous period of the same length, for the trend arrow
      const len = daysBetween(from, to);
      const prevTo = addDays(from, -1), prevFrom = addDays(prevTo, -(len - 1));
      const prevRows = await Entries().find({ ...scopeFilter(req), date: { $gte: prevFrom, $lte: prevTo } }).select("cost").limit(5000).lean();
      const prevTotal = r2(prevRows.reduce((s, r) => s + (r.cost || 0), 0));
      // month-to-date against the budget (month of the "to" date)
      const monthStart = `${to.slice(0, 7)}-01`;
      const monthRows = await Entries().find({ ...scopeFilter(req), date: { $gte: monthStart, $lte: to } }).select("cost").limit(5000).lean();
      const settings = await settingsFor(scopeFilter(req).venueId || asPlainString(req.query.venueId));
      const monthSpend = r2(monthRows.reduce((s, r) => s + (r.cost || 0), 0));
      res.json({
        from, to, days: len, total, entries: rows.length, avgPerDay: r2(total / len), prevTotal,
        changePct: prevTotal ? r2(((total - prevTotal) / prevTotal) * 100) : null,
        month: { start: monthStart, spend: monthSpend, budget: settings.monthlyBudget, usedPct: settings.monthlyBudget ? r2((monthSpend / settings.monthlyBudget) * 100) : null },
        byReason: agg("reason", REASONS), byStage: agg("stage", STAGES), byType: agg("itemType", TYPES),
        byDay: [...byDayMap.values()].map((x) => ({ ...x, cost: r2(x.cost) })),
        topItems: [...items.values()].map((x) => ({ ...x, quantity: r3(x.quantity), cost: r2(x.cost) })).sort((a, b) => b.cost - a.cost).slice(0, 10),
        settings,
      });
    } catch (err) { fail(res, err); }
  });

  router.get("/", requireAuth, async (req, res) => {
    try {
      const { q } = rangeQuery(req);
      const reason = asPlainString(req.query.reason), type = asPlainString(req.query.type), search = str(req.query.search, 80);
      if (reason) q.reason = reason;
      if (type) q.itemType = type;
      if (search) q.$or = [{ itemName: { $regex: esc(search), $options: "i" } }, { notes: { $regex: esc(search), $options: "i" } }, { recordedByName: { $regex: esc(search), $options: "i" } }];
      const rows = await Entries().find(q).select("-photo").sort({ date: -1, createdAt: -1 }).limit(1000).lean();
      // photo was left out of the query, so flag it separately
      const withPhoto = new Set((await Entries().find({ ...q, photo: { $nin: ["", null] } }).select("id").limit(1000).lean()).map((d) => d.id));
      res.json(rows.map((d) => ({ ...view(d), hasPhoto: withPhoto.has(d.id) })));
    } catch (err) { fail(res, err); }
  });

  router.get("/:id", requireAuth, async (req, res) => {
    try { const d = await find(req); if (!d) return res.status(404).json({ error: "Entry not found" }); res.json(view(d, true)); } catch (err) { fail(res, err); }
  });

  router.post("/", requireAuth, async (req, res) => {
    try {
      const venueId = venueForCreate(req);
      if (!venueId) return res.status(400).json({ error: "venueId is required (Super Admin must specify one)", code: "VENUE_REQUIRED" });
      const data = build(req.body);
      const now = new Date().toISOString();
      const doc = {
        id: `waste_${crypto.randomBytes(8).toString("hex")}`, venueId, ...data,
        recordedBy: req.admin.id, recordedByName: (isManager(req) && str(req.body && req.body.recordedByName, 80)) || req.admin.name, createdAt: now, updatedAt: now,
      };
      await Entries().create(doc);
      audit(req, doc.id, "create", { itemName: doc.itemName, cost: doc.cost });
      push("created", doc);
      res.status(201).json(view(doc, true));
    } catch (err) { fail(res, err); }
  });

  router.put("/:id", requireAuth, async (req, res) => {
    try {
      const cur = await find(req);
      if (!cur) return res.status(404).json({ error: "Entry not found" });
      const own = cur.recordedBy === req.admin.id;
      if (!isManager(req) && !own) return res.status(403).json({ error: "Only a manager can change this entry", code: "FORBIDDEN" });
      const data = build({ ...req.body, date: req.body.date || cur.date });
      const set = { ...data, updatedAt: new Date().toISOString(), updatedByName: req.admin.name };
      await Entries().updateOne({ id: cur.id }, { $set: set, $unset: { status: "", reviewedBy: "", reviewedByName: "", reviewedAt: "", reviewNote: "" } });
      const next = { ...cur, ...set };
      audit(req, cur.id, "update", { cost: next.cost });
      push("updated", next);
      res.json(view(next, true));
    } catch (err) { fail(res, err); }
  });

  router.delete("/:id", requireAuth, mgr, async (req, res) => {
    try {
      const cur = await find(req);
      if (!cur) return res.status(404).json({ error: "Entry not found" });
      await Entries().deleteOne({ id: cur.id });
      audit(req, cur.id, "delete", { itemName: cur.itemName });
      push("deleted", cur);
      res.json({ success: true });
    } catch (err) { fail(res, err); }
  });

  return router;
}

module.exports = { buildRouter, REASONS, STAGES, TYPES, UNITS };
