/**
 * opening.js — the daily opening checklist (the start-of-day twin of closing.js).
 *
 * Whoever opens the restaurant records, once per branch per day:
 *   • the opening time
 *   • cash float counted in the drawer (compared with what the previous closing left in hand)
 *   • gas cylinders  — balance in each cylinder at opening (compared with the previous closing's balance)
 *   • electricity    — opening meter reading per EB connection (compared with the previous closing's reading)
 *   • a tick list of opening checks (doors unlocked, fridges running, kitchen clean, POS on …) plus notes
 *
 * Same rules as the closing checklist: a draft until submitted, a submitted one is locked and only a Super Admin / Manager
 * can reopen it. Stored in the schemaless tenant-scoped collection `openingChecklists` (one document per branch + date,
 * id `opening_<venueId>_<date>`). Derived figures (cash variance, gas change, overnight EB use) are computed here.
 *
 *   GET    /opening?from=&to=&venueId=      list
 *   GET    /opening/prefill?date=&venueId=  the template for a new day, carried over from the previous closing
 *   GET    /opening/:id
 *   POST   /opening                         create a draft for { date, ... }
 *   PUT    /opening/:id                     update a draft
 *   POST   /opening/:id/submit              lock it
 *   POST   /opening/:id/reopen              Super Admin / Manager
 *   DELETE /opening/:id                     Super Admin / Manager, drafts only
 */
const express = require("express");
const { getModel } = require("../../core/genericModel");
const { asPlainString, safeErrorMessage } = require("../../core/validation");

const DEFAULT_CHECKS = [
  "Doors, windows and shutters unlocked",
  "Lights, fans and AC switched on",
  "Refrigerators and freezers running at the right temperature",
  "Kitchen and dining area clean and set up",
  "Gas cylinder regulators checked, no leaks",
  "POS and printers switched on",
  "Cash float counted",
  "Staff attendance taken",
];
const CYL_TYPES = ["LPG 19 kg", "LPG 14.2 kg", "LPG 5 kg", "Other"];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const MAX_ROWS = 40;

const bad = (message, code, status = 400) => Object.assign(new Error(message), { status, code, expose: true });
const r2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
const r3 = (n) => Math.round((Number(n) + Number.EPSILON) * 1000) / 1000;
const str = (v, max) => asPlainString(v).replace(/\s+/g, " ").trim().slice(0, max);

function num(v, label, { required = false, max = 1e9 } = {}) {
  if (v === "" || v === undefined || v === null) { if (required) throw bad(`${label} is required`, "REQUIRED"); return null; }
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0 || n > max) throw bad(`${label} must be a number of 0 or more`, "BAD_NUMBER");
  return n;
}

function scopeFilter(req) {
  if (req.admin.roleGroup === "Super Admin") { const venueId = asPlainString(req.query.venueId); return venueId ? { venueId } : {}; }
  return { venueId: req.admin.venueId };
}
function venueForCreate(req) {
  if (req.admin.roleGroup === "Super Admin") return asPlainString(req.body.venueId) || asPlainString(req.query.venueId) || null;
  return req.admin.venueId;
}

/** The most recent closing before `beforeDate` (what the day was left like). */
async function lastClosing(venueId, beforeDate) {
  return getModel("closingChecklists").findOne({ venueId, date: { $lt: beforeDate } }).sort({ date: -1 }).lean();
}

