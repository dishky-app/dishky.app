/**
 * emailCampaigns.js — everything that happens AFTER an e-mail is designed:
 *
 *   Audiences        all · ordered recently · inactive · birthdays this month · pick · typed addresses
 *   Sending          background job, per-recipient merge tags ({{customer_name}} {{first_name}} {{restaurant_name}} {{coupon_code}} {{email}})
 *   Scheduling       "send later" — a 1-minute ticker picks due jobs up (also survives a server restart)
 *   History          who got which e-mail, with open + click tracking (pixel + redirect links, signed so they cannot be forged)
 *   Automations      welcome · booking confirmation · birthday — each uses one of your templates
 *   Versions         the last 30 saved versions of every template, restorable
 *
 *   Admin  GET  /emails/audience · POST /emails/:id/send · GET /emails/sends · GET|DELETE /emails/sends/:sid
 *          GET  /emails/automations · PUT /emails/automations/:key · GET /emails/:id/versions[/:vid]
 *   Public GET  /e/o/:token.gif (open pixel) · GET /e/c/:token?u=… (click redirect)
 */
const features = require("./cmsFeatures");
const { getModel } = require("../../core/genericModel");
const { runInTenant, currentTenantId } = require("../../core/tenancy");

const { Send, OptOut, Auto, AutoLog, EmailVersion, EMAIL_RE, sign, unsubToken, safeEq } = features;
const GIF = Buffer.from("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7", "base64");
const AUTOS = [
  { key: "welcome", label: "Welcome email", desc: "Sent once, when a new customer signs up with an email address." },
  { key: "booking", label: "Booking confirmation", desc: "Sent when a customer makes a booking (table, event, catering, celebration). Use {{booking_type}}, {{booking_date}}, {{booking_time}}, {{guests}}." },
  { key: "birthday", label: "Birthday offer", desc: "Sent on the customer's birthday (needs a birthday on their profile). Use {{coupon_code}} for the gift." },
];
let CTX = null;
const b64 = (s) => Buffer.from(s).toString("base64url");
const unb64 = (s) => Buffer.from(s, "base64url").toString();
const unesc = (v) => String(v).replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&#x27;/gi, "'").replace(/&amp;/g, "&");
const oneLine = (v) => String(v).replace(/[\r\n\u2028\u2029]+/g, " ").trim();
/** the restaurant's local clock (India by default) — used for "today's birthdays" */
function localParts(date = new Date()) {
  const tz = process.env.CMS_TZ || "Asia/Kolkata";
  try {
    const o = {}; for (const p of new Intl.DateTimeFormat("en-GB", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" }).formatToParts(date)) o[p.type] = p.value;
    return { y: +o.year, m: +o.month, d: +o.day, h: +o.hour, day: `${o.year}-${o.month}-${o.day}` };
  } catch { return { y: date.getFullYear(), m: date.getMonth() + 1, d: date.getDate(), h: date.getHours(), day: date.toISOString().slice(0, 10) }; }
}
const rawMerge = (str, vars) => String(str).replace(/\{\{\s*([a-z_]+)\s*\}\}/gi, (m, k) => (Object.prototype.hasOwnProperty.call(vars, k.toLowerCase()) ? String(vars[k.toLowerCase()] || "") : m));

/** month/day of a birthday value in any common shape (Date, ISO, dd/mm/yyyy, mm-dd) */
function birthMD(v) {
  if (!v) return null;
  const s = String(v).trim();
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s); if (m) return [+m[2], +m[3]];
  m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/.exec(s); if (m) return +m[1] > 12 ? [+m[2], +m[1]] : [+m[2], +m[1]]; // dd/mm/yyyy (India)
  m = /^(\d{1,2})-(\d{1,2})$/.exec(s); if (m) return [+m[1], +m[2]];
  const d = new Date(s); return isNaN(d) ? null : [d.getMonth() + 1, d.getDate()];
}
const birthOf = (u) => birthMD(u.birthday || u.dob || u.dateOfBirth || u.birthDate || u.birthdate);
const USER_FIELDS = "id name email birthday dob dateOfBirth birthDate birthdate";

async function loadUsers() { return getModel("users").find({ email: { $exists: true, $ne: "" } }).select(USER_FIELDS).lean(); }
async function orderedSince(days) { return new Set((await getModel("orders").distinct("userId", { createdAt: { $gte: new Date(Date.now() - days * 864e5) } })).map(String)); }

/** audience descriptor → [{name,email}] (opted-out, invalid and duplicate addresses removed). Must run inside the restaurant's tenant context. */
async function resolveAudience(rid, a) {
  a = a || {};
  const optOut = new Set((await OptOut.find({ restaurantId: rid }).select("email").lean()).map((o) => o.email));
  let list = [];
  if (a.type === "custom") list = (Array.isArray(a.emails) ? a.emails : []).map((e) => ({ name: "", email: String(e).trim().toLowerCase() }));
  else {
    let users = await loadUsers();
    if (a.type === "recent") { const ids = await orderedSince([30, 90].includes(Number(a.days)) ? Number(a.days) : 30); users = users.filter((u) => ids.has(String(u.id))); }
    else if (a.type === "inactive") { const ids = await orderedSince(90); users = users.filter((u) => !ids.has(String(u.id))); }
    else if (a.type === "birthdays") { const mo = new Date().getMonth() + 1; users = users.filter((u) => { const b = birthOf(u); return b && b[0] === mo; }); }
    else if (a.type === "pick") { const ids = new Set((Array.isArray(a.ids) ? a.ids : []).map(String)); users = users.filter((u) => ids.has(String(u.id))); }
    list = users.map((u) => ({ name: u.name || "", email: String(u.email).trim().toLowerCase() }));
  }
  const seen = new Set();
  return list.filter((r) => { if (!EMAIL_RE.test(r.email) || optOut.has(r.email) || seen.has(r.email)) return false; seen.add(r.email); return true; });
}

/** builds the final per-recipient message: merge tags, unsubscribe link, tracked links + open pixel */
function personalise(ctx, found, c, r, job, i, base) {
  const first = (r.name || "").trim().split(/\s+/)[0] || "there";
  const vars = { customer_name: (r.name || "").trim() || "there", first_name: first, restaurant_name: c.brand, coupon_code: c.couponCode || "", email: r.email, ...(job.vars || {}) };
  const unsub = `${base}/CMS/unsubscribe/${unsubToken(job.restaurantId, r.email)}`;
  let html = ctx.email.mergeTags(ctx.email.renderEmail(found.base, { ...c, unsubscribe: unsub }), vars);
  html = html.replace(/href="(https?:\/\/[^"]+)"/gi, (m, url) => {
    const u = unesc(url);
    if (u.includes("/CMS/unsubscribe/")) return m;
    return `href="${base}/CMS/e/c/${job.id}.${i}.${sign(`c|${job.id}|${i}|${u}`)}?u=${b64(u)}"`;
  });
  html = html.replace("</body>", `<img src="${base}/CMS/e/o/${job.id}.${i}.${sign(`o|${job.id}|${i}`)}.gif" width="1" height="1" alt="" style="display:none;border:0"></body>`);
  const subject = oneLine(rawMerge(c.subject, vars));
  return { to: r.email, subject, text: `${subject}\n\n${rawMerge(c.preheader || "", vars)}\n\nUnsubscribe: ${unsub}`, html };
}

