/**
 * emailDesignsC.js — bespoke designs for five templates, each with its own layout, palette, typography and UX:
 *   order-receipt      thermal till receipt (torn paper, monospace, barcode, 4-step tracker)      light   · minimal
 *   chefs-special      magazine feature (full-bleed photo, giant headline, drop cap, sidebar)       ultra   · balanced
 *   newsletter         newspaper front page (masthead, rules, true columns, "in brief")             premium · minimal
 *   festival-greeting  ornate festive card (arched photo frame, gold on maroon, twinkling lights)  ultra   · rich
 *   catering-packages  pricing tiers (photo hero, trust strip, raised middle plan, steps)         premium · balanced
 * Every existing schema key / default is kept (saved e-mails still render); new fields are appended.
 * Text values are only passed through esc()/nl() so click-to-edit markers survive.
 */
module.exports = function designs(targets, M, H) {
  const { F, esc, nl, color, safeUrl, LAYOUTS } = H;
  const { band, reel, photo, cta, eyebrow, title, text, rule, rgba, has, UN, MX, MXP, IMG, VID, SANS, SERIF, wrap } = M;
  const get = (id) => targets.find((t) => t.id === id);
  const design = (f) => ({ ...f, group: "design" });
  const MOTIONS = [{ value: "minimal", label: "Minimal — soft fade only" }, { value: "balanced", label: "Balanced — reveals, zoom, pulse" }, { value: "rich", label: "Rich — everything moves" }];
  const motionField = (def) => design({ key: "motion", label: "Animation", type: "select", options: MOTIONS, def });
  const lvlOf = (c) => (c.motion === "minimal" || c.motion === "rich" ? c.motion : "balanced");
  const css = (html, s) => html.replace("</head>", `<style>${s}</style></head>`);
  const MONO = "'Courier New',Courier,monospace";
  const up = (lvl, n) => (lvl === "minimal" ? "" : lvl === "rich" ? ["fx-up", "fx-up2", "fx-up3", "fx-up4"][n % 4] : "fx-up");
  /** schema lines → "✓ line<br>✓ line" inside ONE element (markers span only plain text + <br>/<span>, never block tags) */
  const ticks = (v, col) => String(v || "").split("\n").map((l) => `<span style="color:${col};font-weight:700">&#10003;</span>&nbsp;${esc(l)}`).join("<br>");
  const enhance = (t, tier, mo, fields, defaults) => {
    t.description = `${t.description} ${tier} · ${mo} motion.`;
    t.schema = [...t.schema, ...fields];
    t.defaults = { ...t.defaults, ...defaults };
  };

  /* ══ 1. ORDER RECEIPT — thermal till slip ═══════════════════════ */
  const DESK = "#d6d6d2", PAPER = "#fffef9", INK = "#1b1b19";
  const zig = (edge) => edge === "top"
    ? `background-color:${PAPER};background-image:linear-gradient(135deg,${DESK} 25%,transparent 25%),linear-gradient(225deg,${DESK} 25%,transparent 25%);background-position:-5px 0;background-size:10px 10px;`
    : `background-color:${PAPER};background-image:linear-gradient(45deg,${DESK} 25%,transparent 25%),linear-gradient(315deg,${DESK} 25%,transparent 25%);background-position:-5px 0;background-size:10px 10px;`;
  LAYOUTS.thermal = () => ({ page: DESK, width: 400, font: MONO, card: `background:${PAPER};border-radius:0;box-shadow:0 14px 34px rgba(0,0,0,.22)`,
    head: `<tr><td style="height:10px;line-height:10px;font-size:0;${zig("top")}">&nbsp;</td></tr><tr><td align="center" style="background:${PAPER};padding:20px 24px 6px">@@HEAD@@<div style="margin-top:8px;font:11px ${MONO};letter-spacing:5px;color:#8a8a84">* * * * * * * * *</div></td></tr>`, headColor: INK,
    foot: { bg: DESK, text: "#6e6e68", strong: "#3a3a36", link: "#3a3a36", align: "center" } });
  const receipt = get("order-receipt");
  if (receipt) {
    enhance(receipt, "Light", "minimal", [
      motionField("minimal"),
      design({ key: "trackStep", label: "Order status (current step)", type: "select", options: [1, 2, 3, 4].map((n) => ({ value: String(n), label: `Step ${n}` })), def: "3" }),
      design(F.list("track", "Status steps (4)", [F.text("label", "Step")], { max: 4, itemLabel: "label" })),
      design(F.image("heroImage", "Dish photo (printed in black & white where supported)")), design(F.text("photoCaption", "Photo caption", { max: 80 })),
      design(F.text("stamp", "Stamp text", { max: 20 })), design(F.text("thanks", "Thank-you line", { max: 80 })),
    ], { accent: "#e0431f", motion: "minimal", trackStep: "3", track: [{ label: "Received" }, { label: "Cooking" }, { label: "On the way" }, { label: "Delivered" }], heroImage: UN(IMG.feast, 800), photoCaption: "Tonight's order, packed hot", stamp: "PAID", thanks: "*** THANK YOU ***" });
    receipt.defaults.accent = "#e0431f";
    receipt.render = function render(c) {
      const a = color(c.accent, "#e0431f"), lvl = lvlOf(c), dot = "border-bottom:1px dotted #9b9b94";
      const R = (inner, pad = "0 24px", extra = "") => `<tr><td style="background:${PAPER};padding:${pad};text-align:left;${extra}">${inner}</td></tr>`;
      const kv = (k, v) => v ? `<tr><td style="padding:3px 0;font:11px ${MONO};letter-spacing:2px;text-transform:uppercase;color:#8a8a84;width:70px">${k}</td><td style="padding:3px 0;font:13px ${MONO};color:${INK};${wrap}">${esc(v)}</td></tr>` : "";
      const items = (c.items || []).filter((i) => i && (i.name || i.price)).map((i, n) => `<tr class="${up(lvl, n)}"><td valign="top" style="padding:8px 8px 8px 0;${dot};font:700 13px ${MONO};color:${INK};width:28px">${esc(i.qty)}x</td><td valign="top" style="padding:8px 0;${dot};font:13px ${MONO};color:${INK};${wrap}">${esc(i.name)}</td><td valign="top" align="right" style="padding:8px 0 8px 8px;${dot};font:13px ${MONO};color:${INK};white-space:nowrap">${esc(i.price)}</td></tr>`).join("");
      const tot = (k, v, big) => v ? `<tr><td style="padding:${big ? "10px 0 4px" : "3px 0"};font:${big ? 800 : 400} ${big ? 19 : 12.5}px ${MONO};letter-spacing:${big ? 2 : 1}px;text-transform:uppercase;color:${INK}">${k}</td><td align="right" style="padding:${big ? "10px 0 4px" : "3px 0"};font:${big ? 800 : 400} ${big ? 22 : 12.5}px ${MONO};color:${INK}">${esc(v)}</td></tr>` : "";
      const steps = (c.track || []).filter((s) => s && s.label).slice(0, 4), cur = Math.min(Math.max(parseInt(c.trackStep, 10) || 1, 1), Math.max(steps.length, 1));
      const track = steps.length ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${steps.map((s, i) => {
        const done = i + 1 <= cur, now = i + 1 === cur, col = done ? a : "#c9c9c2", lcol = (i + 1) < cur ? a : "#c9c9c2";
        const left = i === 0 ? "" : `border-bottom:2px ${(i) < cur ? "solid" : "dashed"} ${i < cur ? a : "#c9c9c2"}`, right = i === steps.length - 1 ? "" : `border-bottom:2px ${(i + 1) < cur ? "solid" : "dashed"} ${lcol}`;
        return `<td width="${Math.floor(100 / steps.length)}%" align="center" valign="top"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td width="50%" style="height:7px;font-size:0;line-height:7px;${left}">&nbsp;</td><td><div class="${now && lvl !== "minimal" ? "fx-pulse" : ""}" style="width:14px;height:14px;border-radius:50%;background:${done ? a : "#fffef9"};border:2px solid ${col};margin:0 auto;font-size:0;line-height:0">&nbsp;</div></td><td width="50%" style="height:7px;font-size:0;line-height:7px;${right}">&nbsp;</td></tr></table><div style="margin-top:7px;font:${now ? 700 : 400} 10.5px/1.3 ${MONO};letter-spacing:.5px;text-transform:uppercase;color:${done ? INK : "#9b9b94"};${wrap}">${esc(s.label)}</div></td>`;
      }).join("")}</tr></table>` : "";
      const bars = [2, 1, 3, 1, 1, 2, 3, 1, 2, 2, 1, 3, 1, 2, 1, 1, 3, 2, 1, 2, 3, 1, 1, 2, 1, 3, 2, 1, 1, 2, 3, 1, 2, 1, 3, 1, 1, 2, 2, 1].map((w, i) => `<span style="display:inline-block;width:${w}px;height:38px;background:${i % 2 ? PAPER : INK}"></span>`).join("");
      const photoBlock = has(c.heroImage) ? R(`<div style="overflow:hidden;line-height:0;font-size:0;border:1px solid #bdbdb5"><img src="${safeUrl(c.heroImage)}" alt="" width="352" style="display:block;width:100%;height:120px;object-fit:cover;border:0;filter:grayscale(1) contrast(1.15)"></div>${c.photoCaption ? `<div style="margin-top:6px;font:italic 11px ${MONO};color:#8a8a84;text-align:center;${wrap}">${esc(c.photoCaption)}</div>` : ""}`, "14px 24px 4px") : "";
      const body =
        R(`<div class="${up(lvl, 0)}" style="font:800 16px/1.3 ${MONO};letter-spacing:2px;text-transform:uppercase;color:${INK};text-align:center;${wrap}">${esc(c.headline)}</div>${c.thanks ? `<div style="margin-top:6px;font:11px ${MONO};letter-spacing:3px;color:#8a8a84;text-align:center;${wrap}">${esc(c.thanks)}</div>` : ""}`, "10px 24px 8px")
        + R(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:2px dashed ${INK};border-bottom:2px dashed ${INK}"><tr><td style="padding:10px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${kv("Order", c.orderNo)}${kv("Date", c.date)}${kv("Guest", c.customer)}</table></td></tr></table>`, "6px 24px 4px")
        + photoBlock
        + R(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${items}</table>`, "10px 24px 0")
        + R(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:2px dashed ${INK};margin-top:8px"><tr><td><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${tot("Subtotal", c.subtotal)}${tot("Tax", c.tax)}${tot("Total", c.total, true)}</table></td></tr></table>`, "0 24px")
        + R(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="font:12px ${MONO};color:#6e6e68;${wrap}">${esc(c.payment)}</td><td align="right">${c.stamp ? `<span style="display:inline-block;border:2px solid ${a};color:${a};padding:3px 12px;font:800 14px ${MONO};letter-spacing:4px;transform:rotate(-5deg)">${esc(c.stamp)}</span>` : ""}</td></tr></table>`, "8px 24px 4px")
        + (track ? R(`<div style="border-top:2px dashed ${INK};padding-top:16px">${track}</div>`, "14px 24px 6px") : "")
        + R(`<div style="font:13px/1.6 ${MONO};color:#4a4a45;text-align:center;${wrap}">${esc(c.message)}</div>${c.ctaText ? `<table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:14px auto 0"><tr><td style="background:${INK};border-radius:0"><a href="${safeUrl(c.ctaLink)}" style="display:inline-block;padding:12px 28px;color:#ffffff;font:700 13px ${MONO};letter-spacing:3px;text-transform:uppercase;text-decoration:none">${esc(c.ctaText)}</a></td></tr></table>` : ""}`, "10px 24px 8px", "text-align:center")
        + R(`<div style="font-size:0;line-height:0;text-align:center;white-space:nowrap;overflow:hidden">${bars}</div><div style="margin-top:6px;font:11px ${MONO};letter-spacing:6px;color:#6e6e68;text-align:center;${wrap}">${esc(c.orderNo)}</div>`, "16px 24px 22px", "text-align:center")
        + `<tr><td style="height:10px;line-height:10px;font-size:0;${zig("bottom")}">&nbsp;</td></tr>`;
      let html = H.shell(c, body, "thermal").replace("font:700 24px Georgia,serif", `font:800 20px ${MONO};text-transform:uppercase;letter-spacing:4px`);
      return lvl === "minimal" ? html : M.withFx(html, a);
    };
  }

  /* ══ 2. CHEF'S SPECIAL — magazine feature ═══════════════════════ */
  const VERM = "#e0401a", IVORY = "#f4efe6", NOIR = "#0e0e0e";
  LAYOUTS.mag = (a) => ({ page: "#1a1a1a", width: 640, font: SERIF, card: `background:${IVORY};border-radius:0`,
    head: `<tr><td style="background:${NOIR};padding:16px 28px;border-bottom:4px solid ${a};text-align:left">@@HEAD@@</td></tr>`, headColor: IVORY,
    foot: { bg: NOIR, text: "#8d8a82", strong: IVORY, link: a, align: "left" } });
  const chef = get("chefs-special");
  if (chef) {
    enhance(chef, "Ultra-premium", "balanced", [
      motionField("balanced"),
      design(F.url("heroVideo", "Video (MP4 link — plays in Apple Mail / iOS Mail)")), design(F.image("heroPoster", "Video poster photo")), design(F.text("videoKicker", "Video small heading", { max: 50 })), design(F.text("videoCaption", "Video caption", { max: 120 })),
      F.text("notesTitle", "Tasting notes heading", { max: 40 }), F.text("availableLabel", "Availability label", { max: 30 }),
      F.area("quote", "Pull quote", { max: 200 }), F.text("quoteBy", "Quote by", { max: 60 }),
      design(F.list("gallery", "Photo pair", [F.image("image", "Photo"), F.text("caption", "Caption")], { max: 2, itemLabel: "caption" })),
    ], { accent: VERM, motion: "balanced", heroImage: UN(IMG.steak, 1400), heroVideo: MX(VID.kitchen), heroPoster: MXP(VID.kitchen), videoKicker: "Behind the dish", videoCaption: "Fire, butter and ten patient minutes.", notesTitle: "Tasting notes", availableLabel: "Available",
      quote: "Rich, smoky and utterly unforgettable — the dish we'll be known for.", quoteBy: "Head Chef", gallery: [{ image: UN(IMG.grill, 700), caption: "The sear" }, { image: UN(IMG.dessert, 700), caption: "The finish" }] });
    chef.defaults.accent = VERM;
    chef.render = function render(c) {
      const a = color(c.accent, VERM), lvl = lvlOf(c), zoom = lvl !== "minimal";
      const k = (n) => up(lvl, n);
      const heroInner = `<div class="${k(0)}"><span style="display:inline-block;background:${a};color:#fff;font:700 11px ${SANS};letter-spacing:4px;text-transform:uppercase;padding:6px 12px;${wrap}">${esc(c.kicker)}</span></div><div class="${k(1)} h1big" style="margin:14px 0 0;font:italic 700 58px/1.02 ${SERIF};color:#ffffff;letter-spacing:-1px;${wrap}">${esc(c.dish)}</div><div class="${k(2)}" style="margin-top:12px;font:400 30px ${SERIF};color:${a};text-shadow:0 1px 8px rgba(0,0,0,.5)">${esc(c.price)}</div>`;
      const hero = band({ src: c.heroImage, solid: NOIR, top: rgba(NOIR, 0.1), mid: rgba(NOIR, 0.18), bot: rgba(NOIR, 0.88), pad: "230px 30px 34px", align: "left", inner: heroInner, h: 480 });
      const caption = (c.videoKicker || c.videoCaption) ? `${eyebrow(c.videoKicker, a)}${text(c.videoCaption, "#5b564c", 15, `font-family:${SERIF};font-style:italic;`)}` : "";
      const video = reel({ video: c.heroVideo, poster: c.heroPoster, solid: IVORY, h: 300, caption });
      const notes = (c.notes || []).filter((n) => n && n.text).map((n, i) => `<tr><td valign="top" style="padding:9px 0;border-top:1px solid #cfc7b6;width:30px;font:italic 700 18px ${SERIF};color:${a}">${String(i + 1).padStart(2, "0")}</td><td style="padding:9px 0;border-top:1px solid #cfc7b6;font:400 15px ${SERIF};color:${NOIR};${wrap}">${esc(n.text)}</td></tr>`).join("");
      const side = `<div style="font:700 11px ${SANS};letter-spacing:3px;text-transform:uppercase;color:${a};${wrap}">${esc(c.notesTitle)}</div><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:10px">${notes}</table><div style="margin-top:18px;border-top:3px solid ${NOIR};padding-top:10px"><div style="font:700 10px ${SANS};letter-spacing:3px;text-transform:uppercase;color:#7a7568;${wrap}">${esc(c.availableLabel)}</div><div style="margin-top:4px;font:italic 15px/1.5 ${SERIF};color:${NOIR};${wrap}">${esc(c.available)}</div></div>`;
      const article = `<tr><td style="padding:34px 28px 10px;background:${IVORY}"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td class="mg-col" width="34%" valign="top" style="padding-right:22px;border-right:1px solid #cfc7b6">${side}</td><td class="mg-col" width="66%" valign="top" style="padding-left:22px"><p class="mg-drop ${k(2)}" style="margin:0;font:400 17px/1.8 ${SERIF};color:#2b2923;text-align:left;${wrap}">${nl(c.story)}</p></td></tr></table></td></tr>`;
      const quote = c.quote ? `<tr><td style="background:${NOIR};padding:46px 40px;text-align:center"><div style="font:400 64px/0.5 ${SERIF};color:${a}">&ldquo;</div><div class="${k(0)}" style="margin-top:6px;font:italic 400 27px/1.4 ${SERIF};color:${IVORY};${wrap}">${esc(c.quote)}</div>${c.quoteBy ? `<div style="margin-top:14px;font:700 11px ${SANS};letter-spacing:4px;text-transform:uppercase;color:${a};${wrap}">${esc(c.quoteBy)}</div>` : ""}</td></tr>` : "";
      const pair = (c.gallery || []).filter((g) => g && has(g.image));
      const gal = pair.length ? `<tr><td style="background:${IVORY};padding:30px 22px 6px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${pair.map((g, i) => `<td class="mg-col" width="${Math.floor(100 / pair.length)}%" valign="top" style="padding:0 ${i < pair.length - 1 ? 6 : 0}px 0 ${i ? 6 : 0}px">${photo(g.image, i ? 220 : 280, 0, zoom)}<div style="padding:7px 0 0;font:italic 13px ${SERIF};color:#5b564c;${wrap}">${esc(g.caption)}</div></td>`).join("")}</tr></table></td></tr>` : "";
      const end = `<tr><td style="background:${IVORY};padding:26px 28px 40px;text-align:left">${cta(c.ctaText, c.ctaLink, a, "#ffffff", 0, "", lvl === "minimal" ? "" : "fx-pulse").replace("margin:26px auto 0", "margin:0")}</td></tr>`;
      const style = `.mg-drop:first-letter{float:left;font:700 76px/0.8 ${SERIF};color:${a};padding:8px 12px 0 0}@media (max-width:480px){.mg-col{display:block!important;width:100%!important;border:0!important;padding:0 0 18px!important}.h1big{font-size:42px!important}}`;
      return M.withFx(css(H.shell(c, hero + video + article + quote + gal + end, "mag"), style), a);
    };
  }

  /* ══ 3. NEWSLETTER — newspaper front page ═══════════════════════ */
  const NI = "#161616", NP = "#fbfaf6", NR = "#cfc9ba";
  LAYOUTS.gazette = () => ({ page: "#e7e4dc", width: 640, font: SERIF, card: `background:${NP};border:1px solid ${NR};border-radius:0`,
    head: `<tr><td align="center" style="background:${NP};padding:22px 28px 10px"><div style="font:italic 12px ${SERIF};color:#7a756a;letter-spacing:2px">&mdash;&nbsp;&nbsp;The Kitchen Table Gazette&nbsp;&nbsp;&mdash;</div><div style="margin-top:8px">@@HEAD@@</div></td></tr>`, headColor: NI,
    foot: { bg: "#efece3", text: "#7a756a", strong: NI, link: NI, align: "center" } });
  const news = get("newsletter");
  if (news) {
    enhance(news, "Premium", "minimal", [
      motionField("minimal"),
      F.text("byline", "Byline", { max: 80 }), design(F.text("caption", "Top photo caption", { max: 100 })),
      F.text("briefTitle", "'In brief' heading", { max: 40 }), F.list("brief", "In brief (short items)", [F.text("text", "Item")], { max: 6, itemLabel: "text" }),
    ], { accent: "#b91c1c", motion: "minimal", heroImage: UN(IMG.rest, 900), byline: "By the Kitchen Table desk", caption: "Slow-cooked comfort, fresh from the pass.", briefTitle: "In brief",
      brief: [{ text: "Sunday brunch now starts at 10 AM." }, { text: "New loyalty tiers launch on the 15th." }, { text: "Kids eat free every Wednesday." }, { text: "Gift cards are back in stock." }] });
    news.defaults.stories = news.defaults.stories.map((s, i) => ({ ...s, image: UN([IMG.pasta, IMG.salad, IMG.terrace][i % 3], 500) }));
    news.render = function render(c) {
      const a = color(c.accent, "#b91c1c"), lvl = lvlOf(c), anim = lvl !== "minimal";
      const rl = `font-size:0;line-height:0`;
      const issue = `<tr><td style="background:${NP};padding:0 28px"><div style="border-top:3px solid ${NI};border-bottom:1px solid ${NI};padding:7px 0;text-align:center;font:700 11px ${SANS};letter-spacing:4px;text-transform:uppercase;color:${NI};${wrap}">${esc(c.issue)}</div></td></tr>`;
      const lead = `<tr><td style="background:${NP};padding:26px 28px 6px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td class="gz-col" width="58%" valign="top" style="padding-right:20px;text-align:left"><div style="font:700 10px ${SANS};letter-spacing:3px;text-transform:uppercase;color:${a}">&#9679;&nbsp;Top story</div><h1 class="${anim ? "fx-up" : ""}" style="margin:8px 0 8px;font:700 34px/1.1 ${SERIF};color:${NI};letter-spacing:-.5px;${wrap}">${esc(c.headline)}</h1><div style="font:italic 13px ${SERIF};color:#7a756a;${wrap}">${esc(c.byline)}</div><div style="height:1px;background:${NR};margin:12px 0;${rl}">&nbsp;</div><p style="margin:0;font:400 16px/1.75 ${SERIF};color:#3a3832;${wrap}">${nl(c.intro)}</p><div style="margin-top:12px"><a href="${safeUrl(c.readLink)}" style="font:700 13px ${SANS};color:${a};text-decoration:none;border-bottom:2px solid ${a}">${esc(c.readMore)}</a></div></td><td class="gz-col" width="42%" valign="top">${has(c.heroImage) ? `${photo(c.heroImage, 290, 0, anim)}${c.caption ? `<div style="margin-top:6px;font:italic 12px/1.4 ${SERIF};color:#7a756a;text-align:left;${wrap}">${esc(c.caption)}</div>` : ""}` : ""}</td></tr></table></td></tr>`;
      const sts = (c.stories || []).filter((s) => s && (s.title || s.text)), per = sts.length === 4 ? 2 : Math.max(Math.min(sts.length, 3), 1);
      const col = (s, i, n) => `<td class="gz-col" width="${Math.floor(100 / per)}%" valign="top" style="padding:0 ${n % per === per - 1 ? 0 : 14}px 0 ${n % per === 0 ? 0 : 14}px;${n % per ? `border-left:1px solid ${NR};` : ""}text-align:left"><div style="font:italic 700 30px/1 ${SERIF};color:${a}">${String(n + 1).padStart(2, "0")}</div>${has(s.image) ? `<div style="margin-top:8px">${photo(s.image, 110, 0, anim)}</div>` : ""}<a href="${safeUrl(s.link)}" style="display:block;margin-top:8px;font:700 17px/1.25 ${SERIF};color:${NI};text-decoration:none;${wrap}">${esc(s.title)}</a><div style="margin-top:5px;font:14px/1.65 ${SERIF};color:#4a463d;${wrap}">${esc(s.text)}</div></td>`;
      let more = sts.length ? `<tr><td style="background:${NP};padding:14px 28px 4px"><div style="border-top:1px solid ${NI};border-bottom:3px solid ${NI};height:3px;${rl}">&nbsp;</div></td></tr>` : "";
      for (let i = 0; i < sts.length; i += per) more += `<tr><td style="background:${NP};padding:18px 28px 14px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${sts.slice(i, i + per).map((s, j) => col(s, j, i + j)).join("")}</tr></table></td></tr>`;
      const brief = (c.brief || []).filter((b) => b && b.text);
      const briefBlock = brief.length ? `<tr><td style="background:#efece3;padding:24px 28px;border-top:1px solid ${NR}"><div style="text-align:center;font:700 12px ${SANS};letter-spacing:5px;text-transform:uppercase;color:${NI};${wrap}">&#9830;&nbsp;${esc(c.briefTitle)}&nbsp;&#9830;</div><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:12px"><tr>${[0, 1].map((side) => `<td class="gz-col" width="50%" valign="top" style="padding:0 ${side ? 0 : 12}px 0 ${side ? 12 : 0}px;text-align:left">${brief.filter((_, i) => i % 2 === side).map((b) => `<div style="padding:8px 0;border-bottom:1px dotted #9b9585;font:14.5px/1.5 ${SERIF};color:${NI};${wrap}"><span style="color:${a};font-weight:700">&#9632;</span>&nbsp;${esc(b.text)}</div>`).join("")}</td>`).join("")}</tr></table></td></tr>` : "";
      const sign = `<tr><td style="background:${NP};padding:22px 28px 26px;text-align:center"><div style="font:400 18px ${SERIF};color:${a}">&#10086;</div><div style="margin-top:6px;font:italic 15px ${SERIF};color:#6b665b;${wrap}">${esc(c.sign)}</div></td></tr>`;
      let html = H.shell(c, issue + lead + more + briefBlock + sign, "gazette").replace("font:700 24px Georgia,serif", `font:700 46px/1 ${SERIF};letter-spacing:-1.5px`);
      html = css(html, `@media (max-width:480px){.gz-col{display:block!important;width:100%!important;border:0!important;padding:0 0 18px!important}}`);
      return anim ? M.withFx(html, a) : html;
    };
  }

  /* ══ 4. FESTIVAL GREETING — ornate gold on maroon ═══════════════ */
  const MAR = "#5a1122", DEEP = "#3b0a14";
  LAYOUTS.ornate = (a) => ({ page: "#24050c", width: 640, font: SERIF, card: `background:${MAR};background-image:linear-gradient(180deg,${DEEP} 0%,${MAR} 22%,${MAR} 78%,${DEEP} 100%);border:3px double ${a};border-radius:10px`,
    head: `<tr><td align="center" style="padding:24px 24px 4px"><div style="font:16px ${SERIF};letter-spacing:10px;color:${a}">&#10022; &#10023; &#10022; &#10023; &#10022;</div><div style="margin-top:10px">@@HEAD@@</div></td></tr>`, headColor: a,
    foot: { bg: DEEP, text: "#d9b8bd", strong: "#ffffff", link: a, align: "center" } });
  const fest = get("festival-greeting");
  if (fest) {
    enhance(fest, "Ultra-premium", "rich", [
      motionField("rich"),
      design(F.url("heroVideo", "Video (MP4 link — plays in Apple Mail / iOS Mail)")), design(F.image("heroPoster", "Video poster photo")), design(F.text("videoKicker", "Video small heading", { max: 50 })), design(F.text("videoCaption", "Video caption", { max: 120 })),
      design(F.image("offerBg", "Offer background photo")), design(F.text("lanterns", "Ornament emoji (repeat)", { max: 12 })),
    ], { accent: "#f2c14e", motion: "rich", heroImage: UN(IMG.feast, 900), heroVideo: MX(VID.room), heroPoster: MXP(VID.room), videoKicker: "Festive table", videoCaption: "Lights, laughter and a feast made for sharing.", offerBg: UN(IMG.sweet, 1200), lanterns: "🪔" });
    fest.render = function render(c) {
      const a = color(c.accent, "#f2c14e"), lvl = lvlOf(c), anim = lvl !== "minimal", rich = lvl === "rich";
      const orn = esc(c.lanterns || "🪔");
      const lamp = (n) => `<span class="${rich ? "fx-float" : ""}" style="display:inline-block;font-size:22px;margin:0 10px;${rich ? `animation-delay:${(n * 0.35).toFixed(2)}s` : ""}">${orn}</span>`;
      const star = (n) => `<span class="${rich ? "tw" : ""}" style="display:inline-block;color:${a};font-size:15px;margin:0 7px;${rich ? `animation-delay:${(n * 0.4).toFixed(1)}s` : ""}">&#10022;</span>`;
      const divider = `<div style="margin:6px 0">${star(0)}${star(1)}${lamp(0)}${lamp(1)}${lamp(2)}${star(2)}${star(3)}</div>`;
      const arch = has(c.heroImage) ? `<table role="presentation" width="340" align="center" cellpadding="0" cellspacing="0" style="width:100%;max-width:340px;margin:0 auto"><tr><td style="border:3px solid ${a};border-radius:200px 200px 10px 10px;overflow:hidden;line-height:0;font-size:0;box-shadow:0 0 30px ${rgba(a, 0.35)}"><img class="${anim ? "fx-zoom" : ""}" src="${safeUrl(c.heroImage)}" alt="" width="334" style="display:block;width:100%;height:360px;object-fit:cover;border:0"></td></tr></table>` : "";
      const top = `<tr><td align="center" style="padding:14px 28px 4px;text-align:center">${divider}<div class="${up(lvl, 0)}">${arch}</div></td></tr>`;
      const greet = `<tr><td align="center" style="padding:22px 36px 6px;text-align:center">${c.greeting ? `<div class="${rich ? "gl" : ""}" style="font:italic 400 50px/1.1 ${SERIF};color:${a};${wrap}">${esc(c.greeting)}</div>` : ""}${rule(a, 90)}<h2 class="${up(lvl, 1)}" style="margin:16px 0 0;font:400 28px/1.3 ${SERIF};color:#ffffff;${wrap}">${esc(c.headline)}</h2>${text(c.message, "#efd6da", 16, "max-width:470px;margin-left:auto;margin-right:auto;")}</td></tr>`;
      const caption = (c.videoKicker || c.videoCaption) ? `${eyebrow(c.videoKicker, a, "letter-spacing:5px;")}${text(c.videoCaption, "#efd6da", 15, `font-family:${SERIF};font-style:italic;`)}` : "";
      const video = reel({ video: c.heroVideo, poster: c.heroPoster, solid: MAR, h: 280, caption });
      const offerInner = `<div class="${up(lvl, 2)}" style="border:2px double ${a};border-radius:8px;padding:28px 22px;background:${rgba(DEEP, 0.7)}"><div style="font-size:26px">${orn}</div><div style="margin-top:6px;font:700 24px/1.25 ${SERIF};color:${a};${wrap}">${esc(c.offerTitle)}</div><div style="margin-top:8px;font:15px/1.7 ${SANS};color:#f3dde0;${wrap}">${esc(c.offerText)}</div>${cta(c.ctaText, c.ctaLink, a, DEEP, 4, "", anim ? "fx-pulse" : "")}</div>`;
      const offer = band({ src: c.offerBg, solid: DEEP, top: rgba(DEEP, 0.78), mid: rgba(DEEP, 0.7), bot: rgba(DEEP, 0.84), topFade: MAR, botFade: MAR, pad: "64px 26px", inner: offerInner });
      const bye = `<tr><td align="center" style="padding:20px 30px 30px;text-align:center"><div style="font:italic 18px ${SERIF};color:#f0d8dc;${wrap}">${esc(c.signoff)}</div><div style="margin-top:12px;font:14px ${SERIF};color:${a};letter-spacing:8px">&#10048; &#10048; &#10048;</div></td></tr>`;
      const style = `@keyframes tw{0%,100%{opacity:.3;transform:scale(.8)}50%{opacity:1;transform:scale(1.25)}}@keyframes gl{0%,100%{text-shadow:0 0 6px ${rgba(a, 0.25)}}50%{text-shadow:0 0 24px ${rgba(a, 0.95)}}}.tw{animation:tw 2.4s ease-in-out infinite}.gl{animation:gl 3s ease-in-out infinite}@media (prefers-reduced-motion:reduce){.tw,.gl{animation:none!important}}@media (max-width:480px){.gl{font-size:38px!important}}`;
      let html = H.shell(c, top + greet + video + offer + bye, "ornate").replace("font:700 24px Georgia,serif", `font:italic 400 30px Georgia,serif;letter-spacing:3px`);
      return M.withFx(css(html, style), a);
    };
  }

  /* ══ 5. CATERING PACKAGES — pricing tiers ═══════════════════════ */
  const NAVY = "#12203f", TEAL = "#14b8a6", SOFT = "#eef5f8";
  LAYOUTS.tiers = () => ({ page: "#e4ebf2", width: 640, font: SANS, card: "background:#ffffff;border-radius:14px", cardRadius: "14px",
    head: `<tr><td style="background:${NAVY};padding:20px 30px;border-bottom:3px solid ${TEAL};text-align:left">@@HEAD@@</td></tr>`, headColor: "#ffffff",
    foot: { bg: NAVY, text: "#9fb0cc", strong: "#ffffff", link: TEAL, align: "left" } });
  const cat = get("catering-packages");
  if (cat) {
    enhance(cat, "Premium", "balanced", [
      motionField("balanced"),
      F.text("packagesTitle", "Packages heading", { max: 60 }), F.text("popularLabel", "Featured plan badge", { max: 24 }),
      F.list("trust", "Trust strip (3)", [F.text("value", "Big number"), F.text("label", "Label")], { max: 3, itemLabel: "label" }),
      F.text("stepsTitle", "How-it-works heading", { max: 60 }), F.list("steps", "How it works", [F.text("title", "Step"), F.text("text", "Short text")], { max: 3, itemLabel: "title" }),
      F.text("quoteTitle", "Closing heading", { max: 80 }),
    ], { accent: TEAL, motion: "balanced", heroImage: UN(IMG.feast, 1400), packagesTitle: "Choose your package", popularLabel: "Most popular",
      trust: [{ value: "500+", label: "Events catered" }, { value: "4.8★", label: "Average rating" }, { value: "48 hrs", label: "Booking notice" }],
      stepsTitle: "How it works", steps: [{ title: "Tell us", text: "Date, guests and taste." }, { title: "Taste", text: "Free tasting menu." }, { title: "Celebrate", text: "We cook, serve and clear." }],
      quoteTitle: "Tell us about your event" });
    cat.defaults.accent = TEAL;
    cat.render = function render(c) {
      const a = color(c.accent, TEAL), lvl = lvlOf(c), anim = lvl !== "minimal";
      const heroInner = `<div class="${up(lvl, 0)}">${c.note ? `<span style="display:inline-block;border:1px solid ${a};color:${a};background:${rgba(NAVY, 0.55)};padding:6px 14px;border-radius:999px;font:700 11px ${SANS};letter-spacing:2px;text-transform:uppercase;${wrap}">${esc(c.note)}</span>` : ""}</div><h1 class="${up(lvl, 1)} h1big" style="margin:16px 0 0;font:800 40px/1.12 ${SANS};color:#ffffff;letter-spacing:-1px;${wrap}">${esc(c.headline)}</h1><div class="${up(lvl, 2)}">${text(c.intro, "#d3deef", 16, "max-width:430px;")}${cta(c.ctaText, c.ctaLink, a, NAVY, 8, "", anim ? "fx-pulse" : "").replace("align=\"center\" style=\"margin:26px auto 0\"", "align=\"left\" style=\"margin:24px 0 0\"")}</div>`;
      const hero = band({ src: c.heroImage, solid: NAVY, top: rgba(NAVY, 0.9), mid: rgba(NAVY, 0.74), bot: rgba(NAVY, 0.55), pad: "54px 32px", align: "left", inner: heroInner, h: 400 });
      const trust = (c.trust || []).filter((t) => t && (t.value || t.label));
      const trustRow = trust.length ? `<tr><td style="background:${SOFT};padding:20px 16px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${trust.map((t, i) => `<td width="${Math.floor(100 / trust.length)}%" align="center" valign="top" style="padding:0 6px;${i ? "border-left:1px solid #cddbe6;" : ""}"><div style="font:800 26px ${SANS};color:${NAVY};${wrap}">${esc(t.value)}</div><div style="margin-top:3px;font:700 10px ${SANS};letter-spacing:2px;text-transform:uppercase;color:#5f7391;${wrap}">${esc(t.label)}</div></td>`).join("")}</tr></table></td></tr>` : "";
      const pk = (c.packages || []).filter((p) => p && (p.name || p.price));
      const featured = pk.length === 3 ? 1 : pk.length === 2 ? 1 : -1;
      const card = (p, i) => {
        const f = i === featured, bg = f ? NAVY : "#ffffff", fg = f ? "#ffffff" : NAVY, sub = f ? "#b6c6e0" : "#55627a";
        return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${bg};border:${f ? `2px solid ${a}` : "1px solid #d5e0ea"};border-radius:14px;overflow:hidden;${f ? "box-shadow:0 14px 30px rgba(18,32,63,.28)" : ""}">${f && c.popularLabel ? `<tr><td align="center" style="background:${a};color:${NAVY};padding:6px 8px;font:800 10px ${SANS};letter-spacing:3px;text-transform:uppercase;${wrap}">${esc(c.popularLabel)}</td></tr>` : ""}<tr><td style="padding:${f ? "26px 18px 24px" : "22px 16px 20px"};text-align:left"><div style="font:800 12px ${SANS};letter-spacing:3px;text-transform:uppercase;color:${f ? a : "#0d9488"};${wrap}">${esc(p.name)}</div><div style="margin-top:8px;font:800 ${f ? 26 : 22}px/1.15 ${SANS};color:${fg};${wrap}">${esc(p.price)}</div><div style="height:1px;background:${f ? "#2c3d63" : "#e1e9f0"};margin:14px 0;font-size:0;line-height:0">&nbsp;</div><div style="font:13.5px/1.9 ${SANS};color:${sub};${wrap}">${ticks(p.includes, a)}</div><div style="margin-top:12px;font:700 10px ${SANS};letter-spacing:2px;text-transform:uppercase;color:${f ? a : "#7a8ba3"};${wrap}">${esc(p.min)}</div></td></tr></table>`;
      };
      const per = pk.length === 4 ? 2 : Math.max(Math.min(pk.length, 3), 1);
      let plans = `<tr><td style="padding:38px 24px 8px;text-align:center">${title(c.packagesTitle, NAVY, 26)}${rule(a, 50)}</td></tr>`;
      for (let i = 0; i < pk.length; i += per) plans += `<tr><td style="padding:18px 18px 4px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${pk.slice(i, i + per).map((p, j) => `<td class="tr-col ${up(lvl, i + j)}" width="${Math.floor(100 / per)}%" valign="${per === 3 ? "middle" : "top"}" style="padding:${per === 3 && i + j !== featured ? "10px" : "0"} 5px">${card(p, i + j)}</td>`).join("")}</tr></table></td></tr>`;
      const st = (c.steps || []).filter((s) => s && (s.title || s.text));
      const steps = st.length ? `<tr><td style="padding:34px 24px 8px;text-align:center">${title(c.stepsTitle, NAVY, 22)}<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:18px"><tr>${st.map((s, i) => `<td class="tr-col" width="${Math.floor(100 / st.length)}%" valign="top" style="padding:0 8px"><div style="width:36px;height:36px;line-height:36px;border-radius:50%;background:${a};color:${NAVY};font:800 15px ${SANS};margin:0 auto;text-align:center">${i + 1}</div><div style="margin-top:8px;font:800 15px ${SANS};color:${NAVY};${wrap}">${esc(s.title)}</div><div style="margin-top:3px;font:13px/1.55 ${SANS};color:#55627a;${wrap}">${esc(s.text)}</div></td>`).join("")}</tr></table></td></tr>` : "";
      const end = `<tr><td style="background:${SOFT};padding:38px 28px;text-align:center;margin-top:18px"><div style="font:800 24px/1.25 ${SANS};color:${NAVY};${wrap}">${esc(c.quoteTitle)}</div>${cta(c.ctaText, c.ctaLink, NAVY, "#ffffff", 8, "", anim ? "fx-pulse" : "")}</td></tr>`;
      const html = css(H.shell(c, hero + trustRow + plans + steps + `<tr><td style="font-size:0;line-height:0;height:26px">&nbsp;</td></tr>` + end, "tiers"), `@media (max-width:480px){.tr-col{display:block!important;width:100%!important;padding:6px 0!important}}`);
      return anim ? M.withFx(html, a) : html;
    };
  }
};
