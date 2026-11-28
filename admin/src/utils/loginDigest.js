/**
 * loginDigest.js — the login reminders that need data which is NOT in the global adminData preload.
 * fetchLoginDigest() asks the server for it in parallel; every request is optional (a 403 because the role has no
 * access, or a module that isn't enabled, simply produces no toast). Each reminder has a priority `p` (lower = shown first).
 *
 *   p1   subscription     trial ending / trial ended / payment failed (grace period) / payment overdue
 *   p2   payment account  Razorpay not connected (Super Admin) — disappears once set up
 *   p3   payments         payments still pending, refunds waiting
 *   p4   documents        compliance documents expiring within 30 days or already expired
 *   p5   support          tickets still "New" after 24 hours
 *   p6   supplier bills   overdue / due this week, purchase orders past their expected date
 *   p7   waste            waste up 20 %+ on the previous period (with the top item), monthly budget nearly used
 *   p8   checklists       today's opening checklist missing (after 10 AM), yesterday's closing checklist missing
 *   p9   website          still a draft, new enquiries, views this week
 *   p10  schedules        kitchen and service schedule items due today / overdue
 */
const pad = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const plural = (n, one, many) => `${n} ${n === 1 ? one : many || `${one}s`}`;
const rowsOf = (r) => { const d = r && r.data; return Array.isArray(d) ? d : Array.isArray(d && d.data) ? d.data : Array.isArray(d && d.rows) ? d.rows : []; };
const names = (list, n = 3) => list.slice(0, n).join(", ") + (list.length > n ? ` +${list.length - n} more` : "");
const daysTo = (dateStr, today) => Math.round((new Date(`${String(dateStr).slice(0, 10)}T00:00:00`) - new Date(`${today}T00:00:00`)) / 864e5);

export function subscriptionReminders(sub) {
  const out = [], a = sub && sub.access;
  if (!a) return out;
  const left = a.daysLeft;
  if (a.reason === "trial" && left != null && left <= 7) out.push({ p: 1, type: "warning", duration: "permanent", message: `Your trial ends in ${plural(left, "day")} — upgrade to keep your data.` });
  else if (a.reason === "trial_ended") out.push({ p: 1, type: "error", duration: "permanent", message: "Your trial has ended and the account is read-only. Upgrade to continue." });
  else if (a.reason === "past_due_grace" || a.reason === "renewal_overdue") out.push({ p: 1, type: "error", duration: "permanent", message: `Payment failed. Service pauses in ${plural(left == null ? 0 : left, "day")}.` });
  else if (a.reason === "payment_overdue") out.push({ p: 1, type: "error", duration: "permanent", message: "Payment is overdue and the account is read-only. Update your payment method." });
  else if (a.reason === "cancelled_until_period_end" && left != null && left <= 7) out.push({ p: 1, type: "warning", duration: "long", message: `Your subscription ends in ${plural(left, "day")}.` });
  return out;
}

