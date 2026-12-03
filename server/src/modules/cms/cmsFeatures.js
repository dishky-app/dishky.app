/**
 * cmsFeatures.js — the "extras" of the Website & E-mail CMS, kept apart from the core routes in cms.js:
 *
 *   Publish checklist       name / phone / address / hours / menu / images must be the owner's own before going live
 *   Real content            GET /site/account (name, phone, address, hours from the account) and /site/menu-import (dishes)
 *   Drafts & versions       autosaved draft (never touches the live site) + the last saved versions to restore
 *   Image library           list / delete the uploaded images
 *   Enquiry form            public POST /<site>/enquiry → inbox in the admin panel
 *   Insights                page views per day + clicks on call / directions / social / buttons
 *   Custom domain           DNS TXT verification, then the site is served on the owner's own domain
 *   E-mail                  audience + "send to my customers" (background job, opt-out link), spam score and
 *                           broken-link check, inbox previews (Gmail / Outlook / dark), "my templates"
 */
const crypto = require("crypto");
const dns = require("dns").promises;
const net = require("net");
const mongoose = require("mongoose");
const { getModel } = require("../../core/genericModel");

const opts = { versionKey: false, tenantScoped: false, timestamps: true };
const rid = (p) => `${p}_${crypto.randomBytes(8).toString("hex")}`;
const model = (name, schema, coll) => mongoose.models[name] || mongoose.model(name, schema, coll);

const Enquiry = model("CmsEnquiry", new mongoose.Schema({
  id: { type: String, unique: true, default: () => rid("enq") }, restaurantId: { type: String, required: true, index: true }, siteId: { type: String, required: true, index: true },
  name: String, phone: String, email: String, message: String, status: { type: String, enum: ["new", "read"], default: "new" }, ip: String,
}, opts), "cmsEnquiries");

const Version = model("CmsVersion", new mongoose.Schema({
  id: { type: String, unique: true, default: () => rid("ver") }, restaurantId: { type: String, required: true, index: true }, siteId: { type: String, required: true, index: true },
  templateId: String, content: mongoose.Schema.Types.Mixed, by: String, label: { type: String, default: "" },
}, opts), "cmsVersions");

const Hit = model("CmsHit", new mongoose.Schema({
  restaurantId: { type: String, required: true, index: true }, siteId: { type: String, required: true }, day: { type: String, required: true },
  views: { type: Number, default: 0 }, clicks: { type: mongoose.Schema.Types.Mixed, default: {} }, labels: { type: mongoose.Schema.Types.Mixed, default: {} },
}, opts), "cmsHits");
Hit.collection.createIndex({ siteId: 1, day: 1 }, { unique: true }).catch(() => {});

const Design = model("CmsEmailDesign", new mongoose.Schema({
  id: { type: String, unique: true, default: () => rid("my") }, restaurantId: { type: String, required: true, index: true },
  baseId: { type: String, required: true }, name: { type: String, required: true }, content: mongoose.Schema.Types.Mixed,
  live: { type: Boolean, default: false }, liveAt: { type: Date, default: null }, // live = the owner put this e-mail design to use; otherwise it is a "recent"
}, opts), "cmsEmailDesigns");

const Send = model("CmsEmailSend", new mongoose.Schema({
  id: { type: String, unique: true, default: () => rid("snd") }, restaurantId: { type: String, required: true, index: true }, templateId: String, templateName: String, subject: String,
  status: { type: String, enum: ["scheduled", "sending", "done", "failed", "cancelled"], default: "sending" }, total: { type: Number, default: 0 }, sent: { type: Number, default: 0 }, failed: { type: Number, default: 0 },
  audience: String, note: { type: String, default: "" }, by: String, trigger: { type: String, default: "" },
  scheduledFor: Date, payload: mongoose.Schema.Types.Mixed, base: { type: String, default: "" },
  uniqueOpens: { type: Number, default: 0 }, uniqueClicks: { type: Number, default: 0 },
  recipients: [new mongoose.Schema({ i: Number, name: String, email: String, status: { type: String, default: "pending" }, opens: { type: Number, default: 0 }, clicks: { type: Number, default: 0 }, sentAt: Date, openedAt: Date, clickedAt: Date }, { _id: false })],
}, opts), "cmsEmailSends");

const EmailVersion = model("CmsEmailVersion", new mongoose.Schema({
  id: { type: String, unique: true, default: () => rid("ev") }, restaurantId: { type: String, required: true, index: true }, templateId: { type: String, index: true },
  content: mongoose.Schema.Types.Mixed, label: { type: String, default: "" },
}, opts), "cmsEmailVersions");

const Auto = model("CmsEmailAuto", new mongoose.Schema({
  restaurantId: { type: String, required: true }, key: { type: String, required: true }, enabled: { type: Boolean, default: false }, templateId: { type: String, default: "" }, base: { type: String, default: "" }, lastRun: { type: String, default: "" },
}, opts), "cmsEmailAutos");
Auto.collection.createIndex({ restaurantId: 1, key: 1 }, { unique: true }).catch(() => {});
const AutoLog = model("CmsEmailAutoLog", new mongoose.Schema({ restaurantId: String, key: String, email: String, period: String }, opts), "cmsEmailAutoLogs");
AutoLog.collection.createIndex({ restaurantId: 1, key: 1, email: 1, period: 1 }, { unique: true }).catch(() => {});

