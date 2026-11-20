#!/usr/bin/env node
/**
 * seedSampleData.js — Dishky server, one-time script
 * ----------------------------------------------------------------
 * Adds 10 realistic records, every field filled, for each of:
 *   closings (daily closing + money shortage), memos, complaints (support tickets), work plan,
 *   kitchen schedules, service schedules — and then runs seedTrialDishes.js for the 10 trial dishes.
 * Dates are relative to today. Money shortage is read from the closings' cash variance, so the closings include
 * several short / extra days.
 *
 * USAGE
 *   cd server
 *   node scripts/seedSampleData.js --restaurant <slug>                    # add everything
 *   node scripts/seedSampleData.js --restaurant <slug> --venue <id>       # a specific venue (default: main branch)
 *   node scripts/seedSampleData.js --restaurant <slug> --only closing,memos,tickets,workplan,kitchen,service,trials
 *   node scripts/seedSampleData.js --restaurant <slug> --dry-run
 *   node scripts/seedSampleData.js --restaurant <slug> --replace-existing # deletes that venue's rows of the chosen kinds first
 *
 * Existing records are skipped (closings by date, memos by title, tickets by title, work plan by title + date,
 * schedules by work + date), so the script is safe to run twice.
 */
require("dotenv").config();
require("../src/core/tenancy");
const mongoose = require("mongoose");
const crypto = require("crypto");
const path = require("path");
const { spawnSync } = require("child_process");
const { runInTenant, runAsPlatform } = require("../src/core/tenancy");
const { getModel } = require("../src/core/genericModel");
const { Restaurant } = require("../src/modules/platform/models");
const { Venue } = require("../src/modules/venues/venues");
const { Admin } = require("../src/modules/auth/auth");
const { Memo } = require("../src/modules/memos/memos");
const { WorkPlanItem } = require("../src/modules/workPlan/workPlan");
const S = require("../src/modules/support/models");

const args = process.argv.slice(2);
const opt = (n) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined; };
const flag = (n) => args.includes(`--${n}`);
const DRY = flag("dry-run");
const only = opt("only") ? new Set(opt("only").split(",").map((s) => s.trim())) : null;
const want = (k) => !only || only.has(k);
const uid = (p) => `${p}_${crypto.randomBytes(6).toString("hex")}`;