export async function fetchLoginDigest({ api, subscription, isSuperAdmin, adminData = {}, now = new Date() }) {
  const today = iso(now), yesterday = iso(new Date(now.getTime() - 864e5)), out = [...subscriptionReminders(subscription)];
  const get = (url, params) => api.get(url, { params, silent: true }).catch(() => null);
  const [gateway, pay, docs, tickets, invDue, poLate, waste, opening, closing, site, enq, insights] = await Promise.all([
    isSuperAdmin ? get("/payments/gateway") : null,
    get("/payments"),
    get("/documents"),
    get("/support/tickets", { limit: 100 }),
    get("/finance/invoices", { status: "approved", limit: 100 }),
    get("/purchase/orders", { overdue: "true", limit: 50 }),
    get("/waste/summary"),
    get("/opening", { from: today, to: today }),
    get("/closing", { from: yesterday, to: yesterday }),
    get("/cms-admin/site"),
    get("/cms-admin/enquiries"),
    get("/cms-admin/site/insights"),
  ]);

  // p2 — payment account
  if (gateway && gateway.data && gateway.data.configured === false) out.push({ p: 2, type: "warning", duration: "long", message: "Add your Razorpay account (Bank Accounts) to accept UPI payments." });

  // p3 — payments
  const pays = rowsOf(pay);
  const pending = pays.filter((x) => String(x.status).toUpperCase() === "PENDING").length;
  const refunds = pays.filter((x) => x.refundStatus && !/^(processed|completed|none)$/i.test(String(x.refundStatus))).length;
  if (pending) out.push({ p: 3, type: "info", duration: "long", message: `${plural(pending, "payment")} ${pending === 1 ? "is" : "are"} still pending.` });
  if (refunds) out.push({ p: 3, type: "warning", duration: "long", message: `${plural(refunds, "refund")} waiting to be processed.` });

  // p4 — compliance documents
  const dl = rowsOf(docs).map((d) => ({ d, n: d.toDate ? daysTo(d.toDate, today) : null })).filter((x) => x.n != null && x.n <= 30).sort((a, b) => a.n - b.n);
  if (dl.length) out.push({ p: 4, type: dl[0].n < 0 ? "error" : "warning", duration: "permanent", message: `Documents: ${names(dl.map((x) => `${x.d.name} (${x.n < 0 ? "expired" : x.n === 0 ? "today" : `${x.n}d`})`))} ${dl.length === 1 ? "needs" : "need"} renewing.` });

  // p5 — support tickets
  const stale = rowsOf(tickets).filter((t) => /^new$/i.test(String(t.status || "").replace(/[_\s]+/g, " ").trim()) && t.createdAt && now - new Date(t.createdAt) > 864e5).length;
  if (stale) out.push({ p: 5, type: "warning", duration: "long", message: `${plural(stale, "support ticket")} unanswered for over 24 hours.` });

  // p6 — supplier bills and purchase orders
  const inv = rowsOf(invDue).filter((i) => i.dueDate && (Number(i.pendingPaise) > 0 || i.overdue != null || i.status === "approved"));
  const overdue = inv.filter((i) => daysTo(i.dueDate, today) < 0).length, week = inv.filter((i) => { const n = daysTo(i.dueDate, today); return n >= 0 && n <= 7; }).length;
  if (overdue) out.push({ p: 6, type: "error", duration: "long", message: `${plural(overdue, "supplier bill")} overdue.` });
  if (week) out.push({ p: 6, type: "warning", duration: "long", message: `${plural(week, "purchase bill")} due this week.` });
  const late = rowsOf(poLate);
  if (late.length) out.push({ p: 6, type: "warning", duration: "long", message: `Purchase ${late.length === 1 ? "order" : "orders"} not received yet: ${names(late.map((o) => o.poNo || o.supplierName || "PO"))}.` });

  // p7 — waste
  const w = waste && waste.data;
  if (w) {
    if (w.changePct != null && w.changePct >= 20 && w.total > 0) out.push({ p: 7, type: "warning", duration: "long", message: `Waste is up ${Math.round(w.changePct)}% on the previous period${w.topItems && w.topItems[0] ? `, mostly ${w.topItems[0].itemName}` : ""}.` });
    if (w.month && w.month.usedPct != null && w.month.usedPct >= 90) out.push({ p: 7, type: "error", duration: "long", message: `Waste budget ${w.month.usedPct >= 100 ? "exceeded" : `${Math.round(w.month.usedPct)}% used`} this month.` });
  }

  // p8 — checklists (opening after 10 AM; yesterday's closing any time)
  if (opening && rowsOf(opening).length === 0 && now.getHours() >= 10) out.push({ p: 8, type: "warning", duration: "long", message: "Opening checklist not completed today." });
  if (closing && rowsOf(closing).length === 0) out.push({ p: 8, type: "warning", duration: "long", message: "Yesterday's closing checklist was skipped." });

  // p9 — website
  const s = site && site.data;
  if (s && s.id) {
    if (s.status !== "published") out.push({ p: 9, type: "info", duration: "long", message: "Your website is still a draft — publish it to go live." });
    const fresh = rowsOf(enq).filter((e) => e.status === "new").length;
    if (fresh) out.push({ p: 9, type: "info", duration: "long", message: `${plural(fresh, "new website enquiry", "new website enquiries")} waiting.` });
    const wk = insights && insights.data && Array.isArray(insights.data.daily) ? insights.data.daily.slice(-7).reduce((n, x) => n + (x.views || 0), 0) : 0;
    if (s.status === "published" && wk > 0) out.push({ p: 9, type: "info", duration: "long", message: `Your website got ${wk} ${wk === 1 ? "view" : "views"} this week.` });
  }

  // p10 — kitchen and service schedules (already loaded in adminData)
  [["kitchenSchedules", "Kitchen"], ["serviceSchedules", "Service"]].forEach(([key, label]) => {
    const list = (adminData[key] || []).filter((x) => String(x.status || "").toLowerCase() !== "completed" && String(x.status || "").toLowerCase() !== "cancelled");
    const due = list.filter((x) => String(x.date || "").slice(0, 10) === today), missed = list.filter((x) => x.date && String(x.date).slice(0, 10) < today);
    if (missed.length) out.push({ p: 10, type: "warning", duration: "long", message: `${label} schedule: ${plural(missed.length, "task")} from earlier days not completed.` });
    if (due.length) out.push({ p: 10, type: "info", duration: "long", message: `${label} schedule: ${plural(due.length, "task")} due today${due[0].work ? ` (${due[0].work}${due.length > 1 ? ` +${due.length - 1}` : ""})` : ""}.` });
  });

  return out.sort((a, b) => a.p - b.p);
}
