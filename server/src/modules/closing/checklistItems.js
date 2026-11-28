/**
 * checklistItems.js — the customisable tick lists of the daily opening and closing checklists.
 *
 * Each branch has its own list per kind ("opening" | "closing"). An item is { id, venueId, kind, label, priority, order }.
 * Priority is "high" | "medium" | "low". A branch that has never edited its list gets the defaults below (seeded on first use).
 * A checklist stores a SNAPSHOT of the items when it is created ({ itemId, label, priority, done, reason }), so editing or
 * deleting an item never changes a checklist that was already filled in.
 *
 *   GET    /checklist-items?kind=&venueId=   list (every signed-in user)
 *   POST   /checklist-items                  Super Admin / Manager   { kind, label, priority }
 *   PUT    /checklist-items/:id              Super Admin / Manager   { label?, priority?, order? }
 *   DELETE /checklist-items/:id              Super Admin / Manager
 */
const express = require("express");
const crypto = require("crypto");
const { getModel } = require("../../core/genericModel");
const { asPlainString, safeErrorMessage } = require("../../core/validation");

const KINDS = ["opening", "closing"];
const PRIORITIES = ["high", "medium", "low"];
const RANK = { high: 0, medium: 1, low: 2 };

const DEFAULTS = {
  opening: [
    ["Doors, windows and shutters unlocked", "high"],
    ["Lights, fans and AC switched on", "low"],
    ["Refrigerators and freezers running at the right temperature", "high"],
    ["Kitchen and dining area clean and set up", "medium"],
    ["Gas cylinder regulators checked, no leaks", "high"],
    ["POS and printers switched on", "medium"],
    ["Cash float counted", "high"],
    ["Staff attendance taken", "medium"],
  ],
  closing: [
    ["All gas cylinder regulators closed", "high"],
    ["All stoves, grills and fryers switched off", "high"],
    ["Lights, fans and AC switched off", "low"],
    ["Refrigerators and freezers running", "high"],
    ["Kitchen and dining area cleaned", "medium"],
    ["Garbage taken out", "medium"],
    ["Cash locked in the safe", "high"],
    ["Doors, windows and shutters locked", "high"],
  ],
};

const bad = (message, code, status = 400) => Object.assign(new Error(message), { status, code, expose: true });
const label = (v) => asPlainString(v).replace(/\s+/g, " ").trim().slice(0, 120);
const newId = () => `chk_${crypto.randomBytes(6).toString("hex")}`;
const Model = () => getModel("checklistItems");
const view = (d) => ({ id: d.id, kind: d.kind, label: d.label, priority: d.priority, order: d.order });
const sortItems = (a, b) => (RANK[a.priority] - RANK[b.priority]) || ((a.order || 0) - (b.order || 0));

/** The branch's items for `kind` (high priority first). Seeds the defaults the first time. */
async function itemsFor(venueId, kind) {
  if (!venueId || !KINDS.includes(kind)) return [];
  let rows = await Model().find({ venueId, kind }).lean();
  if (!rows.length) {
    const seeded = DEFAULTS[kind].map(([l, priority], i) => ({ id: newId(), venueId, kind, label: l, priority, order: i + 1, createdAt: new Date().toISOString() }));
    try { await Model().insertMany(seeded); } catch { /* a parallel request seeded first */ }
    rows = await Model().find({ venueId, kind }).lean();
  }
  return rows.sort(sortItems).map(view);
}

/** Template for a new checklist: every item, unticked. */
async function templateChecks(venueId, kind) {
  return (await itemsFor(venueId, kind)).map((i) => ({ itemId: i.id, label: i.label, priority: i.priority, done: false, reason: "" }));
}

/** Normalise the checks sent by the form. Keeps the snapshot fields; a ticked item carries no reason. */
function cleanChecks(list) {
  return (Array.isArray(list) ? list : []).slice(0, 60).map((x) => ({
    itemId: asPlainString(x.itemId).slice(0, 40),
    label: label(x.label),
    priority: PRIORITIES.includes(x.priority) ? x.priority : "medium",
    done: !!x.done,
    reason: x.done ? "" : asPlainString(x.reason).replace(/\s+/g, " ").trim().slice(0, 300),
  })).filter((x) => x.label);
}

/** Unticked items that still have no reason (submit is blocked while any exist). */
const missingReasons = (checks) => (checks || []).filter((c) => !c.done && !(c.reason && c.reason.trim()));

function scope(req) {
  if (req.admin.roleGroup === "Super Admin") return asPlainString(req.query.venueId) || asPlainString(req.body && req.body.venueId) || null;
  return req.admin.venueId;
}