const DAY = 864e5;
const now = Date.now();
const at = (offset, hour = 11, min = 0) => { const d = new Date(now + offset * DAY); d.setHours(hour, min, 0, 0); return d; };
const dstr = (offset) => { const d = new Date(now + offset * DAY); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

/** A small generated "photo" (SVG data URL) used as evidence / attachment so the previews are not empty. */
function evidenceImage(label, c1 = "#e5e7eb", c2 = "#9ca3af") {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs><rect width="320" height="200" fill="url(#g)"/><rect x="24" y="24" width="272" height="152" rx="10" fill="#fff" opacity=".55"/><text x="160" y="106" font-family="Arial" font-size="16" fill="#374151" text-anchor="middle">${label}</text></svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}

/* ───────────────────────── 1. DAILY CLOSINGS (+ money shortage) ───────────────────────── */
// [systemSales, cash, upi, card, other, openingFloat, cashExpenses, cashCountedDelta(vs expected)]
const CLOSE_DAYS = [
  [38250, 11800, 17650, 8800, 0, 3000, 1450, 0],
  [41420, 12950, 19200, 9270, 0, 3000, 980, -250],
  [35880, 10400, 16500, 8980, 0, 3000, 1200, 0],
  [47610, 15600, 21400, 10610, 0, 3000, 2100, -600],
  [52340, 16900, 23500, 11940, 0, 3000, 1750, 0],
  [58720, 18250, 26100, 14370, 0, 3000, 2300, 150],
  [36410, 10950, 16200, 9260, 0, 3000, 900, 0],
  [39990, 12100, 17840, 10050, 0, 3000, 1100, -120],
  [43180, 13300, 19650, 10230, 0, 3000, 1650, 0],
  [49870, 15100, 22400, 12370, 0, 3000, 1900, -400],
];
const NOTES = [
  "Smooth evening. All stations cleaned and handed over.", "Cash was ₹250 short at the count — rechecking the counter float.",
  "Gas cylinder 2 swapped before service. Fryer oil changed.", "Busy dinner, cash short by ₹600. Two table payments were settled on UPI after the count.",
  "Weekend rush, 14 reservations. Everything tallied.", "Extra ₹150 in the drawer — customer left the change as a tip.",
  "Quiet day. Deep-cleaned the grill station.", "₹120 short, likely a change error at the counter. Counter staff reminded.",
  "Fridge 3 compressor was noisy — maintenance informed.", "Cash short by ₹400. Cashier will go through the bill copies tomorrow.",
];
const GAS = [[17.5, 12.2], [16.9, 11.5], [16.1, 10.8], [15.2, 10.1], [14.0, 9.4], [12.8, 8.6], [11.7, 7.9], [10.9, 7.2], [10.0, 6.5], [9.1, 5.8]];

async function seedClosings(ctx) {
  const Model = getModel("closingChecklists");
  const { venue, staff, admin } = ctx;
  if (flag("replace-existing")) { if (DRY) console.log("[dry-run] would delete closings"); else console.log(`closings: deleted ${(await Model.deleteMany({ venueId: venue.id })).deletedCount}`); }
  const DEFAULT_CHECKS = require("../src/modules/closing/closing").DEFAULT_CHECKS;
  let ebMain = 48210.4, ebKit = 19870.2, added = 0;
  for (let i = 0; i < 10; i++) {
    const date = dstr(-(10 - i));
    const id = `closing_${venue.id}_${date}`;
    const prevMain = ebMain, prevKit = ebKit;
    ebMain = r2(ebMain + 118 + ((i * 7) % 23)); ebKit = r2(ebKit + 64 + ((i * 5) % 17));
    if (await Model.exists({ id })) { console.log(`closing: skip (exists) ${date}`); continue; }
    const [sys, cash, upi, card, other, float, exp, delta] = CLOSE_DAYS[i];
    const collected = r2(cash + upi + card + other);
    const expected = r2(float + cash - exp);
    const closer = staff.length ? staff[i % staff.length].name : admin.name;
    const doc = {
      id, venueId: venue.id, date, status: "submitted",
      cylinders: [
        { label: "Cylinder 1", type: "LPG 19 kg", remainingKg: GAS[i][0], inUse: true, notes: i === 2 ? "Regulator replaced" : "" },
        { label: "Cylinder 2", type: "LPG 19 kg", remainingKg: GAS[i][1], inUse: false, notes: "Standby" },
      ],
      electricity: [
        { label: "Main EB", serviceNo: "0231-445-8812", reading: ebMain, previousReading: i ? prevMain : null, previousDate: i ? dstr(-(11 - i)) : null, meterReset: false, consumption: i ? r2(ebMain - prevMain) : null },
        { label: "Kitchen EB", serviceNo: "0231-445-8813", reading: ebKit, previousReading: i ? prevKit : null, previousDate: i ? dstr(-(11 - i)) : null, meterReset: false, consumption: i ? r2(ebKit - prevKit) : null },
      ],
      tally: { systemSales: sys, cash, upi, card, other, collected, difference: r2(collected - sys) },
      cash: { openingFloat: float, cashExpenses: exp, cashInHand: r2(expected + delta), expectedCash: expected, variance: delta, countedAny: true },
      checks: DEFAULT_CHECKS.map((label) => ({ label, done: true })),
      closedAt: ["22:35", "23:05", "22:50", "23:20", "22:40", "23:45", "22:55", "23:10", "22:30", "23:25"][i], notes: NOTES[i], closedBy: closer,
      createdBy: admin.id, createdByName: closer, createdAt: at(-(10 - i), 23, 5).toISOString(), updatedAt: at(-(10 - i), 23, 20).toISOString(), updatedByName: closer,
      submittedAt: at(-(10 - i), 23, 25).toISOString(), submittedBy: admin.id, submittedByName: closer,
    };
    if (!DRY) await Model.create(doc);
    added++;
  }
  console.log(`closings: added ${added}`);
}

/* ───────────────────────── 2. MEMOS ───────────────────────── */
// day = days ago the incident happened. stage: open | investigating | action | progress | verify | resolved | closed | cancelled
const MEMO_SPECS = [
  { type: "Customer Complaint", title: "Customer found hair in butter chicken", desc: "A guest at table 12 found a long hair in the butter chicken and returned the dish. The family was upset and asked for the manager.", day: 1, time: "20:40", loc: "Dining Area", dept: "Kitchen", prio: "High", stage: "progress", cause: "Process Failure", causeDesc: "Hair nets were not worn by one commis at the garnish station during the rush.", factors: ["Rush hour", "No supervisor check at the pass"], prevent: "Mandatory hair-net and cap check at shift start, signed by the sous chef.", table: "12", customer: "Mr. Rajesh Kumar", order: "ORD-100482", impact: "Major", ops: "Minor Delay", loss: "1 portion butter chicken, 2 naan", fin: 640, comp: { type: "Full Refund", amount: 1180, status: "Issued" }, staffAct: "Verbal Warning" },
  { type: "Food Quality Issue", title: "Biryani served undercooked", desc: "Two orders of chicken biryani went out with undercooked rice at the base. A guest flagged it before eating.", day: 2, time: "13:25", loc: "Kitchen", dept: "Kitchen", prio: "High", stage: "resolved", cause: "Training Issue", causeDesc: "The new cook did not know the dum timing for the large pot and opened it early.", factors: ["New staff", "Gas pressure low"], prevent: "Dum timing card laid at the biryani station; new cooks shadow a senior for 3 batches.", table: "7", customer: "Ms. Anitha S", order: "ORD-100431", impact: "Moderate", ops: "None", loss: "6 portions biryani", fin: 1260, comp: { type: "Free Item", amount: 220, status: "Issued" }, staffAct: "Training Required" },
  { type: "Equipment Issue", title: "Walk-in chiller temperature above 8°C", desc: "The walk-in chiller read 9.5°C at the morning check. Dairy and marinated chicken were at risk.", day: 3, time: "07:50", loc: "Store", dept: "Maintenance", prio: "Critical", stage: "closed", cause: "Equipment Failure", causeDesc: "The condenser fan motor had seized and the unit was running on a weak fan.", factors: ["Last service 11 months ago", "Dust on coils"], prevent: "Quarterly AMC service and a daily temperature log signed by the store keeper.", impact: "No Impact", ops: "Minor Delay", loss: "8 kg marinated chicken, 5 l milk", fin: 3480, staffAct: "Process Correction" },
  { type: "Hygiene Issue", title: "Pest sighting near dry store", desc: "A cockroach was seen near the dry-store door during the evening round. The area was sprayed immediately.", day: 4, time: "18:10", loc: "Store", dept: "Housekeeping", prio: "High", stage: "verify", cause: "Process Failure", causeDesc: "Waste bin lid was left open overnight and a drain cover was missing.", factors: ["Missing drain cover", "Open waste bin"], prevent: "Fit drain mesh, close bins with lids, pest control visit every 15 days.", impact: "No Impact", ops: "None", loss: "None", fin: 900, staffAct: "Verbal Warning" },
  { type: "Billing Issue", title: "Wrong bill total on table 5", desc: "A GST charge was applied twice on one bill, so the customer was overcharged ₹118. Found when the customer queried it.", day: 5, time: "21:05", loc: "Cash Counter", dept: "Accounts", prio: "Normal", stage: "resolved", cause: "System Error", causeDesc: "A discount was removed after the tax was calculated, which re-applied the tax.", factors: ["Bill edited after tax"], prevent: "Restrict bill edits after printing; reprint requires manager approval.", table: "5", customer: "Mr. Arun Prakash", order: "ORD-100377", impact: "Minor", ops: "None", loss: "None", fin: 118, comp: { type: "Refund", amount: 118, status: "Issued" }, staffAct: "No Action" },
  { type: "Service Issue", title: "Long wait for starters on a weekend", desc: "Starters took 40 minutes on Saturday night for a party of 10. The group complained twice before food arrived.", day: 6, time: "20:15", loc: "Dining Area", dept: "Service", prio: "Normal", stage: "action", cause: "Communication Failure", causeDesc: "The party order was not flagged to the kitchen as a single large ticket.", factors: ["Saturday peak", "One tandoor down"], prevent: "Large-party orders flagged as priority in KOT with an expected time shown to the captain.", table: "9", customer: "Mr. Vignesh and family", order: "ORD-100309", impact: "Moderate", ops: "Minor Delay", loss: "None", fin: 0, comp: { type: "Discount", amount: 500, status: "Approved" }, staffAct: "Counseling" },
  { type: "Supplier Issue", title: "Late vegetable delivery, partial supply", desc: "The vegetable supplier delivered 2 hours late and short on tomatoes and capsicum, so two dishes were off the menu at lunch.", day: 7, time: "09:30", loc: "Store", dept: "Purchase", prio: "Normal", stage: "investigating", cause: "Supplier Issue", causeDesc: "The supplier's vehicle broke down; no backup supplier was available.", factors: ["Single supplier", "No buffer stock"], prevent: "Add a backup supplier and keep a 1-day buffer of tomatoes and onions.", supplier: "Fresh Farm Vegetables", impact: "Minor", ops: "Minor Delay", loss: "Two dishes unavailable at lunch", fin: 1800, staffAct: "No Action" },
  { type: "Safety Issue", title: "Wet floor near the dish wash area", desc: "A waiter slipped near the dish-wash area because of a water leak from the sink pipe. No injury, but a tray of glasses broke.", day: 9, time: "15:20", loc: "Kitchen", dept: "Maintenance", prio: "Critical", stage: "closed", cause: "Equipment Failure", causeDesc: "The sink waste pipe joint had worked loose and was dripping.", factors: ["Smooth tiles", "No anti-slip mat"], prevent: "Fix the pipe joint, add anti-slip mats and a wet-floor sign rule.", impact: "No Impact", ops: "None", loss: "6 glasses", fin: 780, staffAct: "Process Correction" },
  { type: "Inventory Issue", title: "Cooking oil stock mismatch", desc: "Physical count of refined oil showed 18 l less than the system. Found during the weekly stock audit.", day: 11, time: "11:00", loc: "Store", dept: "Management", prio: "High", stage: "open", cause: "", causeDesc: "", factors: [], prevent: "", impact: "No Impact", ops: "None", loss: "18 l refined oil", fin: 2520, staffAct: "No Action" },
  { type: "Staff Issue", title: "Late opening of the kitchen", desc: "The kitchen opened 35 minutes late on Monday because the morning cook arrived late and the gas was not checked.", day: 13, time: "08:35", loc: "Kitchen", dept: "Kitchen", prio: "Low", stage: "cancelled", cause: "Other", causeDesc: "Raised in error — the cook had informed the manager and the shift was approved to start later.", factors: [], prevent: "", impact: "No Impact", ops: "None", loss: "None", fin: 0, staffAct: "No Action" },
];
const MEMO_STATUS = { open: ["Open", "Not Started"], investigating: ["Under Investigation", "Investigating"], action: ["Action Required", "Investigating"], progress: ["In Progress", "Action Taken"], verify: ["Awaiting Verification", "Fixed"], resolved: ["Resolved", "Solved"], closed: ["Closed", "Closed"], cancelled: ["Cancelled", "Not Started"] };
const STAGE_RANK = { open: 0, investigating: 1, action: 2, progress: 3, verify: 4, resolved: 5, closed: 6, cancelled: 0 };

async function nextMemoId(year) {
  const c = await getModel("counters").findOneAndUpdate({ id: `memo_id_counter_${year}` }, { $inc: { seq: 1 } }, { upsert: true, returnDocument: "after" }).lean();
  return `MEMO-${year}-${String(c?.seq || 1).padStart(6, "0")}`;
}

async function seedMemos(ctx) {
  const { venue, staff, admin } = ctx;
  if (flag("replace-existing")) { if (DRY) console.log("[dry-run] would delete memos"); else console.log(`memos: deleted ${(await Memo.deleteMany({ venueId: venue.id })).deletedCount}`); }
  const existing = new Set((await Memo.find({ venueId: venue.id }).select("title").lean()).map((m) => m.title));
  const pick = (i) => (staff.length ? staff[i % staff.length] : { id: admin.id, name: admin.name });
  const creator = { id: admin.id, name: admin.name, role: admin.roleTitle || "Manager" };
  let added = 0;
  for (let i = 0; i < MEMO_SPECS.length; i++) {
    const sp = MEMO_SPECS[i];
    if (existing.has(sp.title)) { console.log(`memo: skip (exists) ${sp.title}`); continue; }
    const rank = STAGE_RANK[sp.stage];
    const [status, resolutionStatus] = MEMO_STATUS[sp.stage];
    const resp = pick(i), helper = pick(i + 1), witness = pick(i + 2);
    const created = at(-sp.day, parseInt(sp.time.slice(0, 2), 10), parseInt(sp.time.slice(3), 10));
    const T = (action, off, notes, story, who = creator, extra = {}) => ({ id: uid("tl"), action, userId: who.id, userName: who.name, userRoleTitle: who.role || "Manager", notes: notes || "", story: story || "", createdAt: new Date(created.getTime() + off * 36e5), ...extra });
    const timeline = [T("Memo Created", 0, sp.title, sp.desc), T("Staff Assigned", 0.2, `Assigned to ${resp.name}`, `${resp.name} was made responsible for this memo.`, creator, { newValue: resp.name })];
    const evidence = [{ id: uid("ev"), fileName: "photo-evidence.svg", fileType: "image/svg+xml", fileData: evidenceImage(sp.type), mediaType: "Photo", description: `Photo taken at the time: ${sp.title}`, uploadedBy: creator.id, uploadedByName: creator.name, uploadedAt: created }];
    timeline.push(T("Evidence Added", 0.4, "1 photo attached", "", creator, { newValue: 1 }));
    let immediateAction = "", immediateResult = "", immediateActionAt = null;
    if (rank >= 1 || sp.stage === "cancelled") {
      immediateAction = `${resp.name} secured the area/dish and informed the manager on duty. ${sp.type === "Customer Complaint" ? "Dish was removed and replaced." : "Further use was stopped until checked."}`;
      immediateResult = "Situation contained; no further impact that day.";
      immediateActionAt = new Date(created.getTime() + 0.5 * 36e5);
      timeline.push(T("Immediate Action Recorded", 0.5, immediateAction, "", { id: resp.id, name: resp.name, role: "Staff" }));
    }
    if (rank >= 1) timeline.push(T("Status Changed", 2, "Under Investigation", "The manager started looking into what went wrong.", creator, { previousValue: "Open", newValue: "Under Investigation" }));
    if (sp.cause && rank >= 1) timeline.push(T("Root Cause Updated", 5, sp.cause, sp.causeDesc, creator, { newValue: sp.cause }));
    const corrective = [];
    if (rank >= 2 && sp.cause) {
      const done = rank >= 4;
      corrective.push(
        { id: uid("ca"), description: sp.prevent, assignedTo: helper.id, assignedToName: helper.name, dueDate: dstr(-sp.day + 5), status: done ? "Completed" : "In Progress", completionDate: done ? dstr(-sp.day + 3) : "", evidence: done ? [{ id: uid("ev"), fileName: "corrective-action.svg", fileType: "image/svg+xml", fileData: evidenceImage("Corrective action done", "#d1fae5", "#6ee7b7"), mediaType: "Photo", description: "Proof of corrective action", uploadedBy: helper.id, uploadedByName: helper.name, uploadedAt: at(-sp.day + 3) }] : [], notes: done ? "Completed and checked by the manager." : "Work started, to be finished this week.", createdAt: at(-sp.day, 14) },
        { id: uid("ca"), description: "Brief the shift team about this incident and the new rule.", assignedTo: resp.id, assignedToName: resp.name, dueDate: dstr(-sp.day + 2), status: rank >= 3 ? "Completed" : "Pending", completionDate: rank >= 3 ? dstr(-sp.day + 2) : "", evidence: [], notes: "Done in the pre-shift huddle.", createdAt: at(-sp.day, 14) },
      );
      timeline.push(T("Corrective Action Added", 6, `${corrective.length} actions`, "", creator, { newValue: corrective.length }));
    }
    const staffActions = sp.staffAct && sp.staffAct !== "No Action" && rank >= 2
      ? [{ id: uid("sa"), action: sp.staffAct, staffId: resp.id, staffName: resp.name, reason: `Related to: ${sp.title}`, actionDate: dstr(-sp.day + 1), authorizedBy: creator.id, authorizedByName: creator.name, notes: "Discussed one-to-one and documented.", createdAt: at(-sp.day + 1, 16) }] : [];
    const comp = sp.comp;
    const resolved = rank >= 4 && rank <= 6;
    const doc = {
      id: await (DRY ? Promise.resolve(`MEMO-DRY-${i + 1}`) : nextMemoId(new Date().getFullYear())),
      venueId: venue.id, memoType: sp.type, createdBy: creator.id, createdByName: creator.name, createdByRoleTitle: creator.role,
      title: sp.title, description: sp.desc, incidentDate: dstr(-sp.day), incidentTime: sp.time, location: sp.loc, department: sp.dept, priority: sp.prio,
      story: `${sp.desc} ${sp.causeDesc ? `Cause: ${sp.causeDesc}` : "Investigation has just started."}${rank >= 4 ? " Corrective steps are done." : ""}`.trim(),
      supplierId: "", supplierName: sp.supplier || "",
      orderId: sp.order || "", customerName: sp.customer || "", tableNumber: sp.table || "", reservationId: "", eventId: "",
      primaryResponsible: resp.id, primaryResponsibleName: resp.name,
      involvedStaff: [{ id: helper.id, name: helper.name }], witnesses: [{ id: witness.id, name: witness.name }], departmentResponsible: sp.dept,
      evidence, immediateAction, immediateActionBy: rank >= 1 || sp.stage === "cancelled" ? resp.id : "", immediateActionByName: rank >= 1 || sp.stage === "cancelled" ? resp.name : "", immediateActionAt, immediateResult,
      rootCause: sp.cause, rootCauseDescription: sp.causeDesc, contributingFactors: sp.factors, preventiveAction: sp.prevent,
      correctiveActions: corrective,
      customerImpact: sp.impact, operationalImpact: sp.ops, productLoss: sp.loss, financialLoss: sp.fin, otherConsequences: sp.type === "Customer Complaint" ? "Guest said they may not return; manager followed up by phone." : "",
      staffActions,
      compensationRequired: !!comp, compensationType: comp ? comp.type : "", compensationAmount: comp ? comp.amount : null,
      compensationDescription: comp ? `${comp.type} offered to the guest as an apology.` : "", compensationApprovedBy: comp ? creator.id : "", compensationApprovedByName: comp ? creator.name : "",
      compensationStatus: comp ? comp.status : "", compensationDate: comp ? dstr(-sp.day + 1) : "",
      resolutionSummary: resolved || rank === 6 ? `${sp.prevent} Verified in service the next day.` : sp.stage === "cancelled" ? "Cancelled — raised in error." : "",
      resolutionType: resolved ? (comp ? "Refunded" : "Fixed") : sp.stage === "cancelled" ? "No Further Action" : "", resolvedBy: resolved ? creator.id : "", resolvedByName: resolved ? creator.name : "",
      resolvedAt: resolved ? at(-sp.day + 3, 17) : null,
      resolutionEvidence: resolved ? [{ id: uid("ev"), fileName: "resolution.svg", fileType: "image/svg+xml", fileData: evidenceImage("Resolved", "#dbeafe", "#93c5fd"), mediaType: "Photo", description: "Photo after the fix", uploadedBy: creator.id, uploadedByName: creator.name, uploadedAt: at(-sp.day + 3) }] : [],
      verificationRequired: rank >= 4 && rank <= 6,
      verifiedBy: rank >= 5 && rank <= 6 ? admin.id : "", verifiedByName: rank >= 5 && rank <= 6 ? admin.name : "", verifiedAt: rank >= 5 && rank <= 6 ? at(-sp.day + 4, 11) : null,
      verificationResult: rank >= 5 && rank <= 6 ? "Pass" : "", verificationNotes: rank >= 5 && rank <= 6 ? "Checked on the floor — the fix is working and the team follows the new rule." : "",
      status, resolutionStatus, reopenHistory: [],
    };
    if (rank >= 3) timeline.push(T("Status Changed", 30, "In Progress", "Corrective actions are under way.", creator, { previousValue: "Action Required", newValue: "In Progress" }));
    if (rank >= 4) timeline.push(T("Resolved", 72, doc.resolutionSummary, "The fix was put in place and photographed.", creator, { newValue: "Resolved" }));
    if (rank >= 5 && rank <= 6) timeline.push(T("Verified", 96, doc.verificationNotes, "", creator, { newValue: "Pass" }));
    if (rank === 6) timeline.push(T("Memo Closed", 100, "Closed after verification", "", creator, { newValue: "Closed" }));
    if (sp.stage === "cancelled") timeline.push(T("Status Changed", 3, "Cancelled", sp.causeDesc, creator, { previousValue: "Open", newValue: "Cancelled" }));
    doc.timeline = timeline;
    doc.createdAt = created; doc.updatedAt = timeline[timeline.length - 1].createdAt;
    if (!DRY) await Memo.create(doc);
    added++;
  }
  console.log(`memos: added ${added}`);
}

/* ───────────────────────── 3. COMPLAINTS = SUPPORT TICKETS ───────────────────────── */
// stage: new | triaged | assigned | in_progress | blocked | ready_for_qa | released | resolved | closed | awaiting_reporter_response
const TICKET_SPECS = [
  { title: "KOT does not print for takeaway orders", cat: "bug", mod: "Orders", prio: "high", sev: "major", day: 2, stage: "in_progress", pct: 55, desc: "Takeaway orders created from the counter do not print a KOT in the kitchen, so the chef only sees them when someone walks in and tells him.", exp: "Every order, including takeaway, prints a KOT in the kitchen.", act: "Dine-in KOTs print, takeaway ones do not.", steps: "1. Open Orders. 2. Create a takeaway order. 3. Place the order. 4. Nothing prints in the kitchen.", impact: "Takeaway orders are delayed by 5–10 minutes at the lunch peak." },
  { title: "GPay payments show as Pending after settlement", cat: "payment", mod: "Payments", prio: "critical", sev: "critical", day: 3, stage: "ready_for_qa", pct: 90, desc: "UPI payments that are already received in our bank still show Pending in the Payments page, so the daily tally is wrong.", exp: "Payment becomes Paid once the UPI confirmation arrives.", act: "It stays Pending until we mark it manually.", steps: "1. Take a UPI payment. 2. Wait 5 minutes. 3. Open Payments — still Pending.", impact: "Cash closing does not tally; the accountant fixes it by hand every night." },
  { title: "Inventory alerts page is slow to open", cat: "performance", mod: "Inventory", prio: "medium", sev: "minor", day: 4, stage: "assigned", pct: 10, desc: "The inventory alerts page takes about 12 seconds to open since we added more ingredients.", exp: "The page opens in under 3 seconds.", act: "It takes 10–12 seconds with about 400 ingredients.", steps: "1. Open Inventory → Alerts.", impact: "Store keeper waits every time he checks low stock." },
  { title: "Staff cannot see the Kitchen Schedules page", cat: "access", mod: "Kitchen Management", prio: "medium", sev: "minor", day: 5, stage: "resolved", pct: 100, desc: "The sous chef was given the Kitchen role but the Schedules page is missing from his sidebar.", exp: "Kitchen staff see Schedules.", act: "Schedules is hidden for him but visible for others.", steps: "1. Log in as the sous chef. 2. Check the sidebar.", impact: "He cannot mark pest-control and laundry work as completed." },
  { title: "Memo evidence photo upload fails above 3 MB", cat: "error", mod: "Memos", prio: "medium", sev: "major", day: 6, stage: "blocked", pct: 40, desc: "Uploading a phone photo while creating a memo fails with 'Request too large'.", exp: "Photos from the phone camera upload fine, or are reduced automatically.", act: "Error toast and the memo is not saved.", steps: "1. Create a memo. 2. Attach a photo bigger than 3 MB. 3. Save.", impact: "Staff skip the evidence or take screenshots instead." },
  { title: "Add a Happy Hour discount rule", cat: "feature", mod: "Offers", prio: "low", sev: "trivial", day: 7, stage: "triaged", pct: 0, desc: "We want a discount that switches on automatically between 3 PM and 6 PM on weekdays for selected beverages.", exp: "Create a timed rule and have it apply at billing.", act: "Only fixed-date offers are possible.", steps: "N/A — feature request.", impact: "Staff apply the discount by hand and forget at times." },
  { title: "Wrong GST on service charge in the bill PDF", cat: "data", mod: "Billing", prio: "high", sev: "major", day: 8, stage: "released", pct: 100, desc: "The PDF bill shows GST on the service charge at 18% but the app shows 5%, so printed and on-screen totals differ.", exp: "Both should match the configured tax.", act: "Printed total is ₹14 higher.", steps: "1. Create a dine-in bill with a 5% service charge. 2. Compare the PDF with the screen.", impact: "A guest noticed the mismatch and complained at the counter." },
  { title: "WhatsApp order confirmation not sent", cat: "integration", mod: "WhatsApp", prio: "medium", sev: "minor", day: 9, stage: "awaiting_reporter_response", pct: 30, desc: "Customers who order from the QR app do not receive the WhatsApp confirmation any more since last Friday.", exp: "A confirmation message after each order.", act: "No message arrives.", steps: "1. Place an order from the QR app with a WhatsApp number.", impact: "Customers call to ask whether the order was received." },
  { title: "Dashboard stock chart shows zero for some ingredients", cat: "data", mod: "Dashboard & Reports", prio: "medium", sev: "minor", day: 12, stage: "closed", pct: 100, desc: "A few ingredients show 0 stock on the dashboard bar chart even though the store has them.", exp: "Chart matches the Inventory page.", act: "Some bars are zero.", steps: "1. Open the Dashboard → Stock chart.", impact: "The owner reviews stock from the dashboard and orders items we do not need." },
  { title: "How do I set up the second branch's tables?", cat: "query", mod: "Table Management", prio: "low", sev: "trivial", day: 14, stage: "new", pct: 0, desc: "We opened a second branch. How do we create the tables and the QR codes only for that branch?", exp: "", act: "", steps: "", impact: "No blocker, just need guidance before the soft launch." },
];
const TICKET_DEV = [["Karthik R", "Senior Developer"], ["Meera N", "Developer"]];
const TICKET_QA = ["Divya S", "Tester / QA Engineer"];

async function seedTickets(ctx) {
  const { venue, restaurant, admin } = ctx;
  const { Ticket, TicketComment, TicketHistory, TicketAttachment, DishkyStaff } = S;
  if (flag("replace-existing")) {
    if (DRY) console.log("[dry-run] would delete tickets");
    else { const ids = (await Ticket.find({ restaurantId: restaurant.id, venueId: venue.id }).select("ticketId").lean()).map((t) => t.ticketId); await Promise.all([Ticket.deleteMany({ ticketId: { $in: ids } }), TicketComment.deleteMany({ ticketId: { $in: ids } }), TicketHistory.deleteMany({ ticketId: { $in: ids } }), TicketAttachment.deleteMany({ ticketId: { $in: ids } })]); console.log(`tickets: deleted ${ids.length}`); }
  }
  const dishky = await DishkyStaff.find({ status: "active" }).lean();
  const devs = dishky.filter((d) => /developer/i.test(d.role));
  const qas = dishky.filter((d) => /tester|qa/i.test(d.role));
  const existing = new Set((await Ticket.find({ restaurantId: restaurant.id, venueId: venue.id }).select("title").lean()).map((t) => t.title));
  const reporter = { adminId: admin.id, name: admin.name, email: admin.email || "", roleTitle: admin.roleTitle || "Manager", onBehalfOf: "" };
  const actorR = { kind: "restaurant", id: admin.id, name: admin.name };
  let added = 0;
  for (let i = 0; i < TICKET_SPECS.length; i++) {
    const sp = TICKET_SPECS[i];
    if (existing.has(sp.title)) { console.log(`ticket: skip (exists) ${sp.title}`); continue; }
    const rank = ["new", "triaged", "assigned", "in_progress", "awaiting_reporter_response", "blocked", "ready_for_qa", "released", "resolved", "closed"].indexOf(sp.stage);
    const dev = devs.length ? devs[i % devs.length] : null;
    const devName = dev ? dev.name : TICKET_DEV[i % 2][0], devId = dev ? dev.id : null;
    const qa = qas.length ? qas[0] : null;
    const qaName = qa ? qa.name : TICKET_QA[0], qaId = qa ? qa.id : null;
    const actorD = { kind: "staff", id: devId || "", name: devName };
    const actorQ = { kind: "staff", id: qaId || "", name: qaName };
    const actorT = { kind: "staff", id: "", name: "Support Desk" };
    const created = at(-sp.day, 10, 15 + i);
    const seq = DRY ? i + 1 : await S.nextSeq("ticket");
    const ticketId = `TKT-${String(seq).padStart(6, "0")}`;
    const attId = uid("att");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><rect width="640" height="360" fill="#f3f4f6"/><rect x="20" y="20" width="600" height="40" fill="#e5e7eb"/><text x="320" y="190" font-family="Arial" font-size="20" fill="#374151" text-anchor="middle">Screenshot — ${sp.mod}</text></svg>`;
    const withSteps = !!sp.steps && sp.steps !== "N/A — feature request.";
    const hist = (type, action, off, from, to, note, pub, actor) => ({ ticketId, type, action, from: from || "", to: to || "", note: note || "", publicNote: pub ? note || "" : "", public: !!pub, actor, at: new Date(created.getTime() + off * 36e5) });
    const history = [hist("created", "Ticket created", 0, "", "new", "", true, actorR)];
    const comments = [];
    const C = (visibility, body, off, author) => comments.push({ id: uid("tcm"), ticketId, visibility, body, author, createdAt: new Date(created.getTime() + off * 36e5), updatedAt: new Date(created.getTime() + off * 36e5) });
    const t = {
      ticketId, restaurantId: restaurant.id, restaurantName: restaurant.name || "", venueId: venue.id, branchName: venue.name || "",
      reporter, title: sp.title, category: sp.cat, module: sp.mod, description: sp.desc, expected: sp.exp, actual: sp.act, steps: sp.steps, impact: sp.impact, suggestedPriority: sp.prio,
      attachments: withSteps ? [{ id: attId, name: "screenshot.svg", mime: "image/svg+xml", size: Buffer.byteLength(svg), uploadedBy: admin.id, uploadedByKind: "restaurant", at: created }] : [],
      status: sp.stage, resumeStatus: sp.stage === "blocked" ? "in_progress" : null, priority: null, severity: null,
      developerId: null, developerName: "", testerId: null, testerName: "", reviewerId: null, reviewerName: "",
      deadline: null, deadlineHistory: [], progressPct: sp.pct, blockerReason: "", investigationNotes: "", rootCause: "", fixSummary: "", testEvidence: "", branch: "", commitRef: "", qaCycle: 0,
      changesReason: "", verificationNote: "", resolutionSummary: "", reopenCount: 0, lastPublicActivityAt: created, latestPublicResponse: "",
      createdAt: created, updatedAt: created,
    };
    if (rank >= 1) {
      Object.assign(t, { priority: sp.prio, severity: sp.sev, triagedAt: new Date(created.getTime() + 2 * 36e5), triagedBy: "Support Desk" });
      history.push(hist("priority", "Triaged", 2, "new", "triaged", `Priority ${sp.prio}, severity ${sp.sev}`, true, actorT));
      t.latestPublicResponse = "Thanks for reporting this. We have reviewed it and set the priority.";
    }
    if (rank >= 2) {
      Object.assign(t, { developerId: devId, developerName: devName, assignedAt: new Date(created.getTime() + 4 * 36e5), deadline: at(-sp.day + 5, 18), reviewerName: "Engineering Lead" });
      history.push(hist("assign", "Assigned", 4, "triaged", "assigned", `Assigned to ${devName}`, true, actorT));
    }
    if (rank >= 3) {
      Object.assign(t, { acknowledgedAt: new Date(created.getTime() + 5 * 36e5), startedAt: new Date(created.getTime() + 6 * 36e5), lastProgressAt: new Date(created.getTime() + 30 * 36e5), investigationNotes: `Reproduced on staging. Looking at the ${sp.mod} handler and recent config changes.`, branch: `fix/${sp.mod.toLowerCase().replace(/[^a-z]+/g, "-")}-${seq}` });
      history.push(hist("status", "Work started", 6, "assigned", "in_progress", "Developer started working", true, actorD));
      C("public", "We have reproduced the issue and are working on a fix.", 7, { kind: "staff", id: devId || "", name: devName });
      C("internal", "Root cause looks to be in the recent release; checking the related handler.", 8, { kind: "staff", id: devId || "", name: devName });
    }
    if (sp.stage === "awaiting_reporter_response") { Object.assign(t, { clarificationRequestedAt: new Date(created.getTime() + 20 * 36e5), latestPublicResponse: "Could you share the customer phone number format and a sample order id?" }); history.push(hist("status", "Clarification requested", 20, "in_progress", "awaiting_reporter_response", "Asked the reporter for a sample order id", true, actorD)); C("public", "Could you share the customer phone number format and a sample order id?", 20, { kind: "staff", id: devId || "", name: devName }); }
    if (sp.stage === "blocked") { t.blockerReason = "Waiting for the cloud storage limit to be raised by the infrastructure team."; history.push(hist("status", "Blocked", 26, "in_progress", "blocked", t.blockerReason, false, actorD)); }
    if (rank >= 6) {
      Object.assign(t, { rootCause: "A race condition between the payment webhook and the manual status update.", fixSummary: "Made the status update idempotent and added a retry on the webhook handler.", testEvidence: "Unit tests added; verified on staging with 25 test payments.", commitRef: `a${crypto.randomBytes(3).toString("hex")}f${seq}`, qaCycle: 1, submittedForQAAt: new Date(created.getTime() + 50 * 36e5), progressPct: 100, testerId: qaId, testerName: qaName });
      history.push(hist("status", "Ready for QA", 50, "in_progress", "ready_for_qa", "Fix submitted for QA", false, actorD));
    }
    if (rank >= 7) {
      Object.assign(t, { qaStartedAt: new Date(created.getTime() + 54 * 36e5), qaPassedAt: new Date(created.getTime() + 60 * 36e5), lastQA: { result: "pass", by: qaName, at: new Date(created.getTime() + 60 * 36e5), notes: "All test cases passed on staging." }, review: { by: "Engineering Lead", at: new Date(created.getTime() + 64 * 36e5), decision: "approved" }, releaseApproval: { by: "Engineering Lead", at: new Date(created.getTime() + 66 * 36e5), approved: true }, lastRelease: { environment: "production", result: "success", at: new Date(created.getTime() + 70 * 36e5), version: `v1.${seq}.0` }, releasedAt: new Date(created.getTime() + 70 * 36e5) });
      history.push(hist("qa", "QA passed", 60, "qa_in_progress", "qa_passed", "All cases passed", false, actorQ), hist("release", "Released to production", 70, "approved_for_release", "released", "Fix is live", true, actorD));
      t.latestPublicResponse = "The fix has been released. Please check and confirm.";
      C("public", "The fix has been released to production. Please check and confirm.", 71, { kind: "staff", id: devId || "", name: devName });
    }
    if (rank >= 8) {
      Object.assign(t, { verifiedAt: new Date(created.getTime() + 80 * 36e5), reporterConfirmedAt: new Date(created.getTime() + 80 * 36e5), resolvedAt: new Date(created.getTime() + 80 * 36e5), verificationNote: "Confirmed by the reporter.", resolutionSummary: "The issue was fixed and released; the reporter confirmed it works.", latestPublicResponse: "Glad it works now. Marking this resolved." });
      history.push(hist("status", "Resolved", 80, "released", "resolved", "Reporter confirmed the fix", true, actorR));
      C("public", "Confirmed — it works now. Thank you!", 80, actorR);
    }
    if (rank >= 9) { t.closedAt = new Date(created.getTime() + 150 * 36e5); history.push(hist("status", "Closed", 150, "resolved", "closed", "Closed after 3 days with no further reports", true, actorT)); }
    t.lastPublicActivityAt = history.filter((h) => h.public).slice(-1)[0].at;
    t.updatedAt = history[history.length - 1].at;
    if (!DRY) {
      await Ticket.collection.insertOne({ ...t });
      if (comments.length) await TicketComment.collection.insertMany(comments);
      await TicketHistory.insertMany(history);
      if (withSteps) await TicketAttachment.create({ id: attId, ticketId, restaurantId: restaurant.id, name: "screenshot.svg", mime: "image/svg+xml", size: Buffer.byteLength(svg), data: Buffer.from(svg), uploadedBy: admin.id, uploadedByKind: "restaurant", internal: false });
    }
    added++;
  }
  console.log(`tickets: added ${added}${devs.length ? "" : " (no Dishky developers found — developer names are text only)"}`);
}

/* ───────────────────────── 4. WORK PLAN ───────────────────────── */
const PLAN = [
  ["Weekly review with head chef", "Review last week's wastage, trial dishes in progress and the festival menu plan.", "meeting", 0, "10:30", "Manager's office", "upcoming"],
  ["Supplier meeting: Fresh Farm Vegetables", "Discuss late deliveries, add a backup supplier and agree rates for the next quarter.", "meeting", 1, "11:00", "Dishky Cafe, Table 3", "upcoming"],
  ["Renew FSSAI licence", "Submit the renewal form and fee online and keep the acknowledgement.", "task", 2, "", "Online — FSSAI portal", "upcoming"],
  ["Interview: service captain", "Two candidates shortlisted. Check experience in dine-in service and the POS.", "meeting", 3, "15:00", "Meeting room", "upcoming"],
  ["Menu price revision", "Update menu prices after the cost review and send the new list to print.", "task", 4, "", "Back office", "upcoming"],
  ["Monthly accounts review with CA", "GST filing, expense sheet and payroll summary.", "meeting", 6, "16:00", "Video call: meet.google.com/dsk-acct-rev", "upcoming"],
  ["Fire safety audit", "Check extinguishers, exits and the kitchen hood cleaning certificate.", "task", 8, "09:30", "Kitchen & dining area", "upcoming"],
  ["Staff training: hygiene and allergen handling", "One-hour session for kitchen and service teams.", "meeting", -2, "14:30", "Dining area", "done"],
  ["Pay electricity and water bills", "Pay the bills before the due date and file the receipts.", "task", -4, "", "Online", "done"],
  ["Meeting with event organiser", "Planned music night — cancelled as the organiser could not make it.", "meeting", -1, "12:00", "Dishky Cafe, patio", "cancelled"],
];
async function seedWorkPlan(ctx) {
  const { admin } = ctx;
  if (flag("replace-existing")) { if (DRY) console.log("[dry-run] would delete work plan"); else console.log(`workplan: deleted ${(await WorkPlanItem.deleteMany({ adminId: admin.id })).deletedCount}`); }
  let added = 0;
  for (const [title, notes, type, off, time, location, status] of PLAN) {
    const date = dstr(off);
    if (await WorkPlanItem.exists({ adminId: admin.id, title, date })) { console.log(`workplan: skip (exists) ${title}`); continue; }
    if (!DRY) await WorkPlanItem.create({ id: `wp_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`, adminId: admin.id, title, notes, type, date, time, location, status });
    added++;
  }
  console.log(`workplan: added ${added}`);
}

/* ───────────────────────── 5 & 6. KITCHEN / SERVICE SCHEDULES ───────────────────────── */
// [work, department, offset days (>= 0), status, response days]
const KITCHEN = [
  ["Monthly pest control — kitchen and store", "Pest Control", 0, "Scheduled", "0"], ["Chimney and exhaust duct cleaning", "Maintenance", 1, "Scheduled", "1"],
  ["Chef coats and aprons laundry pick-up", "Laundry", 1, "Pending", "1"], ["Weekly stock audit — dry store", "Stock Audit", 2, "Scheduled", "0"],
  ["Walk-in chiller servicing", "Maintenance", 3, "Scheduled", "2"], ["Gas pipeline and regulator safety check", "Maintenance", 4, "Pending", "1"],
  ["Kitchen towels and mats laundry", "Laundry", 5, "Scheduled", "1"], ["Pest control follow-up — drains", "Pest Control", 6, "Scheduled", "3"],
  ["Cold-room stock audit", "Stock Audit", 7, "Pending", "0"], ["Grease trap cleaning", "Maintenance", 0, "Completed", "0"],
];
const SERVICE = [
  ["Monthly pest control — dining area", "Pest Control", 0, "Scheduled", "0"], ["Uniform and napkin laundry pick-up", "Laundry", 1, "Scheduled", "1"],
  ["AC servicing — dining hall", "Maintenance", 1, "Pending", "2"], ["Table linen laundry", "Laundry", 2, "Scheduled", "1"],
  ["Polish and repair of chairs and tables", "Maintenance", 3, "Scheduled", "3"], ["Pest control — outdoor seating", "Pest Control", 4, "Pending", "0"],
  ["Curtain and sofa cover laundry", "Laundry", 5, "Scheduled", "2"], ["Billing counter printer and POS maintenance", "Maintenance", 6, "Scheduled", "1"],
  ["Restroom plumbing check", "Maintenance", 7, "Pending", "1"], ["Waiter uniforms laundry", "Laundry", 0, "Completed", "0"],
];
async function seedSchedules(ctx, kind) {
  const { venue, staff, admin } = ctx;
  const coll = kind === "kitchen" ? "kitchenSchedules" : "serviceSchedules";
  const data = kind === "kitchen" ? KITCHEN : SERVICE;
  const Model = getModel(coll);
  if (flag("replace-existing")) { if (DRY) console.log(`[dry-run] would delete ${coll}`); else console.log(`${coll}: deleted ${(await Model.deleteMany({ venueId: venue.id, source: { $exists: false } })).deletedCount}`); }
  const names = staff.length ? staff.map((s) => s.name) : [admin.name];
  const exist = await Model.find({ venueId: venue.id }).lean();
  const have = new Set(exist.map((e) => `${e.work}|${e.date}`));
  let nextNum = Math.max(0, ...exist.map((e) => Number(e.id)).filter(Number.isFinite)) + 1;
  let added = 0;
  for (let i = 0; i < data.length; i++) {
    const [work, department, off, status, lastRate] = data[i];
    const date = dstr(off);
    if (have.has(`${work}|${date}`)) { console.log(`${coll}: skip (exists) ${work}`); continue; }
    const doc = { id: kind === "kitchen" ? nextNum++ : `ss_${Date.now()}${i}`, venueId: venue.id, work, staff: names[i % names.length], date, department, status, lastRate };
    if (status === "Completed") doc.completedAt = new Date().toISOString();
    if (!DRY) await Model.create(doc);
    added++;
  }
  console.log(`${coll}: added ${added}`);
}

/* ───────────────────────── MAIN ───────────────────────── */
async function main() {
  const slug = String(opt("restaurant") || "").trim().toLowerCase();
  if (!slug) throw new Error("Pass --restaurant <slug>");
  if (!process.env.MONGO_URI) throw new Error("MONGO_URI is not set");
  await mongoose.connect(process.env.MONGO_URI);
  const restaurant = await runAsPlatform(() => Restaurant.findOne({ slug }).lean());
  if (!restaurant) throw new Error(`No restaurant with slug "${slug}"`);

  await runInTenant(restaurant.id, async () => {
    const venue = opt("venue") ? await Venue.findOne({ id: opt("venue") }).lean() : (await Venue.findOne({ isMainBranch: true }).lean()) || (await Venue.findOne({}).lean());
    if (!venue) throw new Error("No venue found (pass --venue <id>)");
    const staff = (await getModel("staff").find({ venueId: venue.id }).lean()).map((s) => ({ id: s.id, name: s.name }));
    const a = (await Admin.findOne({ roleGroup: "Super Admin" }).lean()) || (await Admin.findOne({ roleGroup: "Manager" }).lean());
    if (!a) throw new Error("No Super Admin / Manager account found");
    const admin = { id: a.id || String(a._id), name: a.name, email: a.email, roleTitle: a.roleTitle };
    const ctx = { restaurant, venue, staff, admin };
    console.log(`Seeding into ${restaurant.slug} / ${venue.name}${DRY ? " (dry run)" : ""}`);
    if (want("closing")) await seedClosings(ctx);
    if (want("memos")) await seedMemos(ctx);
    if (want("tickets")) await seedTickets(ctx);
    if (want("workplan")) await seedWorkPlan(ctx);
    if (want("kitchen")) await seedSchedules(ctx, "kitchen");
    if (want("service")) await seedSchedules(ctx, "service");
  });
  await mongoose.disconnect();

  if (want("trials")) {
    const pass = ["--restaurant", slug];
    if (opt("venue")) pass.push("--venue", opt("venue"));
    if (DRY) pass.push("--dry-run");
    if (flag("replace-existing")) pass.push("--replace-existing");
    const r = spawnSync(process.execPath, [path.join(__dirname, "seedTrialDishes.js"), ...pass], { stdio: "inherit" });
    if (r.status) throw new Error("seedTrialDishes.js failed");
  }
  console.log("Done.");
}

main().catch((e) => { console.error("Seed failed:", e.message); process.exit(1); });
