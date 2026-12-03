/**
 * cms.js — Website & e-mail CMS.
 *
 *   Admin API  (mounted at /cms-admin, Super Admin of the restaurant):
 *     GET    /templates                 website + e-mail template catalogue and the editor field schema
 *     GET    /templates/:id/preview     rendered HTML of a website template with its sample content
 *     GET    /site-name/check?name=     is <name> free?  → { available, name, reason?, suggestions[] }
 *     GET    /site                      this restaurant's site (or null)
 *     POST   /site                      create from a template  { templateId, name }
 *     PUT    /site                      save content / switch template / rename  { content, templateId, name }
 *     POST   /site/preview              render unsaved content for the live preview  { templateId, content, page }
 *     POST   /site/publish | /unpublish
 *     DELETE /site                      delete the site (the name becomes free again)
 *     POST   /assets                    upload an image (base64) → { url }
 *     GET    /emails, GET/PUT /emails/:id, POST /emails/:id/preview, POST /emails/:id/test
 *
 *   Public (mounted at /CMS, no login, before tenant resolution):
 *     GET /CMS/assets/:id               an uploaded image
 *     GET /CMS/:name[/:page]            the published website  →  <your-domain>/CMS/<their-website-name>
 *
 * Website names are globally unique (unique index + case-insensitive, validated, reserved words refused), so two
 * restaurants can never own the same address.
 */
const express = require("express");
const crypto = require("crypto");
const mongoose = require("mongoose");
const { currentTenantId, runAsPlatform } = require("../../core/tenancy");
const { safeErrorMessage } = require("../../core/validation");
const site = require("./siteTemplates");
const email = require("./emailTemplates");
const features = require("./cmsFeatures");
const campaigns = require("./emailCampaigns");

const opts = { versionKey: false, tenantScoped: false, timestamps: true };
const rid = (p) => `${p}_${crypto.randomBytes(8).toString("hex")}`;

const siteSchema = new mongoose.Schema({
  id: { type: String, unique: true, default: () => rid("site") },
  restaurantId: { type: String, required: true, unique: true, index: true }, // one website per restaurant
  name: { type: String, required: true, unique: true, lowercase: true, trim: true }, // the public address — globally unique
  templateId: { type: String, required: true },
  title: { type: String, default: "" },
  content: { type: mongoose.Schema.Types.Mixed, default: {} },
  status: { type: String, enum: ["draft", "published"], default: "draft" },
  publishedAt: { type: Date, default: null },
  views: { type: Number, default: 0 },
  updatedBy: { type: String, default: null },
  draft: { type: mongoose.Schema.Types.Mixed, default: null }, // autosaved working copy — never shown on the live site
  customDomain: { type: String, default: "", index: true },
  domainToken: { type: String, default: "" },
  domainVerified: { type: Boolean, default: false },
}, opts);
const Site = mongoose.models.CmsSite || mongoose.model("CmsSite", siteSchema, "cmsSites");

/* A website design the owner is working on. The gallery templates are never edited: choosing one makes a copy here ("Recent");
   putting a copy live copies its content onto the one public Site and marks the copy "live". */
const copySchema = new mongoose.Schema({
  id: { type: String, unique: true, default: () => rid("wd") },
  restaurantId: { type: String, required: true, index: true },
  templateId: { type: String, required: true },
  name: { type: String, default: "" },
  content: { type: mongoose.Schema.Types.Mixed, default: {} },
  draft: { type: mongoose.Schema.Types.Mixed, default: null },
  live: { type: Boolean, default: false },
  liveAt: { type: Date, default: null },
}, opts);
const SiteCopy = mongoose.models.CmsSiteCopy || mongoose.model("CmsSiteCopy", copySchema, "cmsSiteCopies");

const assetSchema = new mongoose.Schema({
  id: { type: String, unique: true, default: () => rid("img") },
  restaurantId: { type: String, required: true, index: true },
  mime: { type: String, required: true },
  size: { type: Number, default: 0 },
  name: { type: String, default: "" },
  data: { type: Buffer, required: true },
}, opts);
const Asset = mongoose.models.CmsAsset || mongoose.model("CmsAsset", assetSchema, "cmsAssets");

const emailSchema = new mongoose.Schema({
  restaurantId: { type: String, required: true, index: true },
  templateId: { type: String, required: true },
  content: { type: mongoose.Schema.Types.Mixed, default: {} },
}, opts);
emailSchema.index({ restaurantId: 1, templateId: 1 }, { unique: true });
const EmailDoc = mongoose.models.CmsEmail || mongoose.model("CmsEmail", emailSchema, "cmsEmails");