async function build(body, { venueId, date }) {
  const prev = await lastClosing(venueId, date);
  const prevCyl = new Map(((prev && prev.cylinders) || []).map((c) => [String(c.label).toLowerCase(), c.remainingKg]));
  const prevEb = new Map(((prev && prev.electricity) || []).map((m) => [String(m.label).toLowerCase(), m.reading]));
  const cylinders = (Array.isArray(body.cylinders) ? body.cylinders : []).slice(0, MAX_ROWS).map((c, i) => {
    const label = str(c.label, 60);
    if (!label) throw bad(`Cylinder ${i + 1}: enter the cylinder name`, "REQUIRED");
    if (!CYL_TYPES.includes(c.type)) throw bad(`${label}: choose the cylinder type`, "REQUIRED");
    const remainingKg = r3(num(c.remainingKg, `${label}: gas balance`, { required: true, max: 1000 }));
    const previousKg = prevCyl.has(label.toLowerCase()) ? prevCyl.get(label.toLowerCase()) : null;
    return { label, type: c.type, remainingKg, previousKg, changeKg: previousKg == null ? null : r3(remainingKg - previousKg), inUse: !!c.inUse, notes: str(c.notes, 200) };
  });
  if (!cylinders.length) throw bad("Add at least one gas cylinder", "REQUIRED");
  const seen = new Set();
  const electricity = (Array.isArray(body.electricity) ? body.electricity : []).slice(0, MAX_ROWS).map((m, i) => {
    const label = str(m.label, 60);
    if (!label) throw bad(`EB connection ${i + 1}: enter the connection name`, "REQUIRED");
    if (!str(m.serviceNo, 40)) throw bad(`${label}: enter the service number`, "REQUIRED");
    if (seen.has(label.toLowerCase())) throw bad(`EB connection "${label}" is listed twice`, "DUPLICATE");
    seen.add(label.toLowerCase());
    const reading = r2(num(m.reading, `${label}: meter reading`, { required: true, max: 1e9 }));
    const previousReading = prevEb.has(label.toLowerCase()) ? prevEb.get(label.toLowerCase()) : null;
    const reset = !!m.meterReset;
    if (previousReading != null && reading < previousReading && !reset) throw bad(`${label}: the reading (${reading}) is lower than the last closing reading (${previousReading}). If the meter was replaced, tick "meter replaced".`, "READING_LOWER");
    return { label, serviceNo: str(m.serviceNo, 40), reading, previousReading, meterReset: reset, overnightUse: previousReading != null && !reset ? r2(reading - previousReading) : null };
  });
  if (!electricity.length) throw bad("Add at least one EB connection", "REQUIRED");
  const c = body.cash || {};
  const counted = c.openingFloat !== "" && c.openingFloat !== undefined && c.openingFloat !== null;
  const expectedFloat = prev && prev.cash && prev.cash.countedAny ? r2(prev.cash.cashInHand) : null;
  const openingFloat = r2(num(c.openingFloat, "Cash float counted", { required: true, max: 1e9 }) || 0);
  const cash = { openingFloat, expectedFloat, variance: expectedFloat == null ? null : r2(openingFloat - expectedFloat), countedAny: counted };
  const openedAt = asPlainString(body.openedAt);
  if (!TIME_RE.test(openedAt)) throw bad("Choose the opening time", "REQUIRED");
  const checks = (Array.isArray(body.checks) ? body.checks : DEFAULT_CHECKS.map((label) => ({ label, done: false }))).slice(0, 60).map((x) => ({ label: str(x.label, 120), done: !!x.done })).filter((x) => x.label);
  return { openedAt, cylinders, electricity, cash, checks, notes: str(body.notes, 2000), closingDateUsed: prev ? prev.date : null };
}