/** runs one send job to completion. Safe to call for scheduled jobs (re-resolves the audience at send time). */
async function runJob(job) {
  const ctx = CTX; if (!ctx) return;
  const { sendMail } = require("../../services/Mailer");
  await runInTenant(job.restaurantId, async () => {
    try {
      const found = await ctx.baseOf(job.restaurantId, job.payload.templateId); if (!found) throw new Error("template gone");
      const c = ctx.email.clean(found.base, job.payload.content);
      let list = job.payload.recipients || await resolveAudience(job.restaurantId, job.payload.audience);
      list = list.slice(0, 500);
      if (!list.length) { await Send.updateOne({ id: job.id }, { status: "failed", total: 0, note: "No customers matched this audience when the email was due." }); return; }
      await Send.updateOne({ id: job.id }, { total: list.length, recipients: list.map((r, i) => ({ i, name: r.name, email: r.email, status: "pending" })) });
      const base = job.base || "";
      let sent = 0, failed = 0, note = "";
      for (let k = 0; k < list.length; k += 2) {
        await Promise.all(list.slice(k, k + 2).map(async (r, j) => {
          const i = k + j;
          try {
            const r2 = await sendMail(personalise(ctx, found, c, r, job, i, base));
            if (r2 && r2.sent) { sent++; await Send.updateOne({ id: job.id, "recipients.i": i }, { $set: { "recipients.$.status": "sent", "recipients.$.sentAt": new Date() } }); }
            else { failed++; note = "Some messages could not be delivered. Check the server's SMTP settings."; await Send.updateOne({ id: job.id, "recipients.i": i }, { $set: { "recipients.$.status": "failed" } }); }
          } catch { failed++; await Send.updateOne({ id: job.id, "recipients.i": i }, { $set: { "recipients.$.status": "failed" } }).catch(() => {}); }
        }));
        await Send.updateOne({ id: job.id }, { sent, failed, note });
        await new Promise((r) => setTimeout(r, 250));
      }
      await Send.updateOne({ id: job.id }, { status: sent ? "done" : "failed", sent, failed, note });
    } catch (e) { await Send.updateOne({ id: job.id }, { status: "failed", note: "Sending stopped unexpectedly." }).catch(() => {}); }
  });
}