/* ── site-name rules ─────────────────────────────────────── */
const NAME_RE = /^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/;
const RESERVED = ["assets", "admin", "api", "www", "cms", "login", "app", "platform", "superadmin", "dev", "static", "public", "health", "dishky", "sitemap", "robots", "favicon", "new", "null", "undefined", "preview", "templates", "www"];
const slugify = (s) => String(s || "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40).replace(/-+$/g, "");

async function checkName(raw, ownRestaurantId) {
  const name = String(raw || "").trim().toLowerCase();
  if (!name) return { available: false, name, reason: "Enter a website name" };
  if (name.length < 3) return { available: false, name, reason: "At least 3 characters" };
  if (!NAME_RE.test(name)) return { available: false, name, reason: "Use only lowercase letters, numbers and hyphens (3–40 characters, not starting or ending with a hyphen)" };
  if (/--/.test(name)) return { available: false, name, reason: "Avoid double hyphens" };
  if (RESERVED.includes(name)) return { available: false, name, reason: "That name is reserved — please choose another" };
  const taken = await Site.findOne({ name }).select("restaurantId").lean();
  if (taken && taken.restaurantId !== ownRestaurantId) {
    const suggestions = [];
    for (const s of [`${name}-cafe`, `${name}-restaurant`, `${name}-eats`, `${name}-${new Date().getFullYear()}`, `${name}-${Math.floor(10 + Math.random() * 89)}`]) {
      if (NAME_RE.test(s) && !RESERVED.includes(s) && !(await Site.exists({ name: s }))) suggestions.push(s);
      if (suggestions.length >= 3) break;
    }
    return { available: false, name, reason: "This name is already taken", suggestions };
  }
  return { available: true, name };
}

/** Where /CMS/<name> is actually served. CMS_PUBLIC_URL wins; in production the public site URL; locally the address this request came in on (PUBLIC_SITE_URL is often the marketing site, which has no /CMS route). */
const siteRoot = (req) => (process.env.CMS_PUBLIC_URL || (process.env.NODE_ENV === "production" ? (process.env.PUBLIC_SITE_URL || process.env.API_PUBLIC_URL) : "") || `${req.protocol}://${req.get("host")}`).replace(/\/$/, "");
/** where "See more" on a website leads: the restaurant's customer app in browse-only mode (menu pages, nothing can be ordered) */
async function menuUrlFor(restaurantId) {
  try {
    const r = await runAsPlatform(() => require("../platform/models").Restaurant.findOne({ id: restaurantId }).lean());
    const root = (process.env.USER_APP_URL || process.env.FRONTEND_URL || process.env.PUBLIC_SITE_URL || (process.env.NODE_ENV === "production" ? "https://www.dishky.com" : "http://localhost:3000")).replace(/\/$/, "");
    return r && r.slug ? `${root}/${encodeURIComponent(r.slug)}?browse=1` : "";
  } catch { return ""; }
}
/** preview only: uploaded pictures are inlined, so they show even when the public site address (PUBLIC_SITE_URL) is not reachable from this machine */
const ASSET_URL = /https?:\/\/[^\s"'()<>]*\/CMS\/assets\/(img_[a-f0-9]+)/g;
async function inlineAssets(html, restaurantId) {
  const ids = [...new Set([...String(html).matchAll(ASSET_URL)].map((m) => m[1]))].slice(0, 40);
  if (!ids.length) return html;
  const docs = await Asset.find({ restaurantId, id: { $in: ids } }).lean();
  const by = Object.fromEntries(docs.map((a) => [a.id, `data:${a.mime};base64,${(a.data.buffer ? Buffer.from(a.data.buffer) : a.data).toString("base64")}`]));
  return String(html).replace(ASSET_URL, (m, id) => by[id] || m);
}
const publicBase = (req, name) => `${siteRoot(req)}/CMS/${name}`;
const checklistOf = features.makeChecklist(site);
const shape = (req, s, extra = {}) => s && ({ id: s.id, name: s.name, templateId: s.templateId, title: s.title, content: s.content, edited: !isSample(s.content), checklist: checklistOf(s.content), status: s.status, publishedAt: s.publishedAt, views: s.views, updatedAt: s.updatedAt, createdAt: s.createdAt, url: publicBase(req, s.name),
  draft: s.draft && s.draft.content ? { templateId: s.draft.templateId, content: s.draft.content, at: s.draft.at } : null, customDomain: s.domainVerified ? s.customDomain : "", unread: extra.unread || 0 });

/* A site that still holds a template's untouched sample content may not be published: the owner has to make it theirs first. */
const sampleSigs = new Set(site.TEMPLATES.map((t) => { const c = site.cleanContent(t.content); c.layers = []; return JSON.stringify(c); }));
const isSample = (content) => { const c = site.cleanContent(content); c.layers = []; return sampleSigs.has(JSON.stringify(c)) };

const ASSET_MIMES = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif" };
const MAX_ASSET = 1.5 * 1024 * 1024;

/* ── admin router ────────────────────────────────────────── */
function buildRouter({ requireAuth, requireRole, logAudit }) {
  const router = express.Router();
  const guard = [requireAuth, requireRole("Super Admin")];
  const rid_ = () => currentTenantId();
  const need = (res) => { const id = rid_(); if (!id) { res.status(400).json({ error: "No restaurant in context" }); return null; } return id; };
  const fail = (res, err) => res.status(500).json({ error: safeErrorMessage(err) });

  router.get("/templates", ...guard, (_req, res) => res.json({ websites: site.TEMPLATES.map(site.meta), emails: email.templates.map(email.meta), layerFields: site.SITE_LAYER_FIELDS, layerDefaults: site.SITE_LAYER_DEFAULTS, layerMax: site.SITE_LAYER_MAX, emailThemes: email.THEMES, emailTags: email.TAGS, emailSocials: Object.entries(email.SOCIALS).map(([id, v]) => ({ id, label: v[0] })), siteSchema: site.SITE_SCHEMA, siteFonts: site.FONTS.map(({ id, label, stack }) => ({ id, label, stack })), layoutOptions: site.LAYOUT_OPTIONS, sectionLabels: site.SECTION_LABELS, emailFonts: email.FONTS }));

  router.get("/templates/:id/preview", ...guard, (req, res) => {
    const t = site.byId[req.params.id];
    if (!t) return res.status(404).json({ error: "Template not found" });
    res.type("html").send(site.renderSite(t, { content: t.content }, { preview: true, edit: false, page: req.query.page }));
  });

  router.get("/site-name/check", ...guard, async (req, res) => {
    try { const id = need(res); if (!id) return; res.json(await checkName(req.query.name, id)); } catch (e) { fail(res, e); }
  });

  router.get("/site", ...guard, async (req, res) => {
    try { const id = need(res); if (!id) return; const s = await Site.findOne({ restaurantId: id }).lean(); res.json(s ? shape(req, s, { unread: await features.Enquiry.countDocuments({ siteId: s.id, status: "new" }) }) : null); } catch (e) { fail(res, e); }
  });

  router.post("/site", ...guard, async (req, res) => {
    try {
      const id = need(res); if (!id) return;
      const t = site.byId[req.body && req.body.templateId];
      if (!t) return res.status(400).json({ error: "Choose a template" });
      if (await Site.exists({ restaurantId: id })) return res.status(409).json({ error: "Your restaurant already has a website. Edit it or delete it first." });
      const chk = await checkName(req.body.name || slugify(t.content.brand.name), id);
      if (!chk.available) return res.status(409).json({ error: chk.reason, suggestions: chk.suggestions || [] });
      let doc;
      try { doc = await Site.create({ restaurantId: id, name: chk.name, templateId: t.id, title: t.content.brand.name, content: t.content, updatedBy: req.admin && req.admin.id }); }
      catch (e) { if (e && e.code === 11000) return res.status(409).json({ error: "This name is already taken", suggestions: [] }); throw e; }
      logAudit && logAudit(req, { action: "create", resource: "cmsSite", targetId: doc.id, after: { name: doc.name, templateId: doc.templateId } });
      res.status(201).json(shape(req, doc.toObject()));
    } catch (e) { fail(res, e); }
  });

  router.put("/site", ...guard, async (req, res) => {
    try {
      const id = need(res); if (!id) return;
      const doc = await Site.findOne({ restaurantId: id });
      if (!doc) return res.status(404).json({ error: "Create your website first" });
      const b = req.body || {};
      if (b.templateId) { if (!site.byId[b.templateId]) return res.status(400).json({ error: "Unknown template" }); if (!b.content && doc.templateId !== b.templateId && isSample(doc.content)) { doc.content = site.cleanContent(site.byId[b.templateId].content); doc.title = (doc.content.brand && doc.content.brand.name) || doc.title; doc.markModified("content"); } /* untouched sample text belongs to the old template: bring the new template's own */
      doc.templateId = b.templateId; }
      if (b.content) { doc.content = site.cleanContent(b.content); doc.title = (doc.content.brand && doc.content.brand.name) || doc.title; doc.markModified("content"); }
      if (b.name && String(b.name).toLowerCase() !== doc.name) {
        const chk = await checkName(b.name, id);
        if (!chk.available) return res.status(409).json({ error: chk.reason, suggestions: chk.suggestions || [] });
        doc.name = chk.name;
      }
      doc.updatedBy = req.admin && req.admin.id;
      if (b.content || b.templateId) { doc.draft = null; doc.markModified("draft"); }
      try { await doc.save(); } catch (e) { if (e && e.code === 11000) return res.status(409).json({ error: "This name is already taken" }); throw e; }
      if (b.content) await features.snapshot(doc, req.admin && req.admin.id);
      logAudit && logAudit(req, { action: "update", resource: "cmsSite", targetId: doc.id, after: { name: doc.name, templateId: doc.templateId } });
      res.json(shape(req, doc.toObject()));
    } catch (e) { fail(res, e); }
  });


  /* ── website designs: Recents + Live (the gallery templates themselves are never changed) ── */
  const MAX_COPIES = 30;
  const brandOf = (c) => (c && c.brand && c.brand.name) || "";
  const copyItem = (c, s) => {
    const live = !!c.live && !!s && s.status === "published";
    return { id: c.id, name: c.name, templateId: c.templateId, brand: brandOf(c.content), live, liveAt: live ? c.liveAt : null, edited: !isSample(c.content), updatedAt: c.updatedAt, createdAt: c.createdAt };
  };
  const copyFull = (req, c, s) => ({
    ...copyItem(c, s), content: c.content, checklist: checklistOf(c.content),
    draft: c.draft && c.draft.content ? { templateId: c.draft.templateId, content: c.draft.content, at: c.draft.at } : null,
    liveDirty: !!(c.live && s && s.status === "published" && JSON.stringify(site.cleanContent(c.content)) !== JSON.stringify(site.cleanContent(s.content)) ),
    site: s ? shape(req, s.toObject ? s.toObject() : s) : null,
  });
  const loadCopy = (id, cid) => SiteCopy.findOne({ restaurantId: id, id: String(cid) });
  /** a site that existed before "recents" is kept as its first design */
  async function adoptSite(id, s) {
    if (!s || (await SiteCopy.exists({ restaurantId: id }))) return;
    const t = site.byId[s.templateId];
    await SiteCopy.create({ restaurantId: id, templateId: s.templateId, name: t ? t.name : "My website", content: s.content, live: s.status === "published", liveAt: s.publishedAt || null });
  }

  router.get("/site-copies", ...guard, async (req, res) => {
    try {
      const id = need(res); if (!id) return;
      const s = await Site.findOne({ restaurantId: id });
      await adoptSite(id, s);
      if (!s || s.status !== "published") await SiteCopy.updateMany({ restaurantId: id, live: true }, { live: false });
      const rows = await SiteCopy.find({ restaurantId: id }).sort({ updatedAt: -1 }).lean();
      res.json({ items: rows.map((c) => copyItem(c, s)), site: s ? shape(req, s.toObject(), { unread: await features.Enquiry.countDocuments({ siteId: s.id, status: "new" }) }) : null });
    } catch (e) { fail(res, e); }
  });

  router.post("/site-copies", ...guard, async (req, res) => {
    try {
      const id = need(res); if (!id) return;
      const t = site.byId[req.body && req.body.templateId];
      if (!t) return res.status(400).json({ error: "Choose a template" });
      await adoptSite(id, await Site.findOne({ restaurantId: id }));
      // untouched, not-live copies are clutter: drop them before adding a new one
      const all = await SiteCopy.find({ restaurantId: id }).select("id live content name").lean();
      const stale = all.filter((c) => !c.live && isSample(c.content)).map((c) => c.id);
      if (stale.length) await SiteCopy.deleteMany({ restaurantId: id, id: { $in: stale } });
      if (all.length - stale.length >= MAX_COPIES) return res.status(400).json({ error: `You can keep up to ${MAX_COPIES} designs. Delete some recents first.` });
      const names = new Set(all.filter((c) => !stale.includes(c.id)).map((c) => c.name));
      let name = t.name, k = 2; while (names.has(name)) name = `${t.name} ${k++}`;
      const doc = await SiteCopy.create({ restaurantId: id, templateId: t.id, name, content: site.cleanContent(t.content) });
      res.status(201).json(copyFull(req, doc.toObject(), await Site.findOne({ restaurantId: id })));
    } catch (e) { fail(res, e); }
  });

  router.get("/site-copies/:cid", ...guard, async (req, res) => {
    try {
      const id = need(res); if (!id) return;
      const c = await loadCopy(id, req.params.cid); if (!c) return res.status(404).json({ error: "That design was not found" });
      res.json(copyFull(req, c.toObject(), await Site.findOne({ restaurantId: id })));
    } catch (e) { fail(res, e); }
  });

  router.get("/site-copies/:cid/preview", ...guard, async (req, res) => {
    try {
      const id = need(res); if (!id) return;
      const c = await loadCopy(id, req.params.cid);
      if (!c) return res.status(404).end();
      const t = site.byId[c.templateId];
      if (!t) return res.status(404).end();
      res.set("Cache-Control", "no-store").type("html").send(await inlineAssets(site.renderSite(t, { content: c.content }, { preview: true, edit: false, page: "home", menuUrl: await menuUrlFor(id) }), id));
    } catch (e) { fail(res, e); }
  });

  router.put("/site-copies/:cid", ...guard, async (req, res) => {
    try {
      const id = need(res); if (!id) return;
      const doc = await loadCopy(id, req.params.cid); if (!doc) return res.status(404).json({ error: "That design was not found" });
      const b = req.body || {};
      if (b.templateId) {
        if (!site.byId[b.templateId]) return res.status(400).json({ error: "Unknown template" });
        if (!b.content && doc.templateId !== b.templateId && isSample(doc.content)) { doc.content = site.cleanContent(site.byId[b.templateId].content); doc.markModified("content"); }
        doc.templateId = b.templateId;
      }
      if (b.content) { doc.content = site.cleanContent(b.content); doc.markModified("content"); }
      const nm = String(b.name || "").replace(/[\u0000-\u001f]/g, "").trim().slice(0, 60); if (nm) doc.name = nm;
      if (b.content || b.templateId) { doc.draft = null; doc.markModified("draft"); }
      await doc.save();
      if (b.content) await features.snapshot(doc, req.admin && req.admin.id);
      res.json(copyFull(req, doc.toObject(), await Site.findOne({ restaurantId: id })));
    } catch (e) { fail(res, e); }
  });

  router.delete("/site-copies/:cid", ...guard, async (req, res) => {
    try {
      const id = need(res); if (!id) return;
      const c = await loadCopy(id, req.params.cid); if (!c) return res.status(404).json({ error: "That design was not found" });
      const s = await Site.findOne({ restaurantId: id });
      if (c.live && s && s.status === "published") return res.status(409).json({ error: "This design is live. Take your website off live first." });
      await c.deleteOne(); res.json({ ok: true });
    } catch (e) { fail(res, e); }
  });

  /* put a design live: its content becomes the public website (creates the website on first use — then an address is needed) */
  router.post("/site-copies/:cid/live", ...guard, async (req, res) => {
    try {
      const id = need(res); if (!id) return;
      const c = await loadCopy(id, req.params.cid); if (!c) return res.status(404).json({ error: "That design was not found" });
      const content = site.cleanContent(c.content);
      const missing = checklistOf(content).filter((x) => !x.done);
      if (missing.length) return res.status(400).json({ error: `Finish these before going live: ${missing.map((x) => x.label).join(", ")}.`, code: "CHECKLIST", checklist: checklistOf(content) });
      let s = await Site.findOne({ restaurantId: id });
      if (!s) {
        const chk = await checkName((req.body && req.body.name) || slugify(brandOf(content)), id);
        if (!chk.available) return res.status(409).json({ error: chk.reason, code: "NAME", suggestions: chk.suggestions || [], suggested: slugify(brandOf(content)) });
        try { s = await Site.create({ restaurantId: id, name: chk.name, templateId: c.templateId, title: brandOf(content), content, status: "published", publishedAt: new Date(), updatedBy: req.admin && req.admin.id }); }
        catch (e) { if (e && e.code === 11000) return res.status(409).json({ error: "This name is already taken", code: "NAME", suggestions: [] }); throw e; }
      } else {
        s.templateId = c.templateId; s.content = content; s.title = brandOf(content) || s.title; s.markModified("content");
        s.draft = null; s.markModified("draft"); s.status = "published"; s.publishedAt = new Date(); s.updatedBy = req.admin && req.admin.id;
        await s.save();
      }
      await features.snapshot(s, req.admin && req.admin.id, "Put live");
      await SiteCopy.updateMany({ restaurantId: id, live: true, id: { $ne: c.id } }, { live: false });
      c.live = true; c.liveAt = new Date(); await c.save();
      logAudit && logAudit(req, { action: "update", resource: "cmsSite", targetId: s.id, after: { status: "published", design: c.id } });
      res.json(copyFull(req, c.toObject(), s));
    } catch (e) { fail(res, e); }
  });

  router.post("/site/preview", ...guard, async (req, res) => {
    const b = req.body || {};
    const t = site.byId[b.templateId];
    if (!t) return res.status(400).json({ error: "Unknown template" });
    const rid = need(res); if (!rid) return;
    res.type("html").send(await inlineAssets(site.renderSite(t, { content: b.content || t.content }, { preview: true, edit: !b.clean, page: b.page, scroll: b.scroll, menuUrl: await menuUrlFor(rid) }), rid));
  });

  for (const [path, status] of [["publish", "published"], ["unpublish", "draft"]]) {
    router.post(`/site/${path}`, ...guard, async (req, res) => {
      try {
        const id = need(res); if (!id) return;
        const doc = await Site.findOne({ restaurantId: id });
        if (!doc) return res.status(404).json({ error: "Create your website first" });
        if (status === "published") {
          const missing = checklistOf(doc.content).filter((x) => !x.done);
          if (missing.length) return res.status(400).json({ error: `Finish these before publishing: ${missing.map((x) => x.label).join(", ")}.`, code: "CHECKLIST", checklist: checklistOf(doc.content) });
        }
        doc.status = status; if (status === "published") doc.publishedAt = new Date();
        await doc.save();
        if (status !== "published") await SiteCopy.updateMany({ restaurantId: id, live: true }, { live: false });
        logAudit && logAudit(req, { action: "update", resource: "cmsSite", targetId: doc.id, after: { status } });
        res.json(shape(req, doc.toObject()));
      } catch (e) { fail(res, e); }
    });
  }

  router.delete("/site", ...guard, async (req, res) => {
    try {
      const id = need(res); if (!id) return;
      const doc = await Site.findOneAndDelete({ restaurantId: id });
      if (!doc) return res.status(404).json({ error: "No website to delete" });
      await SiteCopy.updateMany({ restaurantId: id, live: true }, { live: false });
      logAudit && logAudit(req, { action: "delete", resource: "cmsSite", targetId: doc.id, after: { name: doc.name } });
      res.json({ ok: true });
    } catch (e) { fail(res, e); }
  });

  router.post("/assets", ...guard, async (req, res) => {
    try {
      const id = need(res); if (!id) return;
      const m = /^data:([\w/+.-]+);base64,([A-Za-z0-9+/=\s]+)$/.exec(String((req.body && (req.body.image || req.body.data)) || ""));
      if (!m || !ASSET_MIMES[m[1]]) return res.status(400).json({ error: "Upload a PNG, JPG, WebP or GIF image" });
      const buf = Buffer.from(m[2], "base64");
      if (!buf.length || buf.length > MAX_ASSET) return res.status(400).json({ error: "Image must be under 1.5 MB" });
      if ((await Asset.countDocuments({ restaurantId: id })) >= 60) return res.status(400).json({ error: "Image limit reached (60). Reuse an existing image." });
      const a = await Asset.create({ restaurantId: id, mime: m[1], size: buf.length, name: String((req.body && req.body.name) || "").replace(/[^\w .-]/g, "").slice(0, 80), data: buf });
      res.status(201).json({ id: a.id, url: `${siteRoot(req)}/CMS/assets/${a.id}` });
    } catch (e) { fail(res, e); }
  });

  /* e-mail templates — the built-in ones plus the owner's own saved designs ("my_…" ids) */
  const emailView = (t) => ({ ...email.meta(t), schema: t.schema, content: { ...t.defaults }, customised: false, status: "template" }); // gallery templates are never edited — an edit makes a copy
  const designMeta = (base, d) => ({ ...email.meta(base), id: d.id, name: d.name, baseId: base.id, custom: true, schema: base.schema, content: { ...base.defaults, ...(d.content || {}) }, customised: true, live: !!d.live, liveAt: d.live ? d.liveAt : null, status: d.live ? "live" : "recent", updatedAt: d.updatedAt });
  const getDesign = (rid, id) => (String(id).startsWith("my_") ? features.Design.findOne({ restaurantId: rid, id: String(id) }).lean() : null);
  /** the base template + display name for any id (built-in or custom); null when unknown */
  const baseOf = async (rid, id) => {
    const d = await getDesign(rid, id);
    if (d) { const base = email.byId[d.baseId]; return base ? { base, name: d.name, design: d } : null; }
    const t = email.byId[id]; return t ? { base: t, name: t.name } : null;
  };
  /** the saved content of any template (built-in override, or the owner's own design) */
  const contentOf = async (rid, id, found) => { const f = found || await baseOf(rid, id); if (!f) return {}; if (f.design) return { ...f.base.defaults, ...f.design.content }; const d = await EmailDoc.findOne({ restaurantId: rid, templateId: f.base.id }).lean(); return { ...f.base.defaults, ...(d ? d.content : {}) }; };
  /** older versions edited the built-in templates in place: turn each such edit into its own "recent" copy and leave the gallery original again */
  const migrateEmails = async (rid_) => {
    try {
      const old = await EmailDoc.find({ restaurantId: rid_ }).lean();
      for (const o of old) {
        const base = email.byId[o.templateId];
        if (base) {
          const d = await features.Design.create({ restaurantId: rid_, baseId: base.id, name: `${base.name} (edited)`.slice(0, 60), content: email.clean(base, o.content) });
          await features.Auto.updateMany({ restaurantId: rid_, templateId: base.id }, { templateId: d.id });
          await features.EmailVersion.updateMany({ restaurantId: rid_, templateId: base.id }, { templateId: d.id });
        }
        await EmailDoc.deleteOne({ _id: o._id });
      }
    } catch { /* best effort — the originals are untouched either way */ }
  };
  const mctx = { Site, SiteCopy, Asset, site, email, guard, need, fail, siteRoot, logAudit, isSample, getDesign, designMeta, baseOf, contentOf };
  features.mountAdmin(router, mctx);
  campaigns.mountAdmin(router, mctx);

  router.get("/emails", ...guard, async (_req, res) => {
    try {
      const id = need(res); if (!id) return;
      await migrateEmails(id);
      const mine = await features.Design.find({ restaurantId: id }).sort({ updatedAt: -1 }).lean();
      res.json([...email.templates.map((t) => emailView(t)), ...mine.filter((d) => email.byId[d.baseId]).map((d) => designMeta(email.byId[d.baseId], d))]);
    } catch (e) { fail(res, e); }
  });
  router.get("/emails/:id", ...guard, async (req, res) => {
    try {
      const id = need(res); if (!id) return; const f = await baseOf(id, req.params.id); if (!f) return res.status(404).json({ error: "Template not found" });
      if (f.design) return res.json(designMeta(f.base, f.design));
      await migrateEmails(id);
      res.json(emailView(f.base));
    } catch (e) { fail(res, e); }
  });
  router.put("/emails/:id", ...guard, async (req, res) => {
    try {
      const id = need(res); if (!id) return; const f = await baseOf(id, req.params.id); if (!f) return res.status(404).json({ error: "Template not found" });
      const content = email.clean(f.base, req.body && req.body.content);
      if (f.design) {
        const upd = { content }; const nm = String((req.body && req.body.name) || "").trim().slice(0, 60); if (nm) upd.name = nm;
        const d = await features.Design.findOneAndUpdate({ restaurantId: id, id: f.design.id }, upd, { returnDocument: "after" }).lean();
        if (req.body && req.body.snapshot) campaigns.snapshotEmail(id, f.design.id, content, "Saved");
        return res.json(designMeta(f.base, d));
      }
      // a gallery template is never changed: the first save makes the owner's own copy ("recent")
      if ((await features.Design.countDocuments({ restaurantId: id })) >= 40) return res.status(400).json({ error: "You can keep up to 40 email designs. Delete some recents first." });
      const taken = new Set((await features.Design.find({ restaurantId: id, baseId: f.base.id }).select("name").lean()).map((x) => x.name));
      let name = f.base.name, k = 2; while (taken.has(name)) name = `${f.base.name} ${k++}`;
      const d = await features.Design.create({ restaurantId: id, baseId: f.base.id, name: name.slice(0, 60), content });
      if (req.body && req.body.snapshot) campaigns.snapshotEmail(id, d.id, content, "Saved");
      res.json({ ...designMeta(f.base, d.toObject()), copied: true });
    } catch (e) { fail(res, e); }
  });
  router.delete("/emails/:id", ...guard, async (req, res) => {
    try {
      const id = need(res); if (!id) return;
      if (String(req.params.id).startsWith("my_")) {
        if (await features.Auto.exists({ restaurantId: id, templateId: String(req.params.id), enabled: true })) return res.status(409).json({ error: "An automatic email uses this design. Turn that off (or pick another design) first." });
        await features.Design.deleteOne({ restaurantId: id, id: String(req.params.id) }); return res.json({ ok: true, deleted: true });
      }
      const t = email.byId[req.params.id]; res.json(t ? emailView(t) : { ok: true }); // gallery templates cannot be deleted or changed
    } catch (e) { fail(res, e); }
  });
  /** put an email design to use ("live") or move it back to recents */
  router.post("/emails/:id/live", ...guard, async (req, res) => {
    try {
      const id = need(res); if (!id) return;
      if (!String(req.params.id).startsWith("my_")) return res.status(400).json({ error: "Edit this template first — your own copy is what goes live." });
      const f = await baseOf(id, req.params.id); if (!f || !f.design) return res.status(404).json({ error: "Template not found" });
      const on = !!(req.body && req.body.live);
      const d = await features.Design.findOneAndUpdate({ restaurantId: id, id: f.design.id }, { live: on, liveAt: on ? new Date() : null }, { returnDocument: "after" }).lean();
      res.json(designMeta(f.base, d));
    } catch (e) { fail(res, e); }
  });
  const renderFor = async (req, res, opts2) => {
    const id = need(res); if (!id) return null; const f = await baseOf(id, req.params.id); if (!f) { res.status(404).json({ error: "Template not found" }); return null; }
    const content = (req.body && req.body.content) || (f.design ? { ...f.base.defaults, ...f.design.content } : f.base.defaults);
    const c = email.clean(f.base, content);
    return { f, c, html: email.renderEmail(f.base, c, opts2) };
  };
  router.post("/emails/:id/preview", ...guard, async (req, res) => {
    try {
      const r = await renderFor(req, res, { preview: true, scroll: req.body && req.body.scroll }); if (!r) return;
      const mode = String((req.body && req.body.client) || "");
      const out = ["gmail", "outlook", "dark"].includes(mode) ? features.inboxView(r.html, mode, r.c, r.c.brand) : r.html;
      res.type("html").send(await inlineAssets(out, need(res) || ""));
    } catch (e) { fail(res, e); }
  });
  router.post("/emails/:id/export", ...guard, async (req, res) => { // clean HTML for copy / download (no editor layer)
    try { const r = await renderFor(req, res, {}); if (r) res.type("html").send(r.html); } catch (e) { fail(res, e); }
  });
  router.post("/emails/:id/test", ...guard, async (req, res) => {
    try {
      const id = need(res); if (!id) return; const f = await baseOf(id, req.params.id); if (!f) return res.status(404).json({ error: "Template not found" });
      const to = String((req.body && req.body.to) || "").trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return res.status(400).json({ error: "Enter a valid email address" });
      const c = email.clean(f.base, (req.body && req.body.content) || f.base.defaults);
      const sv = email.sampleVars(c), subj = String(c.subject || f.name).replace(/\{\{\s*([a-z_]+)\s*\}\}/gi, (m, k) => (k.toLowerCase() === "name" ? sv.first_name : sv[k.toLowerCase()] !== undefined ? sv[k.toLowerCase()] : m));
      const r = await require("../../services/Mailer").sendMail({ to, subject: `[Test] ${String(subj).replace(/[\r\n]+/g, " ")}`, text: `${subj}\n${c.preheader}`, html: email.mergeTags(email.renderEmail(f.base, c), sv) });
      if (r && r.sent === false) return res.status(503).json({ error: "Email sending is not set up on the server (SMTP_USER / SMTP_PASS)." });
      res.json({ ok: true });
    } catch (e) { fail(res, e); }
  });
  return router;
}

/* ── public router ───────────────────────────────────────── */
/** The API-wide Content-Security-Policy is "default-src 'none'" (it only serves JSON), which strips every style, image and script from a website page. Public sites get their own policy. */
const SITE_CSP = ["default-src 'self'", "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com", "font-src 'self' data: https://fonts.gstatic.com", "img-src 'self' data: blob: https: http:", "media-src 'self' data: blob: https: http:", "script-src 'self' 'unsafe-inline'", "connect-src 'self'", "frame-src https://www.google.com https://maps.google.com https://www.youtube.com https://player.vimeo.com", "form-action 'self'", "base-uri 'self'", "object-src 'none'", "frame-ancestors 'none'"].join("; ");
function buildPublicRouter() {
  const router = express.Router();
  router.use((req, res, next) => { res.set("Content-Security-Policy", SITE_CSP); next(); });
  const notFound = (res) => res.status(404).type("html").send(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Site not found</title><body style="font-family:Arial;display:grid;place-items:center;min-height:100vh;margin:0;background:#faf7f2;color:#333;text-align:center"><div><div style="font-size:60px"></div><h1>This website isn't available</h1><p>It may be unpublished or the address may be wrong.</p></div></body>`);

  router.get("/assets/:id", async (req, res) => {
    try {
      const a = await Asset.findOne({ id: String(req.params.id) }).lean();
      if (!a) return res.status(404).end();
      res.set({ "Content-Type": a.mime, "Cache-Control": "public, max-age=86400", "X-Content-Type-Options": "nosniff", "Cross-Origin-Resource-Policy": "cross-origin" });
      res.end(a.data.buffer ? Buffer.from(a.data.buffer) : a.data);
    } catch { res.status(404).end(); }
  });

  const serve = async (req, res, name, page, base) => {
    try {
      const s = await Site.findOne({ name, status: "published" }).lean();
      if (!s) return notFound(res);
      const t = site.byId[s.templateId];
      if (!t) return notFound(res);
      Site.updateOne({ name }, { $inc: { views: 1 } }).catch(() => {});
      features.recordView(s);
      res.set({ "Content-Security-Policy": SITE_CSP, "Cache-Control": "public, max-age=60", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "strict-origin-when-cross-origin" });
      res.type("html").send(String(site.renderSite(t, s, { page, base, menuUrl: await menuUrlFor(s.restaurantId) })).replace(ASSET_URL, "/CMS/assets/$1")); // uploaded pictures always load from the host that serves the page (stored absolute URLs may point at another / unreachable host)
    } catch (e) { console.error("[cms] render failed", e && e.message); res.status(500).type("text").send("Something went wrong"); }
  };
  const ctx = { Site, site };
  features.mountPublic(router, ctx);
  campaigns.mountPublic(router);
  router.get(["/:name", "/:name/:page"], (req, res) => {
    const name = String(req.params.name || "").toLowerCase();
    if (!NAME_RE.test(name)) return notFound(res);
    serve(req, res, name, req.params.page, `/CMS/${name}`);
  });
  router.serveByName = serve; router.notFound = notFound; router.ctx = ctx;
  return router;
}

/** Serves a published site on its owner's verified custom domain (Host header). Cheap for every other request: one Map lookup. */
function buildDomainMiddleware() {
  const pub = buildPublicRouter();
  features.refreshDomains(Site);
  setInterval(() => features.refreshDomains(Site), 60 * 1000).unref();
  const page = (res, name, pg, req) => pub.serveByName(req, res, name, pg, "");
  return (req, res, next) => {
    const name = features.domains.size ? features.domains.get(String(req.hostname || "").toLowerCase()) : null;
    if (!name) return next();
    const parts = req.path.split("/").filter(Boolean);
    if (req.method === "GET" && parts.length === 0) return page(res, name, undefined, req);
    if (req.method === "GET" && parts.length === 1 && /^(menu|about|contact)$/.test(parts[0])) return page(res, name, parts[0], req);
    if (req.method === "GET" && parts[0] === "assets" && parts[1]) { req.url = `/assets/${parts[1]}`; return pub(req, res, next); }
    if (req.method === "POST" && parts[0] === "enquiry") return pub.ctx.enquiry(req, res, name);
    if (req.method === "POST" && parts[0] === "track") return pub.ctx.track(req, res, name);
    if (req.method === "GET" && parts[0] === "robots.txt") return res.type("text").send("User-agent: *\nAllow: /\n");
    return pub.notFound(res);
  };
}

module.exports = { buildRouter, buildPublicRouter, buildDomainMiddleware, checkName, Site, NAME_RE, RESERVED };