const OptOut = model("CmsEmailOptOut", new mongoose.Schema({ restaurantId: { type: String, required: true }, email: { type: String, required: true } }, opts), "cmsEmailOptOuts");
OptOut.collection.createIndex({ restaurantId: 1, email: 1 }, { unique: true }).catch(() => {});

/* ── tiny in-memory rate limiter for the public POST endpoints ── */
const buckets = new Map();
function limited(key, max, windowMs) {
  const now = Date.now(), arr = (buckets.get(key) || []).filter((t) => now - t < windowMs);
  if (arr.length >= max) { buckets.set(key, arr); return true; }
  arr.push(now); buckets.set(key, arr);
  if (buckets.size > 5000) for (const [k, v] of buckets) if (!v.length || now - v[v.length - 1] > windowMs) buckets.delete(k);
  return false;
}
const ipOf = (req) => String(req.ip || (req.socket && req.socket.remoteAddress) || "x");
/** calendar day in the restaurant's timezone (India by default) so "today" rolls over at local midnight */
const dayOf = (date = new Date()) => { try { return new Intl.DateTimeFormat("en-CA", { timeZone: process.env.CMS_TZ || "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(date); } catch { return date.toISOString().slice(0, 10); } };
const today = () => dayOf();
const clip = (v, n) => String(v == null ? "" : v).replace(/[\u0000-\u0008\u000b-\u001f]/g, "").trim().slice(0, n);
const oneLine = (v, n) => clip(v, n).replace(/[\r\n\t]+/g, " ");
const escH = (v) => String(v == null ? "" : v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/* ─────────────────────────────────────────────────────────────
   PUBLISH CHECKLIST
───────────────────────────────────────────────────────────── */
function makeChecklist(site) {
  const js = (v) => JSON.stringify(v);
  const samples = { name: new Set(), phone: new Set(), address: new Set(), hours: new Set(), menu: new Set() };
  for (const t of site.TEMPLATES) {
    const c = site.cleanContent(t.content);
    samples.name.add(c.brand.name); samples.phone.add(c.brand.phone); samples.address.add(c.brand.address); samples.hours.add(js(c.contact.hours)); samples.menu.add(js(c.menu.categories));
  }
  const imagesOf = (c) => [c.brand.logo, c.hero.image, c.about.image, ...((c.gallery.images || []).map((g) => g.url)), ...((c.menu.categories || []).flatMap((k) => (k.items || []).map((i) => i.image)))].filter((x) => x && String(x).trim());
  return function checklist(content) {
    const c = site.cleanContent(content);
    const itemCount = (c.menu.categories || []).reduce((n, k) => n + (k.items || []).filter((i) => i.name).length, 0);
    return [
      { id: "name", label: "Your restaurant name", done: !!c.brand.name.trim() && !samples.name.has(c.brand.name), hint: "Replace the sample name with your own.", section: "brand" },
      { id: "phone", label: "Phone number", done: !!c.brand.phone.trim() && !samples.phone.has(c.brand.phone), hint: "Guests need a number to call or book.", section: "brand" },
      { id: "address", label: "Address", done: !!c.brand.address.trim() && !samples.address.has(c.brand.address), hint: "Add where guests can find you.", section: "brand" },
      { id: "hours", label: "Opening hours", done: (c.contact.hours || []).length > 0 && !samples.hours.has(js(c.contact.hours)), hint: "Set your real working hours.", section: "contact" },
      { id: "menu", label: "Menu with your dishes", done: itemCount > 0 && !samples.menu.has(js(c.menu.categories)), hint: "Add your dishes — or use “Fill from my menu”.", section: "menu" },
      { id: "images", label: "At least one image", done: imagesOf(c).length > 0, hint: "Add a logo, hero picture, or gallery photo.", section: "brand" },
    ];
  };
}

/* ─────────────────────────────────────────────────────────────
   SSRF-safe link checking
───────────────────────────────────────────────────────────── */
const privateIp = (ip) => {
  if (net.isIPv6(ip)) { const l = ip.toLowerCase(); return l === "::1" || l.startsWith("fc") || l.startsWith("fd") || l.startsWith("fe80") || l.startsWith("::ffff:127.") || l.startsWith("::ffff:10.") || l.startsWith("::ffff:192.168."); }
  const p = ip.split(".").map(Number);
  return p[0] === 10 || p[0] === 127 || p[0] === 0 || (p[0] === 169 && p[1] === 254) || (p[0] === 172 && p[1] >= 16 && p[1] <= 31) || (p[0] === 192 && p[1] === 168) || (p[0] === 100 && p[1] >= 64 && p[1] <= 127);
};
async function hostIsPublic(hostname) {
  const addrs = await dns.lookup(hostname, { all: true });
  return addrs.length > 0 && !addrs.some((a) => privateIp(a.address));
}
async function checkLink(u) {
  let parsed; try { parsed = new URL(u); } catch { return { url: u, ok: false, note: "Not a valid link" }; }
  if (!/^https?:$/.test(parsed.protocol)) return { url: u, ok: true, note: "Skipped" };
  // every hop (including redirects) is resolved and refused if it points at a private address
  const go = async (method, target) => {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 5000);
    try {
      const r = await fetch(target, { method, redirect: "manual", signal: ctl.signal, headers: { "User-Agent": "DishkyLinkCheck/1.0" } });
      try { if (r.body && r.body.cancel) await r.body.cancel(); } catch { /* ignore */ }
      return r;
    } finally { clearTimeout(t); }
  };
  const walk = async (method) => {
    let target = u;
    for (let hop = 0; hop < 5; hop++) {
      const p = new URL(target);
      if (!/^https?:$/.test(p.protocol)) return { status: 200 };
      let pub; try { pub = await hostIsPublic(p.hostname); } catch { return { dns: true }; }
      if (!pub) return { priv: true };
      const r = await go(method, target);
      if (r.status >= 300 && r.status < 400 && r.headers.get("location")) { target = new URL(r.headers.get("location"), target).toString(); continue; }
      return { status: r.status };
    }
    return { status: 310 };
  };
  try {
    let r = await walk("HEAD");
    if (r.status === 405 || r.status === 403 || r.status === 400) r = await walk("GET");
    if (r.dns) return { url: u, ok: false, note: "Domain not found" };
    if (r.priv) return { url: u, ok: false, note: "Points to a private address" };
    return { url: u, ok: r.status < 400, status: r.status, note: r.status < 400 ? "OK" : `Returned ${r.status}` };
  } catch (e) { return { url: u, ok: false, note: e && e.name === "AbortError" ? "Timed out" : "Could not be reached" }; }
}

/* ─────────────────────────────────────────────────────────────
   spam score (0 = clean … 10 = likely spam) — plain, explainable rules
───────────────────────────────────────────────────────────── */
const SPAM_WORDS = ["winner", "urgent", "act now", "100% free", "guarantee", "no obligation", "click here", "buy now", "limited time", "risk free", "congratulations", "earn money", "cash prize", "free money", "$$$", "!!!"];
const reEsc = (w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const hasWord = (hay, w) => new RegExp(/^\w/.test(w) ? `(^|[^\\w-])${reEsc(w)}(?![\\w-])` : reEsc(w), "i").test(hay);
function spamCheck(c, html) {
  const items = []; let score = 0;
  const add = (level, msg, pts = 0) => { items.push({ level, msg }); score += pts; };
  const subject = String(c.subject || "").trim();
  const text = html.replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&[a-z#0-9]+;/gi, " ").replace(/\s+/g, " ").trim();
  if (!subject) add("bad", "No subject line — most inboxes treat this as suspicious.", 2);
  else {
    if (subject.length > 60) add("warn", `Subject is ${subject.length} characters; keep it under 60 so it isn't cut off on phones.`, subject.length > 90 ? 1 : 0.5);
    const letters = subject.replace(/[^A-Za-z]/g, ""); if (letters.length > 6 && letters === letters.toUpperCase()) add("bad", "Subject is ALL CAPS.", 1.5);
    if ((subject.match(/[!?]/g) || []).length > 2) add("warn", "Too many ! or ? in the subject.", 1);
    if (/[₹$€£]\s?\d/.test(subject) && /free|off/i.test(subject)) add("warn", "Money + “free/off” in the subject can trigger filters.", 0.5);
  }
  const hits = SPAM_WORDS.filter((w) => hasWord(subject + " " + text, w));
  if (hits.length) add(hits.length > 2 ? "bad" : "warn", `Spam-trigger words: ${hits.slice(0, 6).join(", ")}.`, Math.min(2.5, hits.length * 0.7));
  if (!/unsubscribe/i.test(html)) add("bad", "No unsubscribe link — required by anti-spam rules.", 2);
  else if (/example\.com/i.test(c.unsubscribe || "")) add("warn", "Unsubscribe link is still the sample one (it is replaced automatically when you use “Send to my customers”).", 0);
  if (!String(c.address || "").trim()) add("warn", "Add your postal address to the footer — it builds trust and is often required.", 1);
  if (text.length < 120) add("warn", "Very little text. Image-heavy emails with few words are often filtered.", 1);
  const imgs = (html.match(/<img\b/gi) || []).length;
  if (imgs && text.length / imgs < 60) add("warn", "Many images for the amount of text.", 0.5);
  if (/\b(bit\.ly|tinyurl|goo\.gl|t\.co|is\.gd)\//i.test(html)) add("warn", "Link shorteners are often flagged as spam.", 1);
  const noAlt = (html.match(/<img\b[^>]*>/gi) || []).filter((t) => !/\balt="[^"]*\S[^"]*"/i.test(t) && !/width="1"[^>]*height="1"/i.test(t) && !/height="46"/i.test(t)).length;
  if (noAlt) add("warn", `${noAlt} image${noAlt > 1 ? "s have" : " has"} no description (alt text) — add one so it makes sense when images are blocked.`, 0.3);
  const deadLinks = (html.match(/<a\b[^>]*href="#"[^>]*>/gi) || []).length;
  if (deadLinks) add("warn", `${deadLinks} button${deadLinks > 1 ? "s or links have" : " or link has"} no valid destination (empty or unsafe address).`, 0.5);
  if (!String(c.preheader || "").trim()) add("info", "Add preview text — it is shown next to the subject in the inbox.", 0);
  if (/\{\{\s*coupon_code\s*\}\}/i.test(html) && !String(c.couponCode || "").trim()) add("warn", "The email uses {{coupon_code}} but no coupon code is set (Design tab).", 0.3);
  const kb = Buffer.byteLength(html) / 1024;
  if (kb > 102) add("bad", `The email is ${Math.round(kb)} KB — Gmail clips messages over 102 KB.`, 1);
  else if (kb > 80) add("warn", `The email is ${Math.round(kb)} KB (Gmail clips at 102 KB).`, 0);
  if (!/^https?:/i.test(String(c.website || ""))) add("info", "No website link set.", 0);
  if (!items.some((i) => i.level !== "info")) items.unshift({ level: "ok", msg: "Looks clean — no common spam triggers found." });
  score = Math.max(0, Math.min(10, Math.round(score * 10) / 10));
  return { score, level: score < 2.5 ? "good" : score < 5 ? "ok" : "risky", items, sizeKb: Math.round(kb * 10) / 10 };
}

/* ── inbox previews ── */
function inboxView(html, mode, c, brand) {
  const banner = (bg, txt) => `<div style="font:12px Arial,sans-serif;background:${bg};color:#fff;padding:7px 14px;text-align:center">${txt}</div>`;
  const head = (name) => `<div style="font:14px Arial,sans-serif;background:#fff;border-bottom:1px solid #e5e5e5;padding:14px 18px;color:#202124"><div style="font-size:20px;margin-bottom:6px">${String(c.subject || "(no subject)").replace(/</g, "&lt;")}</div><div style="color:#5f6368">${name} <span style="color:#80868b">&lt;${String(brand || "hello").toLowerCase().replace(/[^a-z0-9]+/g, "") || "hello"}@mail.com&gt;</span></div></div>`;
  const inject = (h) => (x) => x.replace(/<body[^>]*>/i, (m) => m + h);
  if (mode === "gmail") {
    const big = Buffer.byteLength(html) > 102 * 1024;
    return inject(banner("#c5221f", "Gmail preview") + head(brand || "Sender") + (big ? '<div style="background:#fff8e1;padding:8px 14px;font:13px Arial">[Message clipped] — View entire message</div>' : ""))(html);
  }
  if (mode === "outlook") {
    const flat = html.replace(/border-radius:[^;"']+;?/gi, "").replace(/box-shadow:[^;"']+;?/gi, "").replace(/display:inline-block;?/gi, "").replace(/background-image:[^;"']+;?/gi, "");
    return inject(banner("#0f6cbd", "Outlook (desktop) preview — rounded corners, shadows and some effects are not supported there") + head(brand || "Sender"))(flat);
  }
  if (mode === "dark") {
    return html.replace("</head>", '<style>html{background:#fff;filter:invert(1) hue-rotate(180deg)}img,video,[style*="background-image"]{filter:invert(1) hue-rotate(180deg)}</style></head>');
  }
  return html;
}

/* ── opt-out tokens ── */
let warnedSecret = false, ephemeral = null;
const SECRET = () => {
  const e = process.env.CMS_UNSUB_SECRET || process.env.JWT_SECRET || process.env.SESSION_SECRET;
  if (e) return e;
  if (!warnedSecret) { warnedSecret = true; console.warn("[cms] CMS_UNSUB_SECRET / JWT_SECRET is not set - using a derived key. Set CMS_UNSUB_SECRET so email links survive restarts."); }
  const seed = process.env.MONGODB_URI || process.env.MONGO_URI || process.env.DATABASE_URL || "";
  if (seed) return crypto.createHash("sha256").update(`dishky-cms|${seed}`).digest("hex");
  return ephemeral || (ephemeral = crypto.randomBytes(32).toString("hex"));
};
const safeEq = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const sign = (s) => crypto.createHmac("sha256", SECRET()).update(s).digest("base64url").slice(0, 22);
const unsubToken = (restaurantId, email) => `${Buffer.from(`${restaurantId}|${email}`).toString("base64url")}.${sign(`${restaurantId}|${email}`)}`;
function readUnsub(tok) {
  try { const [b, sig] = String(tok).split("."); const raw = Buffer.from(b, "base64url").toString(); if (!safeEq(sign(raw), sig)) return null; const [r, e] = raw.split("|"); return r && e ? { restaurantId: r, email: e } : null; } catch { return null; }
}

/* ─────────────────────────────────────────────────────────────
   domain cache (custom domains → site name)
───────────────────────────────────────────────────────────── */
const domains = new Map();
async function refreshDomains(Site) {
  try { const rows = await Site.find({ customDomain: { $ne: "" }, domainVerified: true }).select("name customDomain").lean(); domains.clear(); for (const r of rows) domains.set(r.customDomain, r.name); } catch { /* keep the old map */ }
}
const HOST_RE = /^(?=.{4,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/;

/* ═════════════════════════ admin routes ═════════════════════════ */
function mountAdmin(router, ctx) {
  const { Site, SiteCopy, Asset, site, email, guard, need, fail, siteRoot, designMeta, baseOf } = ctx;
  const checklist = makeChecklist(site);
  ctx.checklist = checklist;
  const mySite = async (req, res) => {
    const id = need(res); if (!id) return null;
    if (req.params && req.params.cid) { const c = await SiteCopy.findOne({ restaurantId: id, id: String(req.params.cid) }); if (!c) { res.status(404).json({ error: "That design was not found" }); return null; } return c; } // /site-copies/:cid/… shares the draft + version routes
    const doc = await Site.findOne({ restaurantId: id }); if (!doc) { res.status(404).json({ error: "Create your website first" }); return null; } return doc; };

  router.get("/templates/:id/defaults", ...guard, (req, res) => { const t = site.byId[req.params.id]; if (!t) return res.status(404).json({ error: "Template not found" }); res.json(site.cleanContent(t.content)); });

  /* ── real content from the account ── */
  router.get("/site/account", ...guard, async (req, res) => {
    try {
      const r = (req.tenant && req.tenant.restaurant) || {};
      let venues = []; try { venues = await mongoose.models.Venue.find({ status: "active" }).sort({ isMainBranch: -1, createdAt: 1 }).lean(); } catch { /* optional */ }
      const main = venues[0] || null;
      const fmt = (t) => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(t || "")); if (!m) return ""; let h = +m[1]; const ap = h >= 12 ? "PM" : "AM"; h = h % 12 || 12; return `${h}:${m[2]} ${ap}`; };
      const hours = venues.filter((v) => v.openTime && v.closeTime).slice(0, 1).map((v) => ({ day: "Every day", time: `${fmt(v.openTime)} – ${fmt(v.closeTime)}` }));
      const logo = r.branding && /^(https?:\/\/|\/)/.test(r.branding.logo || "") ? r.branding.logo : "";
      res.json({ name: r.name || "", tagline: (r.branding && r.branding.tagline) || "", logo, phone: (r.contact && r.contact.phone) || "", email: (req.admin && req.admin.email) || "", address: main ? [main.address, main.area].filter(Boolean).join(", ") : (r.contact && r.contact.city) || "", hours,
        found: { name: !!r.name, phone: !!(r.contact && r.contact.phone), address: !!main, hours: hours.length > 0 } });
    } catch (e) { fail(res, e); }
  });

  /* ── dishes from the Dishes page ── */
  router.get("/site/menu-import", ...guard, async (req, res) => {
    try {
      const cats = await getModel("categories").find({}).lean();
      const img = (u) => { const s = String(u || ""); return /^https?:\/\//.test(s) && s.length <= 300 ? s : /^\/[^/]/.test(s) && s.length <= 300 ? `${siteRoot(req)}${s}` : ""; };
      const price = (d) => { const n = Number(d.basePrice != null ? d.basePrice : d.price); return Number.isFinite(n) && n > 0 ? `₹${Number.isInteger(n) ? n : n.toFixed(2)}` : ""; };
      const item = (d) => ({ name: clip(d.name, 80), description: clip(d.description, 200), price: price(d), image: img(d.image), icon: d.isVeg === false ? "" : "", tag: d.isVeg === true ? "Veg" : d.isVeg === false ? "Non-veg" : "" });
      const out = [];
      for (const c of cats) {
        const own = (c.dishes || []).filter((d) => d && d.name);
        if (own.length) out.push({ name: clip(c.name, 60), items: own.map(item) });
        for (const s of c.subCategories || []) { const ds = (s.dishes || []).filter((d) => d && d.name); if (ds.length) out.push({ name: clip(s.name || c.name, 60), items: ds.map(item) }); }
      }
      const categories = out.slice(0, 10).map((k) => ({ ...k, items: k.items.slice(0, 40) }));
      res.json({ categories, dishCount: categories.reduce((n, k) => n + k.items.length, 0), truncated: out.length > 10 || out.some((k) => k.items.length > 40) });
    } catch (e) { fail(res, e); }
  });

  /* ── autosaved draft (does not touch the live site) ── */
  router.put(["/site/draft", "/site-copies/:cid/draft"], ...guard, async (req, res) => {
    try {
      const doc = await mySite(req, res); if (!doc) return;
      const b = req.body || {}; if (!b.content) return res.status(400).json({ error: "Nothing to save" });
      const tid = site.byId[b.templateId] ? b.templateId : doc.templateId;
      doc.draft = { templateId: tid, content: site.cleanContent(b.content), at: new Date() }; doc.markModified("draft"); await doc.save();
      res.json({ ok: true, at: doc.draft.at });
    } catch (e) { fail(res, e); }
  });
  router.delete(["/site/draft", "/site-copies/:cid/draft"], ...guard, async (req, res) => { try { const doc = await mySite(req, res); if (!doc) return; doc.draft = null; doc.markModified("draft"); await doc.save(); res.json({ ok: true }); } catch (e) { fail(res, e); } });

  /* ── versions ── */
  router.get(["/site/versions", "/site-copies/:cid/versions"], ...guard, async (req, res) => {
    try { const doc = await mySite(req, res); if (!doc) return; const rows = await Version.find({ siteId: doc.id }).sort({ createdAt: -1 }).limit(40).select("id createdAt by label templateId").lean(); res.json(rows); } catch (e) { fail(res, e); }
  });
  router.get(["/site/versions/:vid", "/site-copies/:cid/versions/:vid"], ...guard, async (req, res) => {
    try { const doc = await mySite(req, res); if (!doc) return; const v = await Version.findOne({ siteId: doc.id, id: String(req.params.vid) }).lean(); if (!v) return res.status(404).json({ error: "Version not found" }); res.json({ id: v.id, createdAt: v.createdAt, templateId: v.templateId, content: v.content }); } catch (e) { fail(res, e); }
  });

  /* everything that may reference an image: website, drafts, versions, e-mail templates, designs, versions, queued campaigns */
  const usageBlob = async (id) => {
    const M = mongoose.models, parts = [];
    const grab = async (m, q) => { try { if (m) parts.push(JSON.stringify(await m.find(q).select("content payload draft").lean())); } catch { /* optional */ } };
    const doc = await Site.findOne({ restaurantId: id }).lean(); parts.push(doc ? JSON.stringify([doc.content, doc.draft]) : "");
    await grab(M.CmsVersion, { restaurantId: id }); await grab(M.CmsSiteCopy, { restaurantId: id }); await grab(M.CmsEmail, { restaurantId: id }); await grab(M.CmsEmailDesign, { restaurantId: id });
    await grab(M.CmsEmailVersion, { restaurantId: id }); await grab(M.CmsEmailSend, { restaurantId: id, status: { $in: ["scheduled", "sending"] } });
    return parts.join("\n");
  };

  /* ── image library ── */
  router.get("/assets", ...guard, async (req, res) => {
    try {
      const id = need(res); if (!id) return;
      const blob = await usageBlob(id);
      const rows = await Asset.find({ restaurantId: id }).sort({ createdAt: -1 }).select("id mime size name createdAt").lean();
      res.json(rows.map((a) => ({ id: a.id, url: `${siteRoot(req)}/CMS/assets/${a.id}`, size: a.size, name: a.name || "", createdAt: a.createdAt, inUse: blob.includes(a.id) })));
    } catch (e) { fail(res, e); }
  });
  router.delete("/assets/:aid", ...guard, async (req, res) => {
    try {
      const id = need(res); if (!id) return;
      const aid = String(req.params.aid);
      if ((await usageBlob(id)).includes(aid)) return res.status(409).json({ error: "This image is used on your website or in an email. Replace it there first." });
      await Asset.deleteOne({ restaurantId: id, id: aid }); res.json({ ok: true });
    } catch (e) { fail(res, e); }
  });

  /* ── enquiries inbox ── */
  router.get("/enquiries", ...guard, async (req, res) => {
    try { const doc = await mySite(req, res); if (!doc) return; res.json(await Enquiry.find({ siteId: doc.id }).sort({ createdAt: -1 }).limit(200).select("-ip -_id").lean()); } catch (e) { fail(res, e); }
  });
  router.patch("/enquiries/:eid", ...guard, async (req, res) => {
    try { const doc = await mySite(req, res); if (!doc) return; await Enquiry.updateOne({ siteId: doc.id, id: req.params.eid }, { status: req.body && req.body.status === "new" ? "new" : "read" }); res.json({ ok: true }); } catch (e) { fail(res, e); }
  });
  router.post("/enquiries/read-all", ...guard, async (req, res) => { try { const doc = await mySite(req, res); if (!doc) return; await Enquiry.updateMany({ siteId: doc.id, status: "new" }, { status: "read" }); res.json({ ok: true }); } catch (e) { fail(res, e); } });
  router.delete("/enquiries/:eid", ...guard, async (req, res) => { try { const doc = await mySite(req, res); if (!doc) return; await Enquiry.deleteOne({ siteId: doc.id, id: req.params.eid }); res.json({ ok: true }); } catch (e) { fail(res, e); } });

  /* ── insights ── */
  router.get("/site/insights", ...guard, async (req, res) => {
    try {
      const doc = await mySite(req, res); if (!doc) return;
      const days = []; for (let i = 29; i >= 0; i--) days.push(dayOf(new Date(Date.now() - i * 864e5)));
      const rows = await Hit.find({ siteId: doc.id, day: { $gte: days[0] } }).lean();
      const byDay = Object.fromEntries(rows.map((r) => [r.day, r]));
      const kinds = {}, labels = {};
      for (const r of rows) { for (const [k, v] of Object.entries(r.clicks || {})) kinds[k] = (kinds[k] || 0) + v; for (const [k, v] of Object.entries(r.labels || {})) labels[k] = (labels[k] || 0) + v; }
      const enquiries = await Enquiry.countDocuments({ siteId: doc.id, createdAt: { $gte: new Date(Date.now() - 30 * 864e5) } });
      res.json({ totalViews: doc.views || 0, last30Views: rows.reduce((n, r) => n + (r.views || 0), 0), enquiries30: enquiries,
        daily: days.map((d) => ({ day: d, views: (byDay[d] && byDay[d].views) || 0 })),
        clicks: Object.entries(kinds).map(([kind, count]) => ({ kind, count })).sort((a, b) => b.count - a.count),
        topLinks: Object.entries(labels).map(([label, count]) => ({ label: label.replace(/_/g, " "), count })).sort((a, b) => b.count - a.count).slice(0, 8) });
    } catch (e) { fail(res, e); }
  });

  /* ── custom domain ── */
  const domainView = (doc, req) => ({ domain: doc.customDomain || "", verified: !!doc.domainVerified, token: doc.domainToken || "", txtHost: doc.customDomain ? `_dishky-verify.${doc.customDomain}` : "", txtValue: doc.domainToken ? `dishky-verify=${doc.domainToken}` : "", target: process.env.CMS_CNAME_TARGET || new URL(siteRoot(req)).hostname });
  router.get("/site/domain", ...guard, async (req, res) => { try { const doc = await mySite(req, res); if (!doc) return; res.json(domainView(doc, req)); } catch (e) { fail(res, e); } });
  router.put("/site/domain", ...guard, async (req, res) => {
    try {
      const doc = await mySite(req, res); if (!doc) return;
      const d = String((req.body && req.body.domain) || "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
      if (!HOST_RE.test(d)) return res.status(400).json({ error: "Enter a domain like www.myrestaurant.com" });
      const own = new URL(siteRoot(req)).hostname; if (d === own || d.endsWith(`.${own}`)) return res.status(400).json({ error: "Use your own domain, not this platform's address." });
      if (await Site.exists({ customDomain: d, domainVerified: true, restaurantId: { $ne: doc.restaurantId } })) return res.status(409).json({ error: "This domain is already connected to another website." });
      doc.customDomain = d; doc.domainVerified = false; doc.domainToken = crypto.randomBytes(12).toString("hex"); await doc.save(); await refreshDomains(Site);
      res.json(domainView(doc, req));
    } catch (e) { fail(res, e); }
  });
  router.post("/site/domain/verify", ...guard, async (req, res) => {
    try {
      const doc = await mySite(req, res); if (!doc) return; if (!doc.customDomain) return res.status(400).json({ error: "Add a domain first" });
      let ok = false;
      try { const recs = (await dns.resolveTxt(`_dishky-verify.${doc.customDomain}`)).map((r) => r.join("")); ok = recs.includes(`dishky-verify=${doc.domainToken}`); } catch { ok = false; }
      if (!ok) return res.status(422).json({ error: "We couldn't find the TXT record yet. DNS changes can take up to a few hours — check the record and try again.", ...domainView(doc, req) });
      if (await Site.exists({ customDomain: doc.customDomain, domainVerified: true, restaurantId: { $ne: doc.restaurantId } })) return res.status(409).json({ error: "This domain is already verified by another website." });
      doc.domainVerified = true; await doc.save(); await refreshDomains(Site);
      res.json(domainView(doc, req));
    } catch (e) { fail(res, e); }
  });
  router.delete("/site/domain", ...guard, async (req, res) => { try { const doc = await mySite(req, res); if (!doc) return; doc.customDomain = ""; doc.domainVerified = false; doc.domainToken = ""; await doc.save(); await refreshDomains(Site); res.json(domainView(doc, req)); } catch (e) { fail(res, e); } });

  /* ═════════ e-mail extras ═════════ */
  router.post("/emails/designs", ...guard, async (req, res) => {
    try {
      const id = need(res); if (!id) return; const b = req.body || {};
      const base = email.byId[b.baseId]; if (!base) return res.status(400).json({ error: "Unknown template" });
      const name = clip(b.name, 60); if (!name) return res.status(400).json({ error: "Give your template a name" });
      if ((await Design.countDocuments({ restaurantId: id })) >= 30) return res.status(400).json({ error: "You can keep up to 30 of your own templates." });
      const doc = await Design.create({ restaurantId: id, baseId: base.id, name, content: email.clean(base, b.content) });
      res.status(201).json(designMeta(base, doc.toObject()));
    } catch (e) { fail(res, e); }
  });

  router.post("/emails/:id/check", ...guard, async (req, res) => {
    try {
      const rid_ = need(res); if (!rid_) return;
      const found = await baseOf(rid_, req.params.id); if (!found) return res.status(404).json({ error: "Template not found" });
      const c = email.clean(found.base, (req.body && req.body.content) || found.base.defaults);
      const html = email.renderEmail(found.base, c);
      const spam = spamCheck(c, html);
      const urls = [...new Set([...html.matchAll(/href="([^"#][^"]*)"/g)].map((m) => m[1].replace(/&amp;/g, "&")))].filter((u) => !/^(mailto:|tel:)/i.test(u)).slice(0, 20);
      const links = await Promise.all(urls.map(checkLink));
      const bad = links.filter((l) => !l.ok).length;
      if (bad) { spam.items.unshift({ level: "bad", msg: `${bad} link${bad > 1 ? "s" : ""} could not be opened.` }); spam.score = Math.min(10, spam.score + Math.min(2, bad * 0.5)); }
      if (spam.items.length > 1) spam.items = spam.items.filter((i) => i.level !== "ok");
      res.json({ ...spam, links });
    } catch (e) { fail(res, e); }
  });
}

/* ═════════════════════════ public routes ═════════════════════════ */
function mountPublic(router, ctx) {
  const { Site } = ctx;
  const live = (name) => Site.findOne({ name, status: "published" }).select("id restaurantId name content").lean();

  const enquiry = async (req, res, name) => {
    try {
      if (limited(`enq:${ipOf(req)}`, 5, 10 * 60 * 1000)) return res.status(429).json({ error: "Too many messages. Please try again in a few minutes." });
      const s = await live(name); if (!s) return res.status(404).json({ error: "Site not found" });
      const b = req.body || {};
      if (clip(b.hp_extra, 50)) return res.json({ ok: true }); // honeypot
      const e = { name: oneLine(b.name, 80), phone: oneLine(b.phone, 30), email: oneLine(b.email, 100).toLowerCase(), message: clip(b.message, 800) };
      if (!e.name) return res.status(400).json({ error: "Please enter your name." });
      if (!e.phone && !e.email) return res.status(400).json({ error: "Please add a phone number or an email so we can reply." });
      if (e.email && !EMAIL_RE.test(e.email)) return res.status(400).json({ error: "That email address doesn't look right." });
      if (!e.message) return res.status(400).json({ error: "Please write a message." });
      await Enquiry.create({ ...e, restaurantId: s.restaurantId, siteId: s.id, ip: ipOf(req) });
      const to = s.content && s.content.brand && s.content.brand.email;
      if (to && EMAIL_RE.test(to)) require("../../services/Mailer").sendMail({ to, subject: `New website enquiry from ${e.name}`, text: `${e.message}\n\n${e.name}\n${e.phone}\n${e.email}`, html: `<p>${escH(e.message).replace(/\n/g, "<br>")}</p><p><b>${escH(e.name)}</b><br>${escH(e.phone)}<br>${escH(e.email)}</p>` }).catch(() => {});
      res.json({ ok: true });
    } catch (err) { res.status(500).json({ error: "Could not send your message. Please try again." }); }
  };
  const track = async (req, res, name) => {
    res.status(204).end();
    try {
      if (limited(`trk:${ipOf(req)}`, 120, 60 * 1000)) return;
      const b = req.body || {}; const kind = ["call", "email", "whatsapp", "directions", "social", "button"].includes(b.k) ? b.k : ""; if (!kind) return;
      const s = await live(name); if (!s) return;
      const label = clip(b.l, 30).toLowerCase().replace(/[^a-z0-9 ]+/g, "").trim().replace(/\s+/g, "_");
      const inc = { [`clicks.${kind}`]: 1 }; if (label) inc[`labels.${label}`] = 1;
      await Hit.updateOne({ siteId: s.id, day: today() }, { $setOnInsert: { restaurantId: s.restaurantId }, $inc: inc }, { upsert: true });
    } catch { /* analytics must never break the site */ }
  };
  const optOut = async (r) => { if (!r) return; await OptOut.updateOne({ restaurantId: r.restaurantId, email: r.email }, { $set: { restaurantId: r.restaurantId, email: r.email } }, { upsert: true }).catch((err) => console.warn("[cms] opt-out not saved:", err && err.message)); };
  const page = (title, body) => `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><body style="font-family:Arial,sans-serif;display:grid;place-items:center;min-height:100vh;margin:0;background:#faf7f2;color:#333;text-align:center"><div style="max-width:420px;padding:24px">${body}</div></body>`;
  // a GET never opts anyone out (mail scanners open every link) - it only shows a confirm button; the POST does the work
  router.post("/unsubscribe/:token", async (req, res) => {
    const r = readUnsub(req.params.token); await optOut(r);
    if (/form/i.test(req.get("content-type") || "")) return res.type("html").send(page("Unsubscribed", r ? "<h2>You're unsubscribed</h2><p>You won't receive these emails any more.</p>" : "<h2>This link is no longer valid</h2>"));
    res.json({ ok: true });
  });
  router.get("/unsubscribe/:token", (req, res) => {
    const r = readUnsub(req.params.token);
    res.set("Cache-Control", "no-store").type("html").send(r ? page("Unsubscribe", `<h2>Unsubscribe?</h2><p>Stop receiving emails at <b>${escH(r.email)}</b>.</p><form method="POST" action=""><button style="padding:12px 26px;border:0;border-radius:10px;background:#111;color:#fff;font:600 15px Arial;cursor:pointer">Yes, unsubscribe me</button></form>`) : page("Invalid link", "<h2>This link is no longer valid</h2>"));
  });
  router.post("/:name/enquiry", (req, res) => enquiry(req, res, String(req.params.name).toLowerCase()));
  router.post("/:name/track", (req, res) => track(req, res, String(req.params.name).toLowerCase()));
  ctx.enquiry = enquiry; ctx.track = track;
}

async function recordView(s) {
  try { await Hit.updateOne({ siteId: s.id, day: today() }, { $setOnInsert: { restaurantId: s.restaurantId }, $inc: { views: 1 } }, { upsert: true }); } catch { /* ignore */ }
}
async function snapshot(doc, by, label = "") {
  try {
    const last = await Version.findOne({ siteId: doc.id }).sort({ createdAt: -1 }).select("content templateId").lean();
    if (last && last.templateId === doc.templateId && JSON.stringify(last.content) === JSON.stringify(doc.content)) return;
    await Version.create({ restaurantId: doc.restaurantId, siteId: doc.id, templateId: doc.templateId, content: doc.content, by, label });
    const old = await Version.find({ siteId: doc.id }).sort({ createdAt: -1 }).skip(40).select("_id").lean();
    if (old.length) await Version.deleteMany({ _id: { $in: old.map((o) => o._id) } });
  } catch { /* history is best-effort */ }
}

module.exports = { safeEq, Auto, AutoLog, EmailVersion, OptOut, EMAIL_RE, sign, unsubToken, mountAdmin, mountPublic, makeChecklist, recordView, snapshot, refreshDomains, domains, inboxView, Enquiry, Design, Send, limited, ipOf };