/** one automatic e-mail to one customer (welcome / booking / birthday). Never throws. */
async function fire(key, { rid, email, name, vars = {}, period = "once" } = {}) {
  try {
    const ctx = CTX; rid = rid || currentTenantId(); email = String(email || "").trim().toLowerCase();
    if (!ctx || !rid || !EMAIL_RE.test(email) || !(process.env.SMTP_USER && process.env.SMTP_PASS)) return false;
    const auto = await Auto.findOne({ restaurantId: rid, key, enabled: true }).lean(); if (!auto || !auto.templateId) return false;
    if (await OptOut.findOne({ restaurantId: rid, email }).lean()) return false;
    const base = String(auto.base || process.env.PUBLIC_API_URL || process.env.API_URL || process.env.SERVER_URL || process.env.BASE_URL || "").replace(/\/+$/, "");
    if (!/^https?:\/\//i.test(base)) { console.warn(`[cms] automatic email "${key}" skipped: no public server address saved. Open Email > Automatic and save once.`); return false; }
    try { await AutoLog.create({ restaurantId: rid, key, email, period: String(period) }); } catch { return false; } // already sent for this period
    const found = await ctx.baseOf(rid, auto.templateId); if (!found) return false;
    const c = ctx.email.clean(found.base, await ctx.contentOf(rid, auto.templateId, found));
    const job = await Send.create({ restaurantId: rid, templateId: auto.templateId, templateName: found.name, subject: c.subject, total: 1, audience: "auto", trigger: key, base, status: "sending", recipients: [{ i: 0, name: name || "", email, status: "pending" }] });
    job.vars = vars;
    const r = await require("../../services/Mailer").sendMail(personalise(ctx, found, c, { name, email }, job, 0, base));
    await Send.updateOne({ id: job.id }, { status: r && r.sent ? "done" : "failed", sent: r && r.sent ? 1 : 0, failed: r && r.sent ? 0 : 1, "recipients.0.status": r && r.sent ? "sent" : "failed", "recipients.0.sentAt": new Date() });
    return true;
  } catch (e) { console.warn(`[cms] automatic email "${key}" failed:`, e && e.message); return false; }
}

/** today's birthdays, once per day per restaurant */
async function birthdayRound() {
  const lp = localParts(), day = lp.day;
  if (lp.h < 9) return;
  const autos = await Auto.find({ key: "birthday", enabled: true, lastRun: { $ne: day } }).lean();
  for (const a of autos) {
    const claimed = await Auto.updateOne({ _id: a._id, lastRun: { $ne: day } }, { lastRun: day });
    if (!claimed.modifiedCount) continue;
    await runInTenant(a.restaurantId, async () => {
      const mo = lp.m, d = lp.d;
      for (const u of await loadUsers()) { const b = birthOf(u); if (b && b[0] === mo && b[1] === d) await fire("birthday", { rid: a.restaurantId, email: u.email, name: u.name, period: String(lp.y) }); }
    }).catch(() => {});
  }
}

let timer = null;
async function tick() {
  try {
    for (;;) {
      const job = await Send.findOneAndUpdate({ status: "scheduled", scheduledFor: { $lte: new Date() } }, { status: "sending" }, { returnDocument: "after" }).lean();
      if (!job) break;
      runJob(job);
    }
    await birthdayRound();
  } catch { /* the ticker must never crash the server */ }
}
async function recoverStuck() { // a restart mid-send leaves jobs in "sending": mark them so the history is honest
  try { await Send.updateMany({ status: "sending", updatedAt: { $lt: new Date(Date.now() - 30 * 60 * 1000) } }, { status: "failed", note: "Interrupted by a server restart." }); } catch { /* ignore */ }
}

/** keeps the last 30 saved versions of a template (a new one only when the content changed) */
async function snapshotEmail(rid, templateId, content, label = "") {
  try {
    const last = await EmailVersion.findOne({ restaurantId: rid, templateId }).sort({ createdAt: -1 }).select("content createdAt").lean();
    if (last && JSON.stringify(last.content) === JSON.stringify(content)) return;
    await EmailVersion.create({ restaurantId: rid, templateId, content, label });
    const old = await EmailVersion.find({ restaurantId: rid, templateId }).sort({ createdAt: -1 }).skip(30).select("_id").lean();
    if (old.length) await EmailVersion.deleteMany({ _id: { $in: old.map((o) => o._id) } });
  } catch { /* history is best-effort */ }
}

function mountAdmin(router, ctx) {
  const { guard, need, fail, siteRoot, logAudit, email, baseOf } = ctx;
  CTX = ctx;
  if (!timer) { timer = setInterval(tick, 60 * 1000); if (timer.unref) timer.unref(); recoverStuck(); const t0 = setTimeout(tick, 5000); if (t0.unref) t0.unref(); }

  router.get("/emails/audience", ...guard, async (_req, res) => {
    try {
      const rid = need(res); if (!rid) return;
      const users = await loadUsers();
      const out = new Set((await OptOut.find({ restaurantId: rid }).select("email").lean()).map((o) => o.email));
      const valid = users.filter((u) => EMAIL_RE.test(String(u.email || "").trim()));
      const sendable = valid.filter((u) => !out.has(String(u.email).trim().toLowerCase()));
      const r30 = await orderedSince(30), r90 = await orderedSince(90), mo = new Date().getMonth() + 1;
      res.json({ total: users.length, withEmail: valid.length, optedOut: valid.length - sendable.length, sendable: sendable.length,
        recent30: sendable.filter((u) => r30.has(String(u.id))).length, recent90: sendable.filter((u) => r90.has(String(u.id))).length,
        inactive90: sendable.filter((u) => !r90.has(String(u.id))).length, birthdays: sendable.filter((u) => { const b = birthOf(u); return b && b[0] === mo; }).length,
        customers: sendable.slice(0, 1000).map((u) => ({ id: String(u.id), name: u.name || "", email: String(u.email).trim().toLowerCase() })), smtp: !!(process.env.SMTP_USER && process.env.SMTP_PASS) });
    } catch (e) { fail(res, e); }
  });

  router.post("/emails/:id/send", ...guard, async (req, res) => {
    try {
      const rid = need(res); if (!rid) return;
      if (!(process.env.SMTP_USER && process.env.SMTP_PASS)) return res.status(503).json({ error: "Email sending is not set up on the server (SMTP_USER / SMTP_PASS)." });
      const found = await baseOf(rid, req.params.id); if (!found) return res.status(404).json({ error: "Template not found" });
      const b = req.body || {}, c = email.clean(found.base, b.content || found.base.defaults), a = b.audience || {};
      if (!String(c.subject || "").trim()) return res.status(400).json({ error: "Add a subject line before sending." });
      let at = null;
      if (b.scheduleAt) { at = new Date(b.scheduleAt); if (isNaN(at) || at.getTime() < Date.now() + 60 * 1000) return res.status(400).json({ error: "Pick a time at least a few minutes from now." }); if (at.getTime() > Date.now() + 90 * 864e5) return res.status(400).json({ error: "You can schedule up to 90 days ahead." }); }
      const list = await resolveAudience(rid, a);
      if (!list.length) return res.status(400).json({ error: "No customers with a valid email address match this audience." });
      if (list.length > 500) return res.status(400).json({ error: `That's ${list.length} recipients — please send to at most 500 at a time.` });
      const payload = { templateId: req.params.id, content: c, audience: a, ...(at ? {} : { recipients: list }) };
      const job = await Send.create({ restaurantId: rid, templateId: req.params.id, templateName: found.name, subject: c.subject, total: list.length, audience: a.type || "all", by: req.admin && req.admin.id, base: siteRoot(req), payload, status: at ? "scheduled" : "sending", scheduledFor: at || undefined });
      logAudit && logAudit(req, { action: "create", resource: "cmsEmailSend", targetId: job.id, after: { template: found.name, recipients: list.length, scheduled: at ? at.toISOString() : null } });
      res.status(202).json({ id: job.id, total: list.length, scheduled: !!at });
      if (!at) runJob(job.toObject()).catch(() => {});
    } catch (e) { fail(res, e); }
  });

  const brief = "-_id -restaurantId -payload -recipients";
  router.get("/emails/sends", ...guard, async (req, res) => { try { const rid = need(res); if (!rid) return; res.json(await Send.find({ restaurantId: rid }).sort({ createdAt: -1 }).limit(50).select(brief).lean()); } catch (e) { fail(res, e); } });
  router.get("/emails/sends/:sid", ...guard, async (req, res) => { try { const rid = need(res); if (!rid) return; const s = await Send.findOne({ restaurantId: rid, id: req.params.sid }).select("-_id -restaurantId -payload").lean(); if (!s) return res.status(404).json({ error: "Not found" }); res.json(s); } catch (e) { fail(res, e); } });
  router.delete("/emails/sends/:sid", ...guard, async (req, res) => {
    try { const rid = need(res); if (!rid) return; const r = await Send.updateOne({ restaurantId: rid, id: req.params.sid, status: "scheduled" }, { status: "cancelled", note: "Cancelled before sending." }); if (!r.modifiedCount) return res.status(400).json({ error: "Only scheduled emails can be cancelled." }); res.json({ ok: true }); } catch (e) { fail(res, e); }
  });

  router.get("/emails/automations", ...guard, async (_req, res) => {
    try {
      const rid = need(res); if (!rid) return; const saved = await Auto.find({ restaurantId: rid }).lean();
      res.json(await Promise.all(AUTOS.map(async (d) => { const s = saved.find((x) => x.key === d.key); const f = s && s.templateId ? await baseOf(rid, s.templateId) : null; return { ...d, enabled: !!(s && s.enabled && f), templateId: f ? s.templateId : "", templateName: f ? f.name : "" }; })));
    } catch (e) { fail(res, e); }
  });
  router.put("/emails/automations/:key", ...guard, async (req, res) => {
    try {
      const rid = need(res); if (!rid) return; if (!AUTOS.some((d) => d.key === req.params.key)) return res.status(404).json({ error: "Unknown automation" });
      const b = req.body || {}, enabled = !!b.enabled;
      if (enabled) { if (!(await baseOf(rid, String(b.templateId || "")))) return res.status(400).json({ error: "Choose a template for this email." }); }
      await Auto.updateOne({ restaurantId: rid, key: req.params.key }, { $set: { enabled, templateId: enabled ? String(b.templateId) : "", base: siteRoot(req) } }, { upsert: true });
      res.json({ ok: true });
    } catch (e) { fail(res, e); }
  });

  router.get("/emails/:id/versions", ...guard, async (req, res) => { try { const rid = need(res); if (!rid) return; res.json(await EmailVersion.find({ restaurantId: rid, templateId: req.params.id }).sort({ createdAt: -1 }).limit(30).select("-_id id label createdAt").lean()); } catch (e) { fail(res, e); } });
  router.get("/emails/:id/versions/:vid", ...guard, async (req, res) => { try { const rid = need(res); if (!rid) return; const v = await EmailVersion.findOne({ restaurantId: rid, templateId: req.params.id, id: req.params.vid }).select("-_id content createdAt").lean(); if (!v) return res.status(404).json({ error: "Version not found" }); res.json(v); } catch (e) { fail(res, e); } });
}

function mountPublic(router) {
  const parse = (t) => { const m = /^(snd_[a-f0-9]+)\.(\d+)\.([\w-]+)$/.exec(String(t || "")); return m ? { id: m[1], i: +m[2], sig: m[3] } : null; };
  const open = async (id, i) => {
    await Send.updateOne({ id, recipients: { $elemMatch: { i, opens: 0 } } }, { $inc: { uniqueOpens: 1 } });
    await Send.updateOne({ id, "recipients.i": i }, { $inc: { "recipients.$.opens": 1 }, $set: { "recipients.$.openedAt": new Date() } });
  };
  router.get("/e/o/:t.gif", async (req, res) => {
    res.set({ "Content-Type": "image/gif", "Cache-Control": "no-store, max-age=0" }).end(GIF);
    try { const p = parse(req.params.t); if (p && safeEq(sign(`o|${p.id}|${p.i}`), p.sig)) await open(p.id, p.i); } catch { /* tracking must never break an email */ }
  });
  router.get("/e/c/:t", async (req, res) => {
    let url = ""; try { url = unb64(String(req.query.u || "")); } catch { /* ignore */ }
    const p = parse(req.params.t);
    if (!p || !/^https?:\/\//i.test(url) || !safeEq(sign(`c|${p.id}|${p.i}|${url}`), p.sig)) return res.status(400).type("text").send("Invalid link");
    res.redirect(302, url);
    try {
      await open(p.id, p.i);
      await Send.updateOne({ id: p.id, recipients: { $elemMatch: { i: p.i, clicks: 0 } } }, { $inc: { uniqueClicks: 1 } });
      await Send.updateOne({ id: p.id, "recipients.i": p.i }, { $inc: { "recipients.$.clicks": 1 }, $set: { "recipients.$.clickedAt": new Date() } });
    } catch { /* ignore */ }
  });
}

module.exports = { mountAdmin, mountPublic, fire, snapshotEmail, resolveAudience, birthMD, AUTOS };
