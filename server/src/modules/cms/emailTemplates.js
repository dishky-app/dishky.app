/**
 * emailTemplates.js — 22 ready-made, editable e-mail templates for restaurants (the first 5 below, 15 more in emailTemplatesMore.js, 2 long premium ones in emailTemplatesPremium.js).
 *
 *   new-menu          Food        — announce a new menu / dishes
 *   promo-offer       Promotion   — discount with a coupon code
 *   weekend-special   Promotion   — weekend / festival combos
 *   event-invite      Event       — invite guests to an event (RSVP)
 *   thank-you         Engagement  — thank guests after a visit, ask for a review
 *
 * Each template = { id, name, category, description, schema, defaults, render(content) }.
 * `schema` drives the generic field editor in the admin panel; render() returns a complete, table-based, inline-styled
 * HTML e-mail (works in Gmail / Outlook / Apple Mail). Every value is HTML-escaped and every link is validated.
 */
const esc = (v) => String(v == null ? "" : v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
let MARK_IMAGES = false; // preview only: image URLs carry #cmsimg=<path> so the editor can open the right image field on click
const safeUrl = (u) => { const [raw, path] = String(u || "").split("\u0006"); const s = raw.trim(); return /^(https?:\/\/|mailto:|tel:|\/)/i.test(s) ? esc(s) + (MARK_IMAGES && path ? "#cmsimg=" + path : "") : "#"; };
const { LIST_JS, LIST_CSS, listMap } = require("./listTools");
const nl = (v) => esc(v).replace(/\n/g, "<br>");
const TOK = /\u0001([\w.]+)\u0002([\s\S]*?)\u0003/g;
const plain = (v) => String(v == null ? "" : v).replace(TOK, "$2");
// e-mail-safe fonts only (clients do not load web fonts)
const layers = require("./layers");
const FONTS = [
  { id: "arial", label: "Arial", stack: "Arial,Helvetica,sans-serif" }, { id: "georgia", label: "Georgia", stack: "Georgia,'Times New Roman',serif" },
  { id: "verdana", label: "Verdana", stack: "Verdana,Geneva,sans-serif" }, { id: "trebuchet", label: "Trebuchet MS", stack: "'Trebuchet MS',Helvetica,sans-serif" },
  { id: "times", label: "Times New Roman", stack: "'Times New Roman',Times,serif" }, { id: "tahoma", label: "Tahoma", stack: "Tahoma,Geneva,sans-serif" },
  { id: "courier", label: "Courier New", stack: "'Courier New',Courier,monospace" },
];
const fontById = Object.fromEntries(FONTS.map((f) => [f.id, f]));
const hexOk = (v) => (/^#[0-9a-f]{6}$/i.test(String(v || "")) ? String(v).toLowerCase() : "");
function cleanStyles(styles) {
  const out = {};
  if (styles && typeof styles === "object") for (const [p, v] of Object.entries(styles).slice(0, 200)) {
    if (!/^[A-Za-z0-9_.]{1,80}$/.test(p) || !v || typeof v !== "object") continue;
    const o = {}; if (hexOk(v.color)) o.color = hexOk(v.color); if (v.font && fontById[v.font]) o.font = v.font;
    if (Object.keys(o).length) out[p] = o;
  }
  return out;
}
/** links[path] = { url, block } — turns a piece of text (or, with block, its whole row/container) into a link */
const linkOk = (u) => { const t = String(u || "").trim().slice(0, 500); return /^(https?:\/\/|mailto:|tel:)/i.test(t) ? t : ""; };
function cleanLinks(links) {
  const out = {};
  if (links && typeof links === "object") for (const [p, v] of Object.entries(links).slice(0, 200)) {
    if (!/^[A-Za-z0-9_.]{1,80}$/.test(p) || !v || typeof v !== "object") continue;
    const url = linkOk(v.url); if (url) out[p] = { url, block: !!v.block };
  }
  return out;
}
const color = (v, d) => (/^#[0-9a-f]{3,8}$/i.test(String(v || "")) ? v : d);

const F = {
  text: (key, label, extra = {}) => ({ key, label, type: "text", ...extra }),
  area: (key, label, extra = {}) => ({ key, label, type: "textarea", ...extra }),
  url: (key, label, extra = {}) => ({ key, label, type: "url", ...extra }),
  image: (key, label, extra = {}) => ({ key, label, type: "image", ...extra }),
  color: (key, label, extra = {}) => ({ key, label, type: "color", ...extra }),
  list: (key, label, items, extra = {}) => ({ key, label, type: "list", items, ...extra }),
};

const commonFields = [
  F.text("subject", "Email subject line", { max: 120 }),
  F.text("preheader", "Preview text (shown next to the subject)", { max: 140 }),
  F.text("brand", "Restaurant name", { max: 60 }),
  F.image("logo", "Logo (optional)"),
  F.color("accent", "Brand colour"),
  F.text("address", "Address (footer)", { max: 160 }),
  F.text("phone", "Phone (footer)", { max: 30 }),
  F.url("website", "Website link"),
  F.url("unsubscribe", "Unsubscribe link"),
  F.text("visitText", "Footer link text", { max: 40, def: "Visit our website" }),
  F.text("unsubText", "Unsubscribe link text", { max: 40, def: "Unsubscribe" }),
  F.text("footerNote", "Footer note (optional)", { max: 160 }),
];
const commonDefaults = { subject: "", preheader: "", brand: "Your Restaurant", logo: "", accent: "#c0392b", address: "12 Main Street, Your City", phone: "+91 90000 00000", website: "https://example.com", unsubscribe: "https://example.com/unsubscribe" };

/** mixes a #hex colour with white: tint("#8e44ad", .9) is a very light purple — used so each layout can wear the brand colour softly */
function tint(hex, amt) {
  const h = String(color(hex, "#888888")).replace("#", ""), n = h.length === 3 ? h.split("").map((x) => x + x).join("") : h.padEnd(6, "0");
  const ch = [0, 2, 4].map((k) => Math.round(parseInt(n.slice(k, k + 2), 16) * (1 - amt) + 255 * amt));
  return "#" + ch.map((v) => v.toString(16).padStart(2, "0")).join("");
}

/** Each template wears its own layout: page colour, card shape, header and footer treatment, body font. */
const LAYOUTS = {
  /* New Menu Launch — warm paper, serif masthead with a ruled underline, light footer */
  menu: (a, c) => ({ page: "#f6efe4", font: "Georgia,'Times New Roman',serif", card: "background:#ffffff;border:1px solid #e7dcc8;border-radius:4px", cardRadius: "4px",
    head: `<tr><td align="center" style="background:#ffffff;padding:30px 24px 14px">@@HEAD@@<div style="width:64px;height:3px;background:${a};margin:16px auto 0"></div></td></tr>`, headColor: a,
    foot: { bg: "#faf5ec", text: "#7a6f5d", strong: "#3b3326", link: a, align: "center" } }),
  /* Discount Offer — bold black masthead, accent stripe down the card, accent footer */
  offer: (a) => ({ page: "#1a1a1a", font: "Arial,Helvetica,sans-serif", card: `background:#ffffff;border-left:10px solid ${a};border-radius:0`, cardRadius: "0",
    head: `<tr><td style="background:#111111;padding:18px 28px;text-align:left"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td>@@HEAD@@</td><td align="right" style="width:46px"><div style="width:46px;height:4px;background:${a}"></div></td></tr></table></td></tr>`, headColor: "#ffffff",
    foot: { bg: a, text: "#ffffff", strong: "#ffffff", link: "#ffffff", align: "center" } }),
  /* Weekend / Festival — soft tinted page, very round card, left-aligned pill header, tinted footer */
  weekend: (a) => ({ page: tint(a, 0.9), font: "'Trebuchet MS',Arial,sans-serif", card: "background:#ffffff;border-radius:28px", cardRadius: "28px",
    head: `<tr><td style="background:${a};padding:20px 32px;text-align:left"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td>@@HEAD@@</td><td align="right" style="font:400 18px Arial;color:rgba(255,255,255,.7);letter-spacing:6px">&#9679;&#9679;&#9679;</td></tr></table></td></tr>`, headColor: "#ffffff",
    foot: { bg: tint(a, 0.86), text: "#6b6b6b", strong: a, link: a, align: "center" } }),
  /* Event Invitation — ticket: ruled border, centred small-caps masthead with a perforated edge, solid footer */
  event: (a) => ({ page: tint(a, 0.88), font: "Georgia,'Times New Roman',serif", card: `background:#ffffff;border:2px solid ${a};border-radius:0`, cardRadius: "0",
    head: `<tr><td align="center" style="background:#ffffff;padding:20px 24px;border-bottom:3px dashed ${a}">@@HEAD@@</td></tr>`, headColor: a,
    foot: { bg: a, text: "#ffffff", strong: "#ffffff", link: "#ffffff", align: "center" } }),
  /* Thank You — a quiet letter: white page, plain left masthead, hairline rule, text-only footer */
  letter: (a) => ({ page: "#ffffff", font: "Georgia,'Times New Roman',serif", card: "background:#ffffff;border-radius:0", cardRadius: "0",
    head: `<tr><td style="padding:34px 32px 0;text-align:left">@@HEAD@@<div style="height:1px;background:#e6e6e6;margin-top:22px"></div></td></tr>`, headColor: a,
    foot: { bg: "#ffffff", text: "#9a9a9a", strong: "#555555", link: "#777777", align: "left", rule: true } }),
};

/** shared outer shell: preheader, header (logo / name), body rows, footer — styled by the template's layout */
function shell(c, body, layout = "menu") {
  const accent = color(c.accent, "#c0392b"), L = LAYOUTS[layout](accent, c), f = L.foot;
  const head = c.logo ? `<img src="${safeUrl(c.logo)}" alt="${esc(c.brand)}" height="46" style="display:block;${layout === "offer" || layout === "weekend" || layout === "letter" ? "" : "margin:0 auto;"}border:0;max-height:46px">` : `<span style="font:700 24px Georgia,serif;color:${L.headColor};letter-spacing:.5px">${esc(c.brand)}</span>`;
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(c.subject || plain(c.brand))}</title></head>
<body style="margin:0;padding:0;background:${L.page};font-family:${L.font};color:#2b2b2b">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${esc(c.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${L.page}"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="${L.width || 600}" cellpadding="0" cellspacing="0" style="width:100%;max-width:${L.width || 600}px;${L.card};overflow:hidden">
${L.head.replace("@@HEAD@@", head)}
<!--cms-body-->${body}<!--/cms-body-->
<tr><td style="background:${f.bg};padding:22px 28px;${f.rule ? "border-top:1px solid #e6e6e6;" : ""}text-align:${f.align};color:${f.text};font:12px/1.7 Arial,Helvetica,sans-serif">
<div style="color:${f.strong};font-weight:700;font-size:14px">${esc(c.brand)}</div>
<div>${esc(c.address)}${c.phone ? ` · ${esc(c.phone)}` : ""}</div>
<div><a href="${safeUrl(c.website)}" style="color:${f.link}">${esc(c.visitText)}</a>${c.visitText && c.unsubText ? " · " : ""}<a href="${safeUrl(c.unsubscribe)}" style="color:${f.text}">${esc(c.unsubText)}</a></div>
${c.footerNote ? `<div style="margin-top:6px;opacity:.85">${esc(c.footerNote)}</div>` : ""}<!--cms-social-->
</td></tr></table></td></tr></table></body></html>`;
}
const button = (text, link, accent) => text ? `<table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:22px auto 4px"><tr><td style="background:${accent};border-radius:999px"><a href="${safeUrl(link)}" style="display:inline-block;padding:14px 32px;color:#ffffff;font:700 15px Arial,sans-serif;text-decoration:none">${esc(text)}</a></td></tr></table>` : "";
const img = (src, alt, h = 240) => src ? `<tr><td style="padding:0"><img src="${safeUrl(src)}" alt="${esc(alt)}" width="600" style="display:block;width:100%;max-height:${h}px;object-fit:cover;border:0"></td></tr>` : "";
const pad = (inner) => `<tr><td style="padding:28px 32px;text-align:center">${inner}</td></tr>`;
const h1 = (t, accent) => `<h1 style="margin:0 0 10px;font:700 28px/1.25 Georgia,serif;color:#1f1f1f">${esc(t)}</h1>`;

const templates = [
  /* ── 1. FOOD ─────────────────────────────────────────────── */
  {
    id: "new-menu", name: "New Menu Launch", category: "Food", icon: "",
    description: "Announce a new seasonal menu and show off three signature dishes.",
    schema: [...commonFields,
      F.image("heroImage", "Banner image"), F.text("headline", "Headline", { max: 80 }), F.area("intro", "Intro message", { max: 400 }),
      F.list("dishes", "Featured dishes", [F.text("name", "Dish name"), F.area("description", "Short description"), F.text("price", "Price (e.g. ₹349)"), F.image("image", "Photo")], { max: 6, itemLabel: "name" }),
      F.text("ctaText", "Button text"), F.url("ctaLink", "Button link")],
    defaults: { ...commonDefaults, subject: "Our new menu is here", preheader: "Fresh flavours, new favourites — taste what's new.", heroImage: "", headline: "Meet our new seasonal menu", intro: "We have been cooking up something special. Come and taste the dishes our chefs are most excited about this season.",
      dishes: [{ name: "Smoked Paneer Tikka", description: "Charred over coal, finished with mint chutney.", price: "₹329", image: "" }, { name: "Truffle Mushroom Risotto", description: "Creamy arborio rice, wild mushrooms, parmesan.", price: "₹449", image: "" }, { name: "Mango Cheesecake Jar", description: "Alphonso mango, biscuit crumb, whipped cream.", price: "₹189", image: "" }],
      ctaText: "Reserve a table", ctaLink: "https://example.com/reserve" },
    render(c) {
      const a = color(c.accent, "#c0392b");
      const dishes = (c.dishes || []).map((d) => `<tr><td style="padding:14px 0;border-top:1px solid #eee"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${d.image ? `<td width="110" valign="top"><img src="${safeUrl(d.image)}" width="100" height="100" alt="${esc(d.name)}" style="display:block;border-radius:10px;object-fit:cover;border:0"></td>` : ""}<td valign="top" style="text-align:left"><div style="font:700 17px Georgia,serif;color:#1f1f1f">${esc(d.name)}</div><div style="font-size:14px;line-height:1.5;color:#666;margin:4px 0">${nl(d.description)}</div><div style="font-weight:700;color:${a}">${esc(d.price)}</div></td></tr></table></td></tr>`).join("");
      return shell(c, `${img(c.heroImage, c.headline)}${pad(`${h1(c.headline)}<p style="margin:0;font-size:15px;line-height:1.65;color:#555">${nl(c.intro)}</p>`)}
<tr><td style="padding:0 32px"><div style="font:700 13px Arial;letter-spacing:2px;color:${a};text-transform:uppercase;margin-bottom:6px">Chef's picks</div><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${dishes}</table></td></tr>
<tr><td style="padding:10px 32px 34px;text-align:center">${button(c.ctaText, c.ctaLink, a)}</td></tr>`, "menu");
    },
  },
  /* ── 2. PROMOTION ────────────────────────────────────────── */
  {
    id: "promo-offer", name: "Discount Offer", category: "Promotion", icon: "",
    description: "A big-number discount with a coupon code and an expiry date.",
    schema: [...commonFields, F.text("kicker", "Small heading above the offer"), F.text("offer", "Offer (e.g. 30% OFF)", { max: 24 }), F.text("headline", "Headline", { max: 80 }), F.area("message", "Message", { max: 400 }),
      F.text("code", "Coupon code"), F.text("validity", "Valid until"), F.area("terms", "Terms & conditions", { max: 300 }), F.text("ctaText", "Button text"), F.url("ctaLink", "Button link"), F.image("image", "Image (optional)")],
    defaults: { ...commonDefaults, accent: "#e67e22", subject: "30% off your next meal — this week only", preheader: "Use code TASTY30 at checkout.", kicker: "Limited-time offer", offer: "30% OFF", headline: "Treat yourself — we're paying for part of it", message: "Order online or dine in and enjoy 30% off your entire bill. Bring a friend, share a starter, make an evening of it.",
      code: "TASTY30", validity: "Valid until Sunday, 11:59 PM", terms: "One use per guest. Not valid with other offers. Maximum discount ₹300.", ctaText: "Order now", ctaLink: "https://example.com/order", image: "" },
    render(c) {
      const a = color(c.accent, "#e67e22");
      return shell(c, `${img(c.image, c.headline, 200)}${pad(`<div style="font:700 13px Arial;letter-spacing:3px;text-transform:uppercase;color:${a}">${esc(c.kicker)}</div>
<div style="font:800 64px/1.05 Georgia,serif;color:${a};margin:8px 0">${esc(c.offer)}</div>${h1(c.headline)}<p style="margin:0;font-size:15px;line-height:1.65;color:#555">${nl(c.message)}</p>
<table role="presentation" align="center" cellpadding="0" cellspacing="0" style="margin:22px auto 0"><tr><td style="border:2px dashed ${a};border-radius:12px;padding:12px 28px;font:700 24px 'Courier New',monospace;letter-spacing:4px;color:#1f1f1f">${esc(c.code)}</td></tr></table>
<div style="margin-top:8px;font-size:13px;color:#888">${esc(c.validity)}</div>${button(c.ctaText, c.ctaLink, a)}<p style="margin:18px 0 0;font-size:11.5px;line-height:1.5;color:#999">${nl(c.terms)}</p>`)}`, "offer");
    },
  },
  /* ── 3. PROMOTION (combos) ───────────────────────────────── */
  {
    id: "weekend-special", name: "Weekend / Festival Special", category: "Promotion", icon: "",
    description: "Highlight combo deals for the weekend or a festival with prices.",
    schema: [...commonFields, F.image("heroImage", "Banner image"), F.text("kicker", "Small heading"), F.text("headline", "Headline", { max: 80 }), F.area("intro", "Intro message", { max: 300 }),
      F.list("combos", "Combos", [F.text("title", "Combo name"), F.area("includes", "What's included"), F.text("price", "Price"), F.text("was", "Old price (struck through)")], { max: 5, itemLabel: "title" }),
      F.text("note", "Booking note"), F.text("ctaText", "Button text"), F.url("ctaLink", "Button link")],
    defaults: { ...commonDefaults, accent: "#8e44ad", subject: "This weekend: family feast combos from ₹799", preheader: "Book your table before it fills up.", heroImage: "", kicker: "Sat & Sun only", headline: "Weekend feast, made easy", intro: "Skip the cooking. Pick a combo, gather the family, and let us handle the rest.",
      combos: [{ title: "Couple's Combo", includes: "2 starters · 2 mains · 2 desserts · 2 mocktails", price: "₹799", was: "₹1,099" }, { title: "Family Feast (4)", includes: "3 starters · 4 mains · breads · rice · 4 desserts", price: "₹1,899", was: "₹2,499" }, { title: "Party Platter (8)", includes: "Mixed grill platter · 3 curries · biryani · dessert tray", price: "₹3,499", was: "₹4,600" }],
      note: "Tables fill up fast — advance booking recommended.", ctaText: "Book a table", ctaLink: "https://example.com/reserve" },
    render(c) {
      const a = color(c.accent, "#8e44ad");
      const combos = (c.combos || []).map((x) => `<tr><td style="padding:14px 16px;border:1px solid #eee;border-radius:12px;text-align:left"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td><div style="font:700 17px Georgia,serif;color:#1f1f1f">${esc(x.title)}</div><div style="font-size:13.5px;color:#666;line-height:1.5;margin-top:3px">${nl(x.includes)}</div></td><td align="right" valign="top" style="white-space:nowrap"><div style="font:800 20px Arial;color:${a}">${esc(x.price)}</div>${x.was ? `<div style="font-size:12px;color:#aaa;text-decoration:line-through">${esc(x.was)}</div>` : ""}</td></tr></table></td></tr><tr><td height="10" style="font-size:0;line-height:0">&nbsp;</td></tr>`).join("");
      return shell(c, `${img(c.heroImage, c.headline)}${pad(`<div style="font:700 13px Arial;letter-spacing:3px;text-transform:uppercase;color:${a}">${esc(c.kicker)}</div>${h1(c.headline)}<p style="margin:0;font-size:15px;line-height:1.65;color:#555">${nl(c.intro)}</p>`)}
<tr><td style="padding:0 32px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${combos}</table></td></tr>
<tr><td style="padding:6px 32px 34px;text-align:center"><div style="font-size:13px;color:#888">${esc(c.note)}</div>${button(c.ctaText, c.ctaLink, a)}</td></tr>`, "weekend");
    },
  },
  /* ── 4. EVENT ────────────────────────────────────────────── */
  {
    id: "event-invite", name: "Event Invitation", category: "Event", icon: "",
    description: "Invite guests to a tasting night, live music evening or special event, with RSVP.",
    schema: [...commonFields, F.image("heroImage", "Banner image"), F.text("kicker", "Small heading"), F.text("eventName", "Event name", { max: 80 }), F.area("description", "About the event", { max: 500 }),
      F.text("date", "Date"), F.text("time", "Time"), F.text("venue", "Venue"), F.text("price", "Entry / price"),
      F.list("highlights", "Highlights", [F.text("text", "Highlight")], { max: 6, itemLabel: "text" }), F.text("ctaText", "RSVP button text"), F.url("ctaLink", "RSVP link"), F.text("note", "Footnote")],
    defaults: { ...commonDefaults, accent: "#16a085", subject: "You're invited: Chef's Table Tasting Night", preheader: "Seven courses, one unforgettable evening. Limited seats.", heroImage: "", kicker: "You're invited", eventName: "Chef's Table Tasting Night", description: "Join our head chef for an intimate seven-course tasting dinner, each course paired with a story and a perfectly matched drink.",
      date: "Saturday, 14 December", time: "7:30 PM onwards", venue: "Main dining hall", price: "₹1,499 per guest", highlights: [{ text: "Seven-course tasting menu" }, { text: "Live acoustic music" }, { text: "Meet the chef" }, { text: "Complimentary welcome drink" }],
      ctaText: "RSVP now", ctaLink: "https://example.com/rsvp", note: "Only 40 seats. Dress code: smart casual." },
    render(c) {
      const a = color(c.accent, "#16a085");
      const row = (k, v) => v ? `<tr><td style="padding:8px 0;border-bottom:1px solid #eee;font-size:12px;letter-spacing:1.5px;text-transform:uppercase;color:#999;width:90px">${k}</td><td style="padding:8px 0;border-bottom:1px solid #eee;font-weight:700;color:#1f1f1f;text-align:left">${esc(v)}</td></tr>` : "";
      const hl = (c.highlights || []).filter((h) => h.text).map((h) => `<li style="margin:0 0 6px">${esc(h.text)}</li>`).join("");
      return shell(c, `${img(c.heroImage, c.eventName)}${pad(`<div style="font:700 13px Arial;letter-spacing:3px;text-transform:uppercase;color:${a}">${esc(c.kicker)}</div>${h1(c.eventName)}<p style="margin:0;font-size:15px;line-height:1.65;color:#555">${nl(c.description)}</p>`)}
<tr><td style="padding:0 32px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${row("Date", c.date)}${row("Time", c.time)}${row("Venue", c.venue)}${row("Price", c.price)}</table>
${hl ? `<ul style="margin:18px 0 0;padding-left:20px;font-size:14.5px;line-height:1.6;color:#444;text-align:left">${hl}</ul>` : ""}</td></tr>
<tr><td style="padding:6px 32px 34px;text-align:center">${button(c.ctaText, c.ctaLink, a)}<div style="margin-top:12px;font-size:12.5px;color:#888">${esc(c.note)}</div></td></tr>`, "event");
    },
  },
  /* ── 5. THANK YOU ────────────────────────────────────────── */
  {
    id: "thank-you", name: "Thank You & Review Request", category: "Engagement", icon: "",
    description: "Thank guests after their visit, ask for a review and offer a reward for next time.",
    schema: [...commonFields, F.text("headline", "Headline", { max: 80 }), F.area("message", "Message", { max: 500 }), F.text("rewardTitle", "Reward heading"), F.text("rewardText", "Reward text"), F.text("code", "Reward code"),
      F.text("reviewText", "Review button text"), F.url("reviewLink", "Review link (e.g. Google review)"), F.text("signoff", "Sign-off name")],
    defaults: { ...commonDefaults, accent: "#2980b9", subject: "Thank you for dining with us, {{name}}", preheader: "How was your meal? Tell us in 30 seconds.", headline: "Thank you for visiting!", message: "It was a pleasure to serve you. We'd love to hear how everything was — your feedback helps us make every visit better.",
      rewardTitle: "A little something for next time", rewardText: "Enjoy a free dessert with your next main course.", code: "THANKS-DESSERT", reviewText: "Leave a review", reviewLink: "https://example.com/review", signoff: "— The team at Your Restaurant" },
    render(c) {
      const a = color(c.accent, "#2980b9");
      return shell(c, `${pad(`<div style="font-size:46px"></div>${h1(c.headline)}<p style="margin:0;font-size:15px;line-height:1.7;color:#555">${nl(c.message)}</p>${button(c.reviewText, c.reviewLink, a)}`)}
<tr><td style="padding:0 32px 8px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f7f9fb;border-radius:12px"><tr><td style="padding:20px;text-align:center"><div style="font:700 17px Georgia,serif;color:#1f1f1f">${esc(c.rewardTitle)}</div><div style="font-size:14px;color:#666;margin:6px 0 12px">${nl(c.rewardText)}</div><span style="display:inline-block;border:2px dashed ${a};border-radius:10px;padding:8px 20px;font:700 18px 'Courier New',monospace;letter-spacing:3px;color:#1f1f1f">${esc(c.code)}</span></td></tr></table></td></tr>
<tr><td style="padding:14px 32px 30px;text-align:center;font:italic 15px Georgia,serif;color:#777">${esc(c.signoff)}</td></tr>`, "letter");
    },
  },
];

templates.push(...require("./emailTemplatesMore")({ F, esc, nl, color, safeUrl, tint, LAYOUTS, button, img, pad, h1, shell, commonFields, commonDefaults }));
const premiumSet = require("./emailTemplatesPremium")({ F, esc, nl, color, safeUrl, tint, LAYOUTS, button, img, pad, h1, shell, commonFields, commonDefaults });
const upgradeTargets = templates.slice(); // the 20 earlier templates get the photo / video / motion treatment below
templates.push(...premiumSet);
const designH = { F, esc, nl, color, safeUrl, tint, LAYOUTS, shell, button, img, pad, h1, commonFields, commonDefaults };
for (const f of ["A", "B", "C", "D"]) require(`./emailDesigns${f}`)(upgradeTargets, premiumSet.media, designH);

/* ── extras every template gets: free images, content blocks, social links, coupon code and a colour theme ── */
const IMG_POS = [{ value: "top", label: "Top (under the header)" }, ...[1, 2, 3, 4, 5, 6].map((n) => ({ value: String(n), label: `After section ${n}` })), { value: "bottom", label: "Bottom (above the footer)" }];
const IMG_SIZES = { full: 100, large: 80, medium: 55, small: 30 };
const SOCIALS = { instagram: ["Instagram", "#e1306c"], facebook: ["Facebook", "#1877f2"], whatsapp: ["WhatsApp", "#25a244"], youtube: ["YouTube", "#e11d1d"], x: ["X", "#111111"], tiktok: ["TikTok", "#111111"], google: ["Google reviews", "#4285f4"], tripadvisor: ["Tripadvisor", "#2f9e6f"] };
const THEMES = [
  { id: "", label: "Original", accent: "", dark: false, bar: "" },
  { id: "dark", label: "Dark", accent: "#e8a33d", dark: true, bar: "" },
  { id: "festive", label: "Festive", accent: "#b3122d", dark: false, bar: "linear-gradient(90deg,#b3122d,#e8b830,#b3122d)" },
  { id: "fresh", label: "Fresh green", accent: "#2e8b57", dark: false, bar: "linear-gradient(90deg,#2e8b57,#9bd36b)" },
  { id: "ocean", label: "Ocean blue", accent: "#1f6feb", dark: false, bar: "linear-gradient(90deg,#1f6feb,#5ec2f2)" },
  { id: "royal", label: "Royal night", accent: "#a78bfa", dark: true, bar: "linear-gradient(90deg,#7c3aed,#a78bfa)" },
];
const themeById = Object.fromEntries(THEMES.map((t) => [t.id, t]));
const opt = (arr) => arr.map(([value, label]) => ({ value, label }));
const SEL = (key, label, options, def, when) => ({ key, label, type: "select", options, def, ...(when ? { when } : {}) });
const BLOCK_TYPES = opt([["text", "Text"], ["button", "Button"], ["divider", "Divider line"], ["spacer", "Spacer"], ["video", "Video thumbnail"], ["social", "Social icons"]]);
const RANGE = (key, label, min, max, step, def, unit = "") => ({ key, label, type: "range", min, max, step, def, unit });
const IMAGES_FIELD = { ...F.list("images", "Extra images", [
  F.image("src", "Image"), F.text("alt", "Description (for screen readers)", { max: 120 }), F.url("link", "Link when clicked (optional)"),
  SEL("position", "Position (or drag the picture)", IMG_POS, "bottom"),
  SEL("align", "Alignment (or drag sideways)", opt([["center", "Centre"], ["left", "Left"], ["right", "Right"]]), "center"),
  RANGE("width", "Width (or drag the corner handle)", 10, 100, 1, 100, "%"),
  RANGE("opacity", "Opacity", 10, 100, 1, 100, "%"),
  RANGE("radius", "Rounded corners", 0, 60, 1, 0, "px"),
], { max: 8, itemLabel: "alt" }), group: "design" };
const BLOCKS_FIELD = { ...F.list("blocks", "Content blocks", [
  SEL("type", "Block type", BLOCK_TYPES, "text"),
  SEL("position", "Position", IMG_POS, "bottom"),
  F.text("heading", "Heading", { max: 80, when: { key: "type", in: ["text"] } }),
  F.area("text", "Text", { max: 500, when: { key: "type", in: ["text"] } }),
  F.text("buttonText", "Button text", { max: 40, when: { key: "type", in: ["button"] } }),
  F.url("url", "Link", { when: { key: "type", in: ["button", "video"] } }),
  F.image("image", "Video thumbnail", { when: { key: "type", in: ["video"] } }),
  F.text("alt", "Video title", { max: 100, when: { key: "type", in: ["video"] } }),
  SEL("height", "Height", opt([["s", "Small"], ["m", "Medium"], ["l", "Large"]]), "m", { key: "type", in: ["spacer"] }),
  SEL("align", "Alignment", opt([["center", "Centre"], ["left", "Left"]]), "center", { key: "type", in: ["text", "button"] }),
], { max: 12, itemLabel: "heading" }), group: "design" };
const SOCIAL_FIELD = { ...F.list("social", "Social media links (footer)", [
  SEL("network", "Network", opt(Object.entries(SOCIALS).map(([k, v]) => [k, v[0]])), "instagram"), F.url("url", "Profile link"),
], { max: 8 }), group: "design" };
const EXTRA_FIELDS = [BLOCKS_FIELD, IMAGES_FIELD, SOCIAL_FIELD,
  { ...F.text("couponCode", "Coupon code (fills {{coupon_code}})", { max: 24 }), group: "design" },
  { ...SEL("theme", "Colour theme", opt(THEMES.map((t) => [t.id, t.label])), ""), hidden: true, group: "design" }];
for (const t of templates) { t.schema = [...t.schema.filter((f) => !EXTRA_FIELDS.some((e) => e.key === f.key)), ...EXTRA_FIELDS]; t.defaults = { ...t.defaults, images: [], blocks: [], social: [], couponCode: "", theme: "" }; }

/** a row of social links (footer, or a "Social icons" block) */
const socialRow = (items, align = "center") => {
  const links = (items || []).filter((i) => i && SOCIALS[i.network] && safeUrl(i.url) !== "#");
  if (!links.length) return "";
  return `<div style="text-align:${align};margin:10px 0 2px;line-height:1">${links.map((i) => `<a href="${safeUrl(i.url)}" target="_blank" style="display:inline-block;margin:3px 3px;padding:7px 13px;border-radius:999px;background:${SOCIALS[i.network][1]};color:#ffffff;font:700 12px Arial,Helvetica,sans-serif;text-decoration:none">${esc(SOCIALS[i.network][0])}</a>`).join("")}</div>`;
};
const imageRow = (i, idx, preview) => {
  const pct = Math.min(100, Math.max(10, Number(i.width) || IMG_SIZES[i.size] || 100)), al = ["left", "right"].includes(i.align) ? i.align : "center";
  const op = Math.min(100, Math.max(10, Number(i.opacity) || 100)) / 100, rad = Math.min(60, Math.max(0, Number(i.radius) || 0));
  const st = `display:inline-block;width:${pct}%;max-width:100%;height:auto;border:0;${op < 1 ? `opacity:${op};` : ""}${rad ? `border-radius:${rad}px;` : ""}`;
  const tag = `<img src="${safeUrl(i.src)}" alt="${esc(plain(i.alt))}" width="${Math.round(6 * pct)}" style="${st}"${preview ? ` data-layer-flow="${idx}" data-img="images.${idx}.src" data-w="${pct}" data-o="${op}" data-r="${rad}" draggable="false"` : ""}>`;
  const link = !preview && i.link && safeUrl(i.link) !== "#" ? `<a href="${safeUrl(i.link)}" target="_blank" style="text-decoration:none">${tag}</a>` : tag;
  return `<tr data-cms-img="${idx}"><td align="${al}" style="padding:${pct === 100 && !rad ? "0" : "14px 24px"};text-align:${al};line-height:0;font-size:0">${link}</td></tr>`;
};
const blockRow = (b, accent) => {
  const al = b.align === "left" ? "left" : "center", pad = "padding:14px 28px";
  if (b.type === "text") return (b.heading || b.text) ? `<tr><td style="${pad};text-align:${al}">${b.heading ? `<div style="font:700 20px Georgia,serif;color:#1f1f1f;margin-bottom:6px">${esc(b.heading)}</div>` : ""}${b.text ? `<div style="font:15px/1.6 Arial,sans-serif;color:#555">${nl(b.text)}</div>` : ""}</td></tr>` : "";
  if (b.type === "button") return b.buttonText ? `<tr><td align="${al}" style="${pad};text-align:${al}">${button(plain(b.buttonText), b.url, accent).replace('align="center"', `align="${al}"`).replace("margin:22px auto 4px", al === "left" ? "margin:0" : "margin:0 auto")}</td></tr>` : "";
  if (b.type === "divider") return `<tr><td style="padding:10px 28px"><div style="border-top:1px solid #dddddd;height:1px;line-height:1px;font-size:1px">&nbsp;</div></td></tr>`;
  if (b.type === "spacer") { const h = { s: 12, m: 28, l: 52 }[b.height] || 28; return `<tr><td style="height:${h}px;line-height:${h}px;font-size:1px">&nbsp;</td></tr>`; }
  if (b.type === "video") return b.image ? `<tr><td align="center" style="padding:14px 28px;text-align:center"><a href="${safeUrl(b.url)}" target="_blank" style="text-decoration:none;color:inherit;display:block"><img src="${safeUrl(b.image)}" alt="${esc(plain(b.alt))}" width="540" style="display:block;width:100%;max-width:100%;height:auto;border:0;border-radius:10px"><span style="display:inline-block;margin-top:10px;background:${accent};color:#ffffff;border-radius:999px;padding:9px 20px;font:700 14px Arial,sans-serif">&#9654; ${esc(plain(b.alt) || "Watch the video")}</span></a></td></tr>` : "";
  if (b.type === "social") return `<tr><td style="padding:10px 28px">${b.__social || ""}</td></tr>`;
  return "";
};
/** splits the body markup into its top-level <tr> rows and puts the extra rows (images, blocks, theme bar) between them */
function insertRows(html, extra, preview) {
  if (!extra.length && !preview) return html;
  const a = html.indexOf("<!--cms-body-->"), b = html.indexOf("<!--/cms-body-->");
  if (a < 0 || b < a) return html;
  const body = html.slice(a + 15, b), rows = [], re = /<(\/?)tr\b[^>]*>/gi;
  let depth = 0, start = -1, m;
  while ((m = re.exec(body))) {
    if (!m[1]) { if (depth++ === 0) start = m.index; } else if (--depth === 0 && start >= 0) { rows.push(body.slice(start, m.index + m[0].length)); start = -1; }
  }
  const slots = Array.from({ length: rows.length + 1 }, () => []);
  for (const e of extra) { const at = e.position === "top" ? 0 : e.position === "bottom" ? rows.length : Math.min(Math.max(Number(e.position) || rows.length, 0), rows.length); slots[at].push(e.html); }
  const tag = (r) => (preview ? r.replace(/^<tr\b/i, "<tr data-cms-row") : r);
  return html.slice(0, a) + slots.map((sl, k) => sl.join("") + (rows[k] ? tag(rows[k]) : "")).join("") + html.slice(b + 16);
}

/* ── merge tags: {{customer_name}} {{first_name}} {{restaurant_name}} {{coupon_code}} {{email}} — filled per recipient ── */
const TAGS = [["customer_name", "Customer's full name"], ["first_name", "Customer's first name"], ["restaurant_name", "Your restaurant name"], ["coupon_code", "Your coupon code"], ["email", "Customer's email"]];
const sampleVars = (c) => ({ customer_name: "Alex Morgan", first_name: "Alex", restaurant_name: plain(c.brand), coupon_code: plain(c.couponCode) || "WELCOME10", email: "alex@example.com" });
function mergeTags(str, vars) {
  const v = { ...vars, name: vars.first_name };
  return String(str).replace(/\{\{\s*([a-z_]+)\s*\}\}/gi, (m, k) => (Object.prototype.hasOwnProperty.call(v, k.toLowerCase()) ? esc(v[k.toLowerCase()] || "") : m));
}

/* ── dark themes: flips light backgrounds / dark text to their dark counterparts, keeps brand colours ── */
function hsl(hex) {
  let h = hex.replace("#", ""); if (h.length === 3) h = h.split("").map((x) => x + x).join("");
  const r = parseInt(h.slice(0, 2), 16) / 255, g = parseInt(h.slice(2, 4), 16) / 255, b = parseInt(h.slice(4, 6), 16) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  let hh = 0, ss = 0;
  if (d) { ss = d / (1 - Math.abs(2 * l - 1)); hh = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; hh *= 60; }
  return [hh, ss, l];
}
function toHex(h, s, l) {
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return "#" + [r, g, b].map((v) => Math.round((v + m) * 255).toString(16).padStart(2, "0")).join("");
}
function darkColor(hex, prop) {
  const [h, s, l] = hsl(hex), isText = prop === "color", isBorder = /^border/.test(prop);
  if (isText) { if (l >= 0.9 && s < 0.2) return hex; if (s < 0.3) return toHex(h, s, 0.55 + (1 - l) * 0.45); return toHex(h, s, Math.max(l, 0.62)); }
  if (isBorder) return s < 0.3 && l > 0.6 ? toHex(h, s, 0.24) : hex;
  if (l > 0.78) return toHex(h, s * 0.55, 0.08 + (1 - l) * 0.6); // light surface → dark surface
  return hex;
}
function applyDark(html) {
  html = html.replace(/\b(bgcolor|color)="(#[0-9a-f]{3}|#[0-9a-f]{6})"/gi, (m, a, hx) => `${a}="${darkColor(hx, a.toLowerCase() === "bgcolor" ? "background" : "color")}"`);
  return html.replace(/(style="[^"]*")/gi, (attr) => attr.replace(/(background(?:-color)?|color|border(?:-[a-z]+)?)\s*:\s*([^;"]*)/gi, (m, prop, val) => `${prop}:${val.replace(/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b/gi, (hx) => darkColor(hx, prop.toLowerCase()))}`));
}
const byId = Object.fromEntries(templates.map((t) => [t.id, t]));

const PREVIEW_JS = `(function(){function q(p){return document.querySelectorAll('[data-f="'+p+'"],[data-img="'+p+'"]')}
document.addEventListener('click',function(e){if(e.target.closest('[data-cms-ui]'))return;var f=e.target.closest('[data-f]')||e.target.closest('[data-img]');e.preventDefault();if(f)parent.postMessage({cmsSelect:f.getAttribute('data-f')||f.getAttribute('data-img')},'*')},true);
window.addEventListener('message',function(e){var d=e.data||{};
if(d.cmsHighlight!==undefined){document.querySelectorAll('.cms-sel').forEach(function(n){n.classList.remove('cms-sel')});if(d.cmsHighlight)q(d.cmsHighlight).forEach(function(n,i){n.classList.add('cms-sel');if(i===0&&d.scroll)n.scrollIntoView({block:'center',behavior:'smooth'})})}
if(d.cmsPatch){q(d.cmsPatch.path).forEach(function(n){var c=d.cmsPatch;if(c.text!==undefined){n.textContent='';String(c.text).split('\\n').forEach(function(l,i){if(i)n.appendChild(document.createElement('br'));n.appendChild(document.createTextNode(l))})}if(c.color!==undefined)n.style.color=c.color;if(c.font!==undefined)n.style.fontFamily=c.font})}});
var t;window.addEventListener('scroll',function(){clearTimeout(t);t=setTimeout(function(){parent.postMessage({cmsScroll:window.scrollY},'*')},120)});
parent.postMessage({cmsReady:1},'*')})();`;
const PREVIEW_CSS = "[data-f]{cursor:pointer;outline:2px solid transparent;outline-offset:2px;border-radius:3px;transition:outline-color .15s}[data-f]:hover{outline-color:#a5b4fc}.cms-sel{outline:2px solid #6366f1!important;background:rgba(99,102,241,.1)}";

/** wraps every editable text (not subject / preheader / links / images / colours) in private markers */
function wrapContent(tpl, content, markImages) {
  const walk = (fields, src, base) => {
    const out = {};
    for (const f of fields) {
      const v = src ? src[f.key] : undefined, p = base ? `${base}.${f.key}` : f.key;
      if (f.type === "list") out[f.key] = (Array.isArray(v) ? v : []).map((it, i) => walk(f.items, it, `${p}.${i}`));
      else if (f.type === "image") out[f.key] = markImages && typeof v === "string" && v ? `${v}\u0006${p}` : v;
      else out[f.key] = (f.type === "text" || f.type === "textarea") && f.key !== "subject" && f.key !== "preheader" && typeof v === "string" && v !== "" ? `\u0001${p}\u0002${v}\u0003` : v;
    }
    return out;
  };
  return walk(tpl.schema, content, "");
}

/** elements the owner deleted (empty text) leave nothing behind: empty headings, paragraphs and blocks are dropped (spacers with a height are kept) */
const EMPTY_EL = /<(h[1-6]|p|div|span|td|tr)\b([^>]*)>\s*<\/\1>/g;
const pruneEmpty = (html) => { for (let i = 0; i < 4; i++) { const n = html.replace(EMPTY_EL, (m, tag, attrs) => (/height|width|bgcolor|background/i.test(attrs) || (tag === "td" && /\S/.test(attrs) && /padding:0/.test(attrs)) ? m : "")); if (n === html) break; html = n; } return html; };

/** the finished HTML e-mail. preview=true adds the click-to-select layer used by the editor; exports get plain inline styles only. */
function renderEmail(tpl, content, { preview = false, scroll = 0 } = {}) {
  const clean_ = clean(tpl, content || tpl.defaults);
  MARK_IMAGES = !!preview;
  const wrapped = wrapContent(tpl, clean_, preview);
  const th = themeById[clean_.theme] || THEMES[0];
  const socialHtml = socialRow(wrapped.social);
  const extra = [];
  if (th.bar) extra.push({ position: "top", html: `<tr><td style="height:6px;line-height:6px;font-size:1px;background:${th.bar}">&nbsp;</td></tr>` });
  for (const b of wrapped.blocks || []) { const h = blockRow({ ...b, __social: socialHtml }, color(clean_.accent, "#c0392b")); if (h) extra.push({ position: b.position, html: h }); }
  (wrapped.images || []).forEach((i, idx) => { if (i && i.src && String(i.src).split("\u0006")[0].trim()) extra.push({ position: i.position, html: imageRow(i, idx, preview) }); });
  const html = pruneEmpty(insertRows(tpl.render(wrapped), extra, preview)).replace(/<!--\/?cms-body-->/g, "").replace("<!--cms-social-->", socialHtml);
  const inline = (p) => { const v = clean_.styles[p]; return v ? ` style="${v.color ? `color:${v.color};` : ""}${v.font ? `font-family:${fontById[v.font].stack};` : ""}"` : ""; };
  let out = html.replace(/<[^<>]*>/g, (tag) => tag.replace(TOK, "$2")).replace(TOK, (_, p, t, off, str) => {
    let inner = preview ? `<span data-f="${p}"${inline(p)}>${t}</span>` : (clean_.styles[p] ? `<span${inline(p)}>${t}</span>` : t);
    const L = clean_.links[p];
    const before = str.slice(0, off), inAnchor = before.lastIndexOf("<a ") > before.lastIndexOf("</a>");
    if (L && !inAnchor) inner = `<a href="${esc(L.url)}" target="_blank" style="color:inherit;text-decoration:${L.block ? "none" : "underline"};${L.block ? "display:block;" : ""}">${inner}</a>`;
    return inner;
  });
  if (th.dark) out = applyDark(out);
  if (preview) out = mergeTags(out, sampleVars(clean_));
  if (preview) out = out.replace("</head>", `<style>${PREVIEW_CSS}${LIST_CSS}${layers.LAYER_EDIT_CSS}</style></head>`).replace("</body>", `<script>${layers.LAYER_JS}</script>${scroll ? `<script>window.scrollTo(0,${Number(scroll) || 0});</script>` : ""}<script>window.__CMS_LISTS=${JSON.stringify(listMap(tpl.schema, false))}</script><script>${LIST_JS}</script><script>${PREVIEW_JS}</script></body>`);
  return out;
}
const meta = (t) => ({ id: t.id, name: t.name, category: t.category, description: t.description, icon: t.icon, accent: t.defaults.accent });

/** Strips unknown keys / clips lengths so only schema fields are stored. */
function clean(tpl, content) {
  const walk = (schema, src) => {
    const out = {};
    for (const f of schema) {
      const v = src ? src[f.key] : undefined;
      if (f.type === "list") out[f.key] = (Array.isArray(v) ? v : []).slice(0, f.max || 10).map((it) => walk(f.items, it));
      else if (f.type === "range") out[f.key] = String(layers.num(v == null || v === "" ? f.def : v, f.min, f.max, f.def));
      else if (f.type === "select") out[f.key] = (f.options || []).some((o) => o.value === String(v)) ? String(v) : (f.def || f.options[0].value);
      else out[f.key] = String(v == null ? (f.def || "") : v).replace(/[\u0000-\u0008\u000b-\u001f]/g, "").slice(0, f.type === "textarea" ? (f.max || 600) : (f.max || 300));
    }
    return out;
  };
  if (content && Array.isArray(content.images)) content = { ...content, images: content.images.map((i) => (i && i.width === undefined && IMG_SIZES[i.size] ? { ...i, width: IMG_SIZES[i.size] } : i)) }; // older saves used a size preset
  return { ...walk(tpl.schema, content || {}), styles: cleanStyles(content && content.styles), links: cleanLinks(content && content.links) };
}

module.exports = { templates, byId, meta, clean, esc, renderEmail, FONTS, THEMES, TAGS, mergeTags, sampleVars, SOCIALS };