function buildRouter({ requireAuth, requireRole, logAudit, emitChange }) {
  const router = express.Router();
  const mgr = requireRole("Super Admin", "Manager");
  const fail = (res, err) => {
    if (err && err.expose) return res.status(err.status || 400).json({ error: err.message, code: err.code });
    console.error("checklistItems", err && err.message); res.status(500).json({ error: safeErrorMessage(err) });
  };
  const audit = (req, id, action, after) => { try { logAudit && logAudit(req, { action, resource: "checklistItems", targetId: id, after }); } catch { /* best effort */ } };
  const changed = (kind) => { try { emitChange && emitChange("checklistItems", "update", { kind }); } catch { /* best effort */ } };

  router.get("/", requireAuth, async (req, res) => {
    try {
      const kind = asPlainString(req.query.kind);
      if (!KINDS.includes(kind)) throw bad("kind must be opening or closing", "BAD_KIND");
      const venueId = scope(req);
      if (!venueId) throw bad("venueId is required", "VENUE_REQUIRED");
      res.json({ kind, priorities: PRIORITIES, items: await itemsFor(venueId, kind) });
    } catch (err) { fail(res, err); }
  });

  router.post("/", requireAuth, mgr, async (req, res) => {
    try {
      const kind = asPlainString(req.body.kind);
      if (!KINDS.includes(kind)) throw bad("kind must be opening or closing", "BAD_KIND");
      const venueId = scope(req);
      if (!venueId) throw bad("venueId is required", "VENUE_REQUIRED");
      const text = label(req.body.label);
      if (!text) throw bad("Enter the checklist item", "REQUIRED");
      const priority = PRIORITIES.includes(req.body.priority) ? req.body.priority : "medium";
      const current = await itemsFor(venueId, kind);
      if (current.length >= 60) throw bad("A checklist can have at most 60 items", "LIMIT");
      if (current.some((i) => i.label.toLowerCase() === text.toLowerCase())) throw bad("This item is already on the list", "DUPLICATE", 409);
      const doc = { id: newId(), venueId, kind, label: text, priority, order: Math.max(0, ...current.map((i) => i.order || 0)) + 1, createdAt: new Date().toISOString(), createdByName: req.admin.name };
      await Model().create(doc);
      audit(req, doc.id, "create", { kind, label: text, priority });
      changed(kind);
      res.status(201).json(view(doc));
    } catch (err) { fail(res, err); }
  });

  router.put("/:id", requireAuth, mgr, async (req, res) => {
    try {
      const venueId = scope(req);
      const cur = await Model().findOne({ id: asPlainString(req.params.id), ...(venueId ? { venueId } : {}) }).lean();
      if (!cur) throw bad("Checklist item not found", "NOT_FOUND", 404);
      const set = {};
      if (req.body.label !== undefined) {
        const text = label(req.body.label);
        if (!text) throw bad("Enter the checklist item", "REQUIRED");
        const dupe = await Model().findOne({ venueId: cur.venueId, kind: cur.kind, id: { $ne: cur.id } }).where("label").equals(text).lean();
        if (dupe) throw bad("This item is already on the list", "DUPLICATE", 409);
        set.label = text;
      }
      if (req.body.priority !== undefined) {
        if (!PRIORITIES.includes(req.body.priority)) throw bad("Priority must be high, medium or low", "BAD_PRIORITY");
        set.priority = req.body.priority;
      }
      if (req.body.order !== undefined && Number.isFinite(Number(req.body.order))) set.order = Number(req.body.order);
      set.updatedAt = new Date().toISOString();
      await Model().updateOne({ id: cur.id }, { $set: set });
      audit(req, cur.id, "update", set);
      changed(cur.kind);
      res.json(view({ ...cur, ...set }));
    } catch (err) { fail(res, err); }
  });

  router.delete("/:id", requireAuth, mgr, async (req, res) => {
    try {
      const venueId = scope(req);
      const cur = await Model().findOne({ id: asPlainString(req.params.id), ...(venueId ? { venueId } : {}) }).lean();
      if (!cur) throw bad("Checklist item not found", "NOT_FOUND", 404);
      await Model().deleteOne({ id: cur.id });
      audit(req, cur.id, "delete", { kind: cur.kind, label: cur.label });
      changed(cur.kind);
      res.json({ success: true });
    } catch (err) { fail(res, err); }
  });

  return router;
}

module.exports = { buildRouter, itemsFor, templateChecks, cleanChecks, missingReasons, DEFAULTS, PRIORITIES };