function buildRouter({ requireAuth, requireRole, logAudit, emitChange }) {
  const router = express.Router();
  const Model = () => getModel("openingChecklists");
  const mgr = requireRole("Super Admin", "Manager");
  const audit = (req, id, action, after) => { try { logAudit && logAudit(req, { action, resource: "openingChecklists", targetId: id, after }); } catch { /* best effort */ } };
  const fail = (res, err) => {
    if (err && err.expose) return res.status(err.status || 400).json({ error: err.message, code: err.code });
    console.error("opening", err && err.message); res.status(500).json({ error: safeErrorMessage(err) });
  };
  const view = (d) => { const { _id, __v, restaurantId, ...rest } = d; return rest; };
  const find = (req) => Model().findOne({ id: asPlainString(req.params.id), ...scopeFilter(req) }).lean();

  router.get("/", requireAuth, async (req, res) => {
    try {
      const q = { ...scopeFilter(req) };
      const from = asPlainString(req.query.from), to = asPlainString(req.query.to);
      if ((from && !DATE_RE.test(from)) || (to && !DATE_RE.test(to))) return res.status(400).json({ error: "Dates must be YYYY-MM-DD" });
      if (from || to) q.date = { ...(from ? { $gte: from } : {}), ...(to ? { $lte: to } : {}) };
      const rows = await Model().find(q).sort({ date: -1 }).limit(400).lean();
      res.json(rows.map(view));
    } catch (err) { fail(res, err); }
  });

  router.get("/prefill", requireAuth, async (req, res) => {
    try {
      const venueId = scopeFilter(req).venueId || asPlainString(req.query.venueId);
      const date = asPlainString(req.query.date);
      if (!venueId) return res.status(400).json({ error: "venueId is required", code: "VENUE_REQUIRED" });
      if (!DATE_RE.test(date)) return res.status(400).json({ error: "date must be YYYY-MM-DD" });
      const prev = await lastClosing(venueId, date);
      res.json({
        date, venueId, cylinderTypes: CYL_TYPES,
        closingDate: prev ? prev.date : null,
        expectedFloat: prev && prev.cash && prev.cash.countedAny ? prev.cash.cashInHand : null,
        cylinders: prev ? (prev.cylinders || []).map((c) => ({ label: c.label, type: c.type, remainingKg: "", previousKg: c.remainingKg, inUse: !!c.inUse, notes: "" })) : [],
        electricity: prev ? (prev.electricity || []).map((m) => ({ label: m.label, serviceNo: m.serviceNo || "", reading: "", previousReading: m.reading, meterReset: false })) : [],
        checks: DEFAULT_CHECKS.map((label) => ({ label, done: false })),
      });
    } catch (err) { fail(res, err); }
  });

  router.get("/:id", requireAuth, async (req, res) => {
    try { const d = await find(req); if (!d) return res.status(404).json({ error: "Checklist not found" }); res.json(view(d)); } catch (err) { fail(res, err); }
  });

  router.post("/", requireAuth, async (req, res) => {
    try {
      const venueId = venueForCreate(req);
      if (!venueId) return res.status(400).json({ error: "venueId is required (Super Admin must specify one)", code: "VENUE_REQUIRED" });
      const date = asPlainString(req.body.date);
      if (!DATE_RE.test(date) || Number.isNaN(Date.parse(date))) return res.status(400).json({ error: "Choose the opening date" });
      if (date > new Date(Date.now() + 24 * 3600 * 1000).toISOString().slice(0, 10)) return res.status(400).json({ error: "The opening date cannot be in the future" });
      const id = `opening_${venueId}_${date}`;
      if (await Model().exists({ id })) return res.status(409).json({ error: "An opening checklist already exists for this branch and date. Open it instead.", code: "EXISTS", id });
      const data = await build(req.body, { venueId, date });
      const doc = { id, venueId, date, status: "draft", ...data, createdBy: req.admin.id, createdByName: req.admin.name, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
      await Model().create(doc);
      audit(req, id, "create", { date });
      emitChange && emitChange("openingChecklists", "create", doc);
      res.status(201).json(view(doc));
    } catch (err) { fail(res, err); }
  });

  router.put("/:id", requireAuth, async (req, res) => {
    try {
      const cur = await find(req);
      if (!cur) return res.status(404).json({ error: "Checklist not found" });
      if (cur.status !== "draft") return res.status(409).json({ error: "This checklist is submitted. Ask a manager to reopen it.", code: "LOCKED" });
      const data = await build(req.body, { venueId: cur.venueId, date: cur.date });
      const set = { ...data, updatedAt: new Date().toISOString(), updatedByName: req.admin.name };
      await Model().updateOne({ id: cur.id, status: "draft" }, { $set: set });
      audit(req, cur.id, "update", {});
      res.json(view({ ...cur, ...set }));
    } catch (err) { fail(res, err); }
  });

  router.post("/:id/submit", requireAuth, async (req, res) => {
    try {
      const cur = await find(req);
      if (!cur) return res.status(404).json({ error: "Checklist not found" });
      if (cur.status !== "draft") return res.status(409).json({ error: "Already submitted", code: "LOCKED" });
      const open = (cur.checks || []).filter((c) => !c.done).map((c) => c.label);
      if (open.length) return res.status(400).json({ error: `Tick every opening check before submitting: ${open.join("; ")}`, code: "CHECKS_OPEN" });
      if (!cur.cash || !cur.cash.countedAny) return res.status(400).json({ error: "Enter the cash float counted before submitting", code: "CASH_REQUIRED" });
      const set = { status: "submitted", submittedAt: new Date().toISOString(), submittedBy: req.admin.id, submittedByName: req.admin.name };
      const r = await Model().updateOne({ id: cur.id, status: "draft" }, { $set: set });
      if (!r.modifiedCount && !r.nModified) return res.status(409).json({ error: "Already submitted", code: "LOCKED" });
      audit(req, cur.id, "submit", {});
      emitChange && emitChange("openingChecklists", "update", { ...cur, ...set });
      res.json(view({ ...cur, ...set }));
    } catch (err) { fail(res, err); }
  });

  router.post("/:id/reopen", requireAuth, mgr, async (req, res) => {
    try {
      const cur = await find(req);
      if (!cur) return res.status(404).json({ error: "Checklist not found" });
      if (cur.status !== "submitted") return res.status(409).json({ error: "Only a submitted checklist can be reopened" });
      const set = { status: "draft", reopenedAt: new Date().toISOString(), reopenedByName: req.admin.name };
      await Model().updateOne({ id: cur.id, status: "submitted" }, { $set: set });
      audit(req, cur.id, "reopen", {});
      res.json(view({ ...cur, ...set }));
    } catch (err) { fail(res, err); }
  });

  router.delete("/:id", requireAuth, mgr, async (req, res) => {
    try {
      const cur = await find(req);
      if (!cur) return res.status(404).json({ error: "Checklist not found" });
      if (cur.status !== "draft") return res.status(409).json({ error: "Only a draft can be deleted. Reopen it first.", code: "LOCKED" });
      await Model().deleteOne({ id: cur.id, status: "draft" });
      audit(req, cur.id, "delete", {});
      res.json({ success: true });
    } catch (err) { fail(res, err); }
  });

  return router;
}

module.exports = { buildRouter, DEFAULT_CHECKS };
