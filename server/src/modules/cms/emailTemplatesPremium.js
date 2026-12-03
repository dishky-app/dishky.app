/**
 * emailTemplatesPremium.js — 2 long-form, cinematic e-mail templates (21 … 22).
 *
 *   black-friday-feast   Promotion    dark + gold Black Friday campaign. Photo-backed hero with a fade into the page, a
 *                                     video reel, countdown, coupon, photo deal cards, a photo-backed chef's story, an
 *                                     animated photo mosaic, a photo-backed feast combo and a photo-backed testimonial.
 *   win-back-journey     Engagement   editorial cream + terracotta win-back letter. Hero photo that dissolves into the
 *                                     letter, a "look inside" video, photo-led news and favourites, a photo-backed
 *                                     welcome-back ladder, a photo-backed visit block.
 *
 * HOW THE MEDIA BEHAVES (progressive enhancement — every client gets a good e-mail, the best clients get the show)
 *   • Photo backgrounds  CSS background-image on the table cell + a VML fallback for Outlook desktop + a solid colour, so a
 *                        blocked / missing image still leaves a clean coloured band. Fades are CSS gradients layered on
 *                        top of the photo (works in Gmail, Apple Mail, Outlook.com, Samsung, Yahoo).
 *   • Video              an HTML5 <video> (muted, looping, autoplay, inline) over its poster image. Apple Mail / iOS Mail /
 *                        Samsung Mail play it; Gmail, Outlook and others drop the <video> and show the poster photo.
 *   • Animation          CSS keyframes in <head> (fade-up reveals, slow Ken Burns zoom, shimmer, pulse, float). Clients that
 *                        strip <style> or animations simply show the finished state; prefers-reduced-motion switches it off.
 *                        An animated GIF can be dropped into ANY image field and plays everywhere.
 * Same contract as emailTemplatesMore.js: a factory receiving the helpers of emailTemplates.js. Every top-level body row is
 * a <tr>; text values are only escaped — never upper-cased, sliced or put in attributes — so click-to-edit markers survive.
 */
module.exports = function premium(H) {
  const { F, esc, nl, color, safeUrl, tint, LAYOUTS, commonFields, commonDefaults } = H;
  const SANS = "Arial,Helvetica,sans-serif", SERIF = "Georgia,'Times New Roman',serif";
  const wrap = "word-break:break-word;overflow-wrap:anywhere;";
  const UN = (id, w = 1200) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=70`;
  const MX = (id) => `https://assets.mixkit.co/videos/${id}/${id}-360.mp4`;
  const MXP = (id) => `https://assets.mixkit.co/videos/${id}/${id}-thumb-360-0.jpg`;

  /* ── tiny helpers ── */
  const rgba = (hex, a) => { const h = String(color(hex, "#000000")).replace("#", ""), n = h.length === 3 ? h.split("").map((x) => x + x).join("") : h.padEnd(6, "0"); return `rgba(${parseInt(n.slice(0, 2), 16)},${parseInt(n.slice(2, 4), 16)},${parseInt(n.slice(4, 6), 16)},${a})`; };
  const cssUrl = (u) => safeUrl(u).replace(/\(/g, "%28").replace(/\)/g, "%29").replace(/ /g, "%20");
  const has = (u) => u && safeUrl(u) !== "#";
  const row = (inner, pad = "28px 36px", bg = "", align = "center", cls = "") => `<tr><td${cls ? ` class="${cls}"` : ""} style="${bg ? `background:${bg};` : ""}padding:${pad};text-align:${align}">${inner}</td></tr>`;
  const eyebrow = (t, col, extra = "") => t ? `<div style="font:700 11px ${SANS};letter-spacing:4px;text-transform:uppercase;color:${col};${wrap}${extra}">${esc(t)}</div>` : "";
  const title = (t, col, size = 30, extra = "") => t ? `<h2 style="margin:10px 0 0;font:700 ${size}px/1.2 ${SERIF};color:${col};${wrap}${extra}">${esc(t)}</h2>` : "";
  const text = (t, col, size = 15, extra = "") => t ? `<p style="margin:12px 0 0;font:400 ${size}px/1.75 ${SANS};color:${col};${wrap}${extra}">${nl(t)}</p>` : "";
  const rule = (col, w = 56) => `<div style="width:${w}px;height:2px;background:${col};margin:16px auto 0;line-height:2px;font-size:2px">&nbsp;</div>`;
  const cta = (t, link, bg, fg, radius = 2, extra = "", cls = "fx-pulse") => t ? `<table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:26px auto 0"><tr><td class="${cls}" style="background:${bg};border-radius:${radius}px;${extra}"><a href="${safeUrl(link)}" style="display:inline-block;padding:16px 38px;color:${fg};font:700 13px ${SANS};letter-spacing:3px;text-transform:uppercase;text-decoration:none">${esc(t)}</a></td></tr></table>` : "";

  /** animated photo (Ken Burns zoom inside an overflow-hidden frame) */
  const photo = (src, h, radius = 0, zoom = true) => has(src) ? `<div style="overflow:hidden;line-height:0;font-size:0;${radius ? `border-radius:${radius}px;` : ""}"><img${zoom ? ' class="fx-zoom"' : ""} src="${safeUrl(src)}" alt="" width="640" style="display:block;width:100%;height:${h}px;object-fit:cover;border:0"></div>` : "";

  /**
   * Full-width PHOTO BAND: a table row whose background is the photo, with gradient layers on top —
   *   topFade / botFade  solid colours the photo dissolves into (the neighbouring sections' colours),
   *   top / mid / bot    the dark (or light) wash behind the text.
   * No photo → plain coloured band. Outlook desktop gets the photo through VML.
   */
  function band({ src, solid, top, mid, bot, topFade, botFade, pad = "56px 36px", inner, align = "center", h = 0, cls = "" }) {
    const layers = [];
    if (topFade) layers.push(`linear-gradient(180deg,${topFade} 0%,${rgba(topFade, 0)} 30%)`);
    if (botFade) layers.push(`linear-gradient(0deg,${botFade} 0%,${rgba(botFade, 0)} 30%)`);
    if (top || mid || bot) layers.push(`linear-gradient(180deg,${top || mid || bot} 0%,${mid || top || bot} 50%,${bot || mid || top} 100%)`);
    const photoOk = has(src);
    if (photoOk) layers.push(`url(${cssUrl(src)})`);
    const bg = photoOk ? `background-color:${solid};background-image:${layers.join(",")};background-size:cover;background-position:center;` : `background:${solid};`;
    const vmlOpen = photoOk ? `<!--[if gte mso 9]><v:rect xmlns:v="urn:schemas-microsoft-com:vml" fill="true" stroke="false" style="width:640px;${h ? `height:${h}px;` : ""}"><v:fill type="frame" src="${safeUrl(src)}" color="${solid}"/><v:textbox inset="0,0,0,0"><![endif]-->` : "";
    const vmlClose = photoOk ? `<!--[if gte mso 9]></v:textbox></v:rect><![endif]-->` : "";
    return `<tr><td${cls ? ` class="${cls}"` : ""}${photoOk ? ` background="${safeUrl(src)}"` : ""} bgcolor="${solid}" align="${align}" valign="middle" style="${bg}padding:0;text-align:${align}${h ? `;height:${h}px` : ""}">${vmlOpen}<div style="padding:${pad};text-align:${align}">${inner}</div>${vmlClose}</td></tr>`;
  }

  /** VIDEO REEL: <video> over its poster (poster also the fallback background), dissolving into `solid` above and below */
  function reel({ video, poster, solid, h = 330, caption = "" }) {
    if (!has(video) && !has(poster)) return "";
    const fade = (dir) => `<div class="vfade" style="height:110px;line-height:110px;font-size:0;${dir === "top" ? "margin-bottom:-110px;" : "margin-top:-110px;"}position:relative;z-index:2;background:linear-gradient(${dir === "top" ? "180deg" : "0deg"},${solid} 0%,${rgba(solid, 0)} 100%)">&nbsp;</div>`;
    const vid = has(video) ? `<video class="fx-fade" autoplay muted loop playsinline webkit-playsinline preload="auto"${has(poster) ? ` poster="${safeUrl(poster)}"` : ""} width="640" height="${h}" style="display:block;width:100%;height:${h}px;object-fit:cover;border:0"><source src="${safeUrl(video)}" type="video/mp4"></video>` : "";
    return `<tr><td style="background:${solid};padding:0;text-align:center"><div style="line-height:0;font-size:0;${has(poster) ? `background-image:url(${cssUrl(poster)});background-size:cover;background-position:center;` : ""}height:${h}px;overflow:hidden">${fade("top")}${vid}${fade("bottom")}</div>${caption ? `<div style="padding:14px 36px 0">${caption}</div>` : ""}</td></tr>`;
  }

  /** head CSS — animations are progressive enhancement; `both` fill + default opacity 1 = unsupported clients show the end state */
  const fx = (a) => `<style>
@keyframes fxUp{from{opacity:0;transform:translateY(26px)}to{opacity:1;transform:none}}
@keyframes fxFade{from{opacity:0}to{opacity:1}}
@keyframes fxZoom{from{transform:scale(1)}to{transform:scale(1.14)}}
@keyframes fxShine{0%{background-position:-200% 0}100%{background-position:200% 0}}
@keyframes fxPulse{0%{box-shadow:0 0 0 0 ${rgba(a, 0.55)}}70%{box-shadow:0 0 0 18px ${rgba(a, 0)}}100%{box-shadow:0 0 0 0 ${rgba(a, 0)}}}
@keyframes fxFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-7px)}}
@keyframes fxBlink{0%,100%{opacity:1}50%{opacity:.45}}
.fx-up{animation:fxUp 1s cubic-bezier(.22,1,.36,1) both}.fx-up2{animation:fxUp 1s .18s cubic-bezier(.22,1,.36,1) both}.fx-up3{animation:fxUp 1s .36s cubic-bezier(.22,1,.36,1) both}.fx-up4{animation:fxUp 1s .54s cubic-bezier(.22,1,.36,1) both}
.fx-fade{animation:fxFade 1.8s ease both}
.fx-zoom{animation:fxZoom 16s ease-in-out infinite alternate;transform-origin:center}
.fx-shine{background-size:200% 100%!important;animation:fxShine 3.6s linear infinite}
.fx-pulse{animation:fxPulse 2.4s ease-out infinite}
.fx-float{animation:fxFloat 4s ease-in-out infinite}
.fx-blink{animation:fxBlink 1s steps(2,end) infinite}
@media (prefers-reduced-motion:reduce){.fx-up,.fx-up2,.fx-up3,.fx-up4,.fx-fade,.fx-zoom,.fx-shine,.fx-pulse,.fx-float,.fx-blink{animation:none!important}}
@media (max-width:480px){.h1big{font-size:42px!important}.pad-s{padding-left:20px!important;padding-right:20px!important}}
</style>`;
  const withFx = (html, a) => html.replace("</head>", `${fx(a)}</head>`);
  const out = [];

  /* ══ 21. BLACK FRIDAY FEAST ═════════════════════════════════ */
  LAYOUTS.feast = (a) => ({ page: "#050403", width: 640, font: SANS, card: "background:#120e0b;border:1px solid #2c2218;border-radius:0",
    head: `<tr><td align="center" style="background:#0b0806;padding:26px 24px 20px;border-bottom:1px solid #2c2218">@@HEAD@@<div style="width:48px;height:2px;background:${a};margin:14px auto 0;line-height:2px;font-size:2px">&nbsp;</div></td></tr>`, headColor: a,
    foot: { bg: "#0b0806", text: "#8f8070", strong: "#efe3d2", link: a, align: "center" } });
  out.push({
    id: "black-friday-feast", name: "Black Friday Feast", category: "Promotion", icon: "",
    description: "A long, cinematic dark-and-gold Black Friday campaign: photo + video backgrounds with fades, animated reveals, countdown, coupon, photo deal cards, chef's story, photo mosaic and feast combo.",
    schema: [...commonFields,
      F.text("topBar", "Announcement strip (very top)", { max: 120 }),
      F.image("heroImage", "Hero background photo"), F.text("kicker", "Small heading", { max: 60 }), F.text("bigOffer", "Big offer", { max: 20 }), F.text("headline", "Headline", { max: 80 }), F.area("intro", "Intro message", { max: 500 }),
      F.text("ctaText", "Main button text"), F.url("ctaLink", "Main button link"),
      F.url("heroVideo", "Video reel (MP4 link — plays in Apple Mail / iOS Mail)"), F.image("heroPoster", "Video poster photo (shown where video can't play)"), F.text("videoKicker", "Video caption small heading", { max: 50 }), F.text("videoCaption", "Video caption", { max: 120 }),
      F.text("cdLabel", "Countdown heading", { max: 40 }), F.text("cdDays", "Days left", { max: 3 }), F.text("cdHours", "Hours left", { max: 3 }), F.text("cdMins", "Minutes left", { max: 3 }), F.text("cdSecs", "Seconds left", { max: 3 }),
      F.text("code", "Coupon code", { max: 24 }), F.text("codeNote", "Coupon note", { max: 120 }),
      F.text("dealsKicker", "Deals small heading", { max: 40 }), F.text("dealsTitle", "Deals heading", { max: 80 }),
      F.list("deals", "Deal cards (2 per row)", [F.text("badge", "Badge (e.g. -30%)"), F.text("name", "Dish / deal name"), F.area("description", "Short description"), F.text("price", "Price"), F.text("was", "Old price (struck through)"), F.image("image", "Photo")], { max: 6, itemLabel: "name" }),
      F.list("perks", "Delivery perks", [F.text("emoji", "Emoji"), F.text("title", "Title"), F.text("text", "Short text")], { max: 3, itemLabel: "title" }),
      F.image("storyBg", "Chef's story background photo"), F.text("storyKicker", "Story small heading", { max: 50 }), F.text("storyTitle", "Story heading", { max: 90 }), F.area("storyText", "Story", { max: 900 }), F.text("storyName", "Signed by", { max: 60 }),
      F.text("mosaicTitle", "Photo mosaic heading", { max: 80 }),
      F.list("mosaic", "Photo mosaic (3 per row, slow zoom)", [F.image("image", "Photo"), F.text("label", "Label")], { max: 6, itemLabel: "label" }),
      F.image("comboBg", "Combo background photo"), F.text("comboKicker", "Combo small heading", { max: 50 }), F.text("comboTitle", "Combo heading", { max: 80 }), F.area("comboText", "What's in the feast", { max: 400 }), F.text("comboPrice", "Combo price", { max: 20 }), F.text("comboWas", "Combo old price", { max: 20 }),
      F.text("comboCtaText", "Combo button text"), F.url("comboCtaLink", "Combo button link"),
      F.image("quoteBg", "Testimonial background photo"), F.area("quote", "Guest quote", { max: 300 }), F.text("quoteBy", "Quote by", { max: 60 }),
      F.area("terms", "Terms & conditions", { max: 400 })],
    defaults: { ...commonDefaults, accent: "#d4a24c", subject: "Black Friday at {{restaurant_name}}: up to 50% off the feast", preheader: "Four days only. Free delivery over ₹499. Your code is inside.",
      topBar: "Free delivery on orders above ₹499 · Code BFEAST", heroImage: UN("1414235077428-338989a2e8c0", 1400), kicker: "Black Friday · 4 days only", bigOffer: "UP TO 50% OFF", headline: "The Feast of the Year",
      intro: "Our biggest offer of the year is finally here. Signature dishes, shareable platters and our famous desserts — all at prices we will not repeat until next November.",
      ctaText: "Claim the feast", ctaLink: "https://example.com/order",
      heroVideo: MX(15875), heroPoster: MXP(15875), videoKicker: "Inside the kitchen", videoCaption: "Watch the fire, the flame and the care behind every plate.",
      cdLabel: "The feast ends in", cdDays: "03", cdHours: "14", cdMins: "27", cdSecs: "09",
      code: "BFEAST50", codeNote: "Apply at checkout · valid on dine-in, takeaway and delivery",
      dealsKicker: "Today's deals", dealsTitle: "Chef's Black Friday picks",
      deals: [
        { badge: "-40%", name: "Smoked Paneer Tikka", description: "Charred over coal, finished with mint chutney.", price: "₹199", was: "₹329", image: UN("1555939594-58d7cb561ad1", 700) },
        { badge: "-35%", name: "Truffle Mushroom Risotto", description: "Creamy arborio rice, wild mushrooms, parmesan.", price: "₹289", was: "₹449", image: UN("1476224203421-9ac39bcb3327", 700) },
        { badge: "-50%", name: "Slow-Cooked Lamb Shank", description: "Eight hours, red wine jus, buttered mash.", price: "₹549", was: "₹1,099", image: UN("1544025162-d76694265947", 700) },
        { badge: "-30%", name: "Mango Cheesecake Jar", description: "Alphonso mango, biscuit crumb, saffron cream.", price: "₹139", was: "₹199", image: UN("1551024506-0bccd828d307", 700) },
      ],
      perks: [{ emoji: "🛵", title: "Free delivery", text: "On every order above ₹499." }, { emoji: "⏱️", title: "Under 40 minutes", text: "Hot, sealed and on time." }, { emoji: "🎁", title: "Free dessert", text: "With every feast combo." }],
      storyBg: UN("1517248135467-4c7edcad34c4", 1400), storyKicker: "From the kitchen", storyTitle: "Why we do this every year",
      storyText: "Black Friday began in our kitchen as a thank-you. The tables that filled our first year, the regulars who stayed, the neighbours who told their neighbours — this is our way of giving something back.\n\nSo we open the pantry. Our best cuts, our slowest recipes and our favourite desserts, priced so that more people can sit at the table together.",
      storyName: "— Head Chef, Your Restaurant",
      mosaicTitle: "Made to be shared",
      mosaic: [{ image: UN("1565299624946-b28f40a0ae38", 500), label: "Wood-fired" }, { image: UN("1546069901-ba9599a7e63c", 500), label: "Garden fresh" }, { image: UN("1567620905732-2d1ec7ab7445", 500), label: "Sweet endings" }],
      comboBg: UN("1504674900247-0877df9cc836", 1400), comboKicker: "The feast combo", comboTitle: "Feast for four", comboText: "Two starters, four mains, breads, rice, four desserts and a jug of fresh lime soda — everything to share.", comboPrice: "₹1,599", comboWas: "₹2,799",
      comboCtaText: "Order the feast", comboCtaLink: "https://example.com/order",
      quoteBg: UN("1559339352-11d035aa65de", 1400), quote: "We ordered the feast for a family dinner and nobody spoke for ten minutes — the best compliment a kitchen can get. Absolutely worth it.", quoteBy: "Priya S., regular guest",
      terms: "Offer valid from Friday to Monday while stock lasts. Cannot be combined with other offers. One code per order. Free delivery within 6 km on orders above ₹499. Images are for illustration." },
    render(c) {
      const a = color(c.accent, "#d4a24c"), ink = "#f4ece1", mute = "#b9ab97", panel = "#1b1510", line = "#33291e", dark = "#120e0b", deep = "#0b0806";
      const strip = c.topBar ? `<tr><td class="fx-shine" style="background:${a};background-image:linear-gradient(90deg,${a} 0%,${tint(a, 0.55)} 50%,${a} 100%);padding:10px 20px;text-align:center"><div style="font:700 11px ${SANS};letter-spacing:3px;text-transform:uppercase;color:#120e0b;${wrap}">${esc(c.topBar)}</div></td></tr>` : "";

      const heroInner = `<div class="fx-up">${eyebrow(c.kicker, a)}</div>${c.bigOffer ? `<div class="fx-up2 h1big" style="margin:16px 0 0;font:800 56px/1.05 ${SERIF};color:${a};letter-spacing:1px;${wrap}">${esc(c.bigOffer)}</div>` : ""}<div class="fx-up3">${title(c.headline, ink, 32, "font-style:italic;font-weight:400;")}${rule(a)}${text(c.intro, "#e2d6c4", 15.5, "max-width:480px;margin-left:auto;margin-right:auto;")}</div><div class="fx-up4">${cta(c.ctaText, c.ctaLink, a, dark)}</div>`;
      const hero = band({ src: c.heroImage, solid: dark, top: rgba(deep, 0.55), mid: rgba(deep, 0.62), bot: rgba(dark, 0.7), botFade: dark, pad: "86px 36px 80px", inner: heroInner, h: 560 });

      const box = (v, l, blink) => `<td align="center" style="padding:0 5px"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td align="center" style="background:${panel};border:1px solid ${line};border-top:2px solid ${a};border-radius:6px;padding:12px 0 8px;width:70px"><div${blink ? ' class="fx-blink"' : ""} style="font:700 28px/1 ${SERIF};color:${ink}">${esc(v)}</div><div style="font:700 9px ${SANS};letter-spacing:2px;text-transform:uppercase;color:${mute};margin-top:6px">${l}</div></td></tr></table></td>`;
      const count = (c.cdDays || c.cdHours || c.cdMins || c.cdSecs) ? row(`${eyebrow(c.cdLabel, mute, "margin-bottom:14px;")}<table role="presentation" cellpadding="0" cellspacing="0" align="center"><tr>${box(c.cdDays, "Days")}${box(c.cdHours, "Hours")}${box(c.cdMins, "Mins")}${box(c.cdSecs, "Secs", true)}</tr></table>`, "6px 16px 34px", dark, "center", "fx-up") : "";
      const coupon = c.code ? row(`<table role="presentation" align="center" cellpadding="0" cellspacing="0" style="max-width:100%"><tr><td class="fx-pulse" style="border:2px dashed ${a};border-radius:10px;padding:14px 30px;font:700 26px 'Courier New',monospace;letter-spacing:6px;color:${a};${wrap}">${esc(c.code)}</td></tr></table>${text(c.codeNote, mute, 12.5)}`, "0 24px 38px", dark) : "";

      const caption = (c.videoKicker || c.videoCaption) ? `${eyebrow(c.videoKicker, a)}${text(c.videoCaption, "#e2d6c4", 15, `font-family:${SERIF};font-style:italic;`)}` : "";
      const video = reel({ video: c.heroVideo, poster: c.heroPoster, solid: dark, h: 340, caption });

      const cards = (c.deals || []).filter((d) => d && (d.name || d.price));
      const card = (d) => d ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${panel};border:1px solid ${line};border-radius:12px;overflow:hidden">${has(d.image) ? `<tr><td style="line-height:0;font-size:0">${photo(d.image, 150)}</td></tr>` : ""}<tr><td style="padding:16px 16px 18px;text-align:left">${d.badge ? `<span style="display:inline-block;background:${a};color:#120e0b;font:800 11px ${SANS};letter-spacing:1px;padding:4px 9px;border-radius:3px">${esc(d.badge)}</span>` : ""}<div style="margin-top:10px;font:700 17px/1.3 ${SERIF};color:${ink};${wrap}">${esc(d.name)}</div><div style="margin-top:6px;font:400 12.5px/1.6 ${SANS};color:${mute};${wrap}">${nl(d.description)}</div><div style="margin-top:12px;font:700 19px ${SERIF};color:${a}">${esc(d.price)}${d.was ? ` <span style="font:400 13px ${SANS};color:#8a7c69;text-decoration:line-through">${esc(d.was)}</span>` : ""}</div></td></tr></table>` : "";
      let deals = "";
      if (cards.length) {
        deals = row(`${eyebrow(c.dealsKicker, a)}${title(c.dealsTitle, ink, 27)}${rule(a)}`, "44px 24px 22px", dark, "center", "fx-up");
        for (let i = 0; i < cards.length; i += 2) deals += `<tr><td style="background:${dark};padding:0 20px 12px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td width="50%" valign="top" style="padding:0 6px 0 0">${card(cards[i])}</td><td width="50%" valign="top" style="padding:0 0 0 6px">${card(cards[i + 1])}</td></tr></table></td></tr>`;
      }
      const perkCells = (c.perks || []).filter((p) => p && (p.title || p.text)).map((p) => `<td width="33%" valign="top" align="center" style="padding:0 6px"><div class="fx-float" style="font-size:26px;line-height:1.2">${esc(p.emoji)}</div><div style="font:700 13px ${SANS};color:${ink};margin-top:8px;${wrap}">${esc(p.title)}</div><div style="font:400 12px/1.5 ${SANS};color:${mute};margin-top:4px;${wrap}">${esc(p.text)}</div></td>`).join("");
      const perks = perkCells ? row(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${perkCells}</tr></table>`, "30px 18px", deep) : "";

      const story = (c.storyTitle || c.storyText) ? band({ src: c.storyBg, solid: dark, top: rgba(deep, 0.78), mid: rgba(deep, 0.72), bot: rgba(deep, 0.82), topFade: deep, botFade: dark, pad: "76px 40px 72px", align: "left", inner: `<div class="fx-up">${eyebrow(c.storyKicker, a)}${title(c.storyTitle, ink, 28)}${text(c.storyText, "#e8dccb", 15.5, "text-align:left;")}${c.storyName ? `<div style="margin-top:18px;font:italic 17px ${SERIF};color:${a};text-align:left;${wrap}">${esc(c.storyName)}</div>` : ""}</div>` }) : "";

      const tiles = (c.mosaic || []).filter((m) => m && (has(m.image) || m.label));
      let mosaic = "";
      if (tiles.length) {
        mosaic = row(`${title(c.mosaicTitle, ink, 26)}${rule(a)}`, "40px 24px 20px", dark, "center", "fx-up");
        for (let i = 0; i < tiles.length; i += 3) {
          const cell = (m, k) => m ? `<td width="33%" valign="top" style="padding:0 ${k < 2 ? 4 : 0}px 8px ${k ? 4 : 0}px">${photo(m.image, 150, 8)}<div style="padding:8px 0 0;font:700 10px ${SANS};letter-spacing:2px;text-transform:uppercase;color:${a};text-align:center;${wrap}">${esc(m.label)}</div></td>` : `<td width="33%"></td>`;
          mosaic += `<tr><td style="background:${dark};padding:0 20px 8px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${cell(tiles[i], 0)}${cell(tiles[i + 1], 1)}${cell(tiles[i + 2], 2)}</tr></table></td></tr>`;
        }
      }

      const combo = (c.comboTitle || c.comboText) ? band({ src: c.comboBg, solid: panel, top: rgba(deep, 0.62), mid: rgba(deep, 0.7), bot: rgba(deep, 0.86), topFade: dark, botFade: dark, pad: "84px 28px 84px", inner: `<div class="fx-up" style="border:1px solid ${a};border-radius:14px;padding:34px 24px;background:${rgba(deep, 0.62)}">${eyebrow(c.comboKicker, a)}${title(c.comboTitle, ink, 30)}${text(c.comboText, "#e8dccb", 14.5, "max-width:420px;margin-left:auto;margin-right:auto;")}${c.comboPrice ? `<div style="margin-top:18px;font:800 42px/1 ${SERIF};color:${a}">${esc(c.comboPrice)}${c.comboWas ? ` <span style="font:400 16px ${SANS};color:#a89a86;text-decoration:line-through">${esc(c.comboWas)}</span>` : ""}</div>` : ""}${cta(c.comboCtaText, c.comboCtaLink, a, dark)}</div>` }) : "";

      const quote = c.quote ? band({ src: c.quoteBg, solid: deep, top: rgba(deep, 0.82), mid: rgba(deep, 0.78), bot: rgba(deep, 0.9), topFade: dark, botFade: deep, pad: "64px 40px 62px", inner: `<div class="fx-up"><div style="font:400 46px/0.6 ${SERIF};color:${a}">&ldquo;</div>${text(c.quote, ink, 18, `font-family:${SERIF};font-style:italic;max-width:460px;margin-left:auto;margin-right:auto;`)}${c.quoteBy ? `<div style="margin-top:14px;font:700 11px ${SANS};letter-spacing:3px;text-transform:uppercase;color:${mute};${wrap}">${esc(c.quoteBy)}</div>` : ""}</div>` }) : "";
      const terms = c.terms ? row(`<div style="font:400 11px/1.7 ${SANS};color:#7b6d5c;${wrap}">${nl(c.terms)}</div>`, "20px 36px 26px", deep) : "";
      return withFx(H.shell(c, strip + hero + count + coupon + video + deals + perks + story + mosaic + combo + quote + terms, "feast"), a);
    },
  });

  /* ══ 22. WIN-BACK JOURNEY ═══════════════════════════════════ */
  LAYOUTS.editorial = (a) => ({ page: "#efe6da", width: 640, font: SERIF, card: "background:#fffaf3;border-radius:4px",
    head: `<tr><td align="center" style="background:#fffaf3;padding:30px 24px 0"><div style="border-top:1px solid #d8c8b2;border-bottom:1px solid #d8c8b2;padding:16px 0">@@HEAD@@</div></td></tr>`, headColor: "#2a1d16",
    foot: { bg: "#2a1d16", text: "#cdbba5", strong: "#fffaf3", link: tint(a, 0.35), align: "center" } });
  out.push({
    id: "win-back-journey", name: "Win-Back: We Saved Your Table", category: "Engagement", icon: "",
    description: "A long, elegant editorial win-back letter with photo + video backgrounds that dissolve into the page, animated reveals, a 3-visit welcome-back ladder with a code, and how to book.",
    schema: [...commonFields,
      F.image("heroImage", "Hero background photo"), F.text("kicker", "Small heading", { max: 60 }), F.text("headline", "Headline", { max: 80 }), F.text("subhead", "Sub-headline", { max: 120 }),
      F.text("greeting", "Greeting (use {{first_name}})", { max: 60 }), F.area("letter", "Personal letter", { max: 900 }), F.text("signoff", "Signed by", { max: 80 }),
      F.url("video", "Video (MP4 link — plays in Apple Mail / iOS Mail)"), F.image("poster", "Video poster photo (shown where video can't play)"), F.text("videoKicker", "Video small heading", { max: 50 }), F.text("videoCaption", "Video caption", { max: 120 }),
      F.text("newsTitle", "What's new heading", { max: 80 }),
      F.list("news", "What's new (numbered, with photo)", [F.text("title", "Title"), F.area("text", "Short text"), F.image("image", "Photo")], { max: 4, itemLabel: "title" }),
      F.text("favTitle", "Favourites heading", { max: 80 }),
      F.list("favs", "Your favourites", [F.text("name", "Dish name"), F.area("description", "Short description"), F.text("price", "Price"), F.image("image", "Photo")], { max: 5, itemLabel: "name" }),
      F.image("ladderBg", "Offer background photo"), F.text("ladderKicker", "Offer small heading", { max: 50 }), F.text("ladderTitle", "Offer heading", { max: 80 }),
      F.list("steps", "Welcome-back ladder (3 visits)", [F.text("label", "Label (e.g. Visit one)"), F.text("reward", "Reward"), F.area("text", "Details")], { max: 3, itemLabel: "reward" }),
      F.text("code", "Coupon code", { max: 24 }), F.text("validity", "Valid until", { max: 80 }), F.text("ctaText", "Main button text"), F.url("ctaLink", "Main button link"),
      F.image("quoteBg", "Testimonial background photo"), F.area("quote", "Guest quote", { max: 300 }), F.text("quoteBy", "Quote by", { max: 60 }),
      F.image("visitBg", "Visit background photo"), F.text("visitTitle", "Plan-your-visit heading", { max: 80 }),
      F.list("hours", "Opening hours", [F.text("day", "Days"), F.text("time", "Hours")], { max: 5, itemLabel: "day" }),
      F.text("bookText", "Booking button text"), F.url("bookLink", "Booking link"), F.area("ps", "P.S. line", { max: 240 })],
    defaults: { ...commonDefaults, accent: "#b4532a", subject: "{{first_name}}, we saved your table", preheader: "A little welcome-back gift is waiting — and a lot has changed since your last visit.",
      heroImage: UN("1559339352-11d035aa65de", 1400), kicker: "A note from our kitchen", headline: "It's been a while.", subhead: "Your table is still here. So is a welcome-back gift.",
      greeting: "Dear {{first_name}},", letter: "We noticed we haven't seen you for some time, and we wanted to say it plainly: we miss you.\n\nThe kitchen has been busy. New dishes, a refreshed menu, the same warm welcome — and a corner of the dining room that always reminds us of you. We would love for you to come back and see what we have been cooking.",
      signoff: "With warmth, the team at Your Restaurant",
      video: MX(4672), poster: MXP(4672), videoKicker: "A look inside", videoCaption: "The room, the plates and the people — exactly as you remember them, only better.",
      newsTitle: "Since you've been away",
      news: [{ title: "A new seasonal menu", text: "Twelve new dishes, from smoked starters to slow-cooked mains, written around what's fresh this month.", image: UN("1414235077428-338989a2e8c0", 500) }, { title: "The garden terrace", text: "A quiet open-air space with candlelit tables — made for long dinners and good conversation.", image: UN("1517248135467-4c7edcad34c4", 500) }, { title: "Sunday family brunch", text: "Unlimited small plates, live music and a kids' corner, every Sunday from 11 AM.", image: UN("1493770348161-369560ae357d", 500) }],
      favTitle: "Your favourites, still on the menu",
      favs: [{ name: "Butter Chicken Pot", description: "Slow-simmered tomato and cream, served with garlic naan.", price: "₹379", image: UN("1565299624946-b28f40a0ae38", 300) }, { name: "Wild Mushroom Risotto", description: "Arborio rice, parmesan, a drizzle of truffle oil.", price: "₹449", image: UN("1476224203421-9ac39bcb3327", 300) }, { name: "Warm Chocolate Fondant", description: "Molten centre, vanilla bean ice cream.", price: "₹229", image: UN("1551024506-0bccd828d307", 300) }],
      ladderBg: UN("1504674900247-0877df9cc836", 1400), ladderKicker: "Our welcome-back gift", ladderTitle: "Three visits, three little thank-yous",
      steps: [{ label: "Visit one", reward: "20% off", text: "On your entire bill, any day of the week." }, { label: "Visit two", reward: "Free dessert", text: "Any dessert from our menu, on us." }, { label: "Visit three", reward: "Chef's surprise", text: "A complimentary plate chosen by our head chef." }],
      code: "WELCOMEBACK", validity: "Valid for 30 days from today", ctaText: "Reserve my table", ctaLink: "https://example.com/reserve",
      quoteBg: UN("1550966871-3ed3cdb5ed0c", 1400), quote: "Every time I come back it feels like walking into a friend's home. The food is honest, the people are kind — it is my favourite place in the city.", quoteBy: "Rohan M., guest since 2019",
      visitBg: UN("1517248135467-4c7edcad34c4", 1400), visitTitle: "Plan your visit",
      hours: [{ day: "Monday – Thursday", time: "12 PM – 11 PM" }, { day: "Friday – Saturday", time: "12 PM – 12 AM" }, { day: "Sunday", time: "11 AM – 11 PM" }],
      bookText: "Book by phone or online", bookLink: "https://example.com/reserve", ps: "P.S. Tell your server this email is yours and we will have your favourite table ready." },
    render(c) {
      const a = color(c.accent, "#b4532a"), ink = "#2a1d16", mute = "#6b5a4b", paper = "#fffaf3", cream = "#f6ecdf", line = "#e3d3bd";
      const heroInner = `<div class="fx-up">${eyebrow(c.kicker, "#ffffff")}</div>${c.headline ? `<h1 class="fx-up2 h1big" style="margin:14px 0 0;font:italic 400 48px/1.1 ${SERIF};color:${ink};${wrap}">${esc(c.headline)}</h1>` : ""}<div class="fx-up3">${rule(a, 44)}${text(c.subhead, mute, 17, `font-family:${SERIF};font-style:italic;max-width:440px;margin-left:auto;margin-right:auto;`)}</div>`;
      const hero = band({ src: c.heroImage, solid: paper, top: rgba("#2a1d16", 0.42), mid: rgba("#2a1d16", 0.12), bot: rgba(paper, 0), botFade: paper, pad: "190px 36px 46px", inner: heroInner, h: 520 });
      const letter = (c.greeting || c.letter) ? row(`<div class="fx-up">${c.greeting ? `<div style="font:700 20px ${SERIF};color:${ink};${wrap}">${esc(c.greeting)}</div>` : ""}${text(c.letter, mute, 16, "text-align:left;")}${c.signoff ? `<div style="margin-top:20px;font:italic 17px ${SERIF};color:${a};${wrap}">${esc(c.signoff)}</div>` : ""}</div>`, "26px 44px 40px", paper, "left") : "";

      const caption = (c.videoKicker || c.videoCaption) ? `${eyebrow(c.videoKicker, a)}${text(c.videoCaption, mute, 15, `font-family:${SERIF};font-style:italic;`)}` : "";
      const video = reel({ video: c.video, poster: c.poster, solid: paper, h: 340, caption });

      const news = (c.news || []).filter((n) => n && (n.title || n.text));
      const newsRows = news.map((n, i) => `<tr><td valign="top" width="48" style="padding:18px 0;border-top:1px solid ${line};font:italic 400 34px/1 ${SERIF};color:${a}">${String(i + 1).padStart(2, "0")}</td><td valign="top" style="padding:18px 0;border-top:1px solid ${line};text-align:left"><div style="font:700 17px/1.3 ${SERIF};color:${ink};${wrap}">${esc(n.title)}</div><div style="margin-top:5px;font:400 14px/1.7 ${SANS};color:${mute};${wrap}">${nl(n.text)}</div></td>${has(n.image) ? `<td valign="top" width="120" style="padding:18px 0 18px 14px;border-top:1px solid ${line}">${photo(n.image, 96, 6)}</td>` : ""}</tr>`).join("");
      const newsBlock = newsRows ? row(`<div class="fx-up" style="text-align:center">${title(c.newsTitle, ink, 26)}${rule(a, 44)}</div><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:22px">${newsRows}</table>`, "42px 36px 30px", cream, "left") : "";

      const favs = (c.favs || []).filter((f) => f && (f.name || f.price));
      const favRows = favs.map((f) => `<tr><td style="padding:16px 0;border-bottom:1px solid ${line}"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${has(f.image) ? `<td width="104" valign="top" style="padding-right:16px">${photo(f.image, 104, 6)}</td>` : ""}<td valign="top" style="text-align:left"><div style="font:700 17px/1.3 ${SERIF};color:${ink};${wrap}">${esc(f.name)}</div><div style="margin-top:4px;font:400 13.5px/1.6 ${SANS};color:${mute};${wrap}">${nl(f.description)}</div></td><td valign="top" align="right" style="padding-left:12px;font:700 17px ${SERIF};color:${a};white-space:nowrap">${esc(f.price)}</td></tr></table></td></tr>`).join("");
      const favBlock = favRows ? row(`<div class="fx-up" style="text-align:center">${title(c.favTitle, ink, 26)}${rule(a, 44)}</div><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:18px">${favRows}</table>`, "44px 36px 26px", paper, "left") : "";

      const steps = (c.steps || []).filter((s) => s && (s.reward || s.label));
      const stepCells = steps.map((s, i) => `<td width="${Math.floor(100 / steps.length)}%" valign="top" style="padding:0 ${i < steps.length - 1 ? 5 : 0}px 0 ${i ? 5 : 0}px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="background:${rgba(paper, 0.94)};border-top:3px solid ${a};border-radius:4px;padding:16px 8px"><div style="font:700 10px ${SANS};letter-spacing:2px;text-transform:uppercase;color:${mute};${wrap}">${esc(s.label)}</div><div style="margin-top:8px;font:700 19px/1.2 ${SERIF};color:${a};${wrap}">${esc(s.reward)}</div><div style="margin-top:6px;font:400 12px/1.55 ${SANS};color:${mute};${wrap}">${nl(s.text)}</div></td></tr></table></td>`).join("");
      const ladder = (stepCells || c.code) ? band({ src: c.ladderBg, solid: ink, top: rgba("#2a1d16", 0.8), mid: rgba("#2a1d16", 0.74), bot: rgba("#2a1d16", 0.86), topFade: paper, botFade: paper, pad: "84px 28px 84px", inner: `<div class="fx-up">${eyebrow(c.ladderKicker, tint(a, 0.4))}${title(c.ladderTitle, "#fffaf3", 27)}${rule(tint(a, 0.4), 44)}</div>${stepCells ? `<table class="fx-up2" role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:24px"><tr>${stepCells}</tr></table>` : ""}${c.code ? `<table role="presentation" align="center" cellpadding="0" cellspacing="0" style="margin:26px auto 0;max-width:100%"><tr><td class="fx-pulse" style="border:2px dashed ${tint(a, 0.4)};border-radius:6px;padding:12px 28px;font:700 22px 'Courier New',monospace;letter-spacing:5px;color:#fffaf3;background:${rgba(ink, 0.55)};${wrap}">${esc(c.code)}</td></tr></table>` : ""}${text(c.validity, "#e8d9c6", 12.5)}${cta(c.ctaText, c.ctaLink, a, "#ffffff")}` }) : "";

      const quote = c.quote ? band({ src: c.quoteBg, solid: paper, top: rgba(paper, 0.9), mid: rgba(paper, 0.86), bot: rgba(paper, 0.92), topFade: paper, botFade: paper, pad: "62px 40px 60px", inner: `<div class="fx-up"><div style="font:400 48px/0.6 ${SERIF};color:${a}">&ldquo;</div>${text(c.quote, ink, 18, `font-family:${SERIF};font-style:italic;max-width:460px;margin-left:auto;margin-right:auto;`)}${c.quoteBy ? `<div style="margin-top:14px;font:700 11px ${SANS};letter-spacing:3px;text-transform:uppercase;color:${mute};${wrap}">${esc(c.quoteBy)}</div>` : ""}</div>` }) : "";

      const hrs = (c.hours || []).filter((h) => h && (h.day || h.time)).map((h) => `<tr><td style="padding:9px 0;border-bottom:1px solid ${rgba("#ffffff", 0.22)};font:400 13.5px ${SANS};color:#f1e5d3;text-align:left;${wrap}">${esc(h.day)}</td><td align="right" style="padding:9px 0;border-bottom:1px solid ${rgba("#ffffff", 0.22)};font:700 13.5px ${SANS};color:#fffaf3;${wrap}">${esc(h.time)}</td></tr>`).join("");
      const visit = (c.visitTitle || hrs) ? band({ src: c.visitBg, solid: ink, top: rgba("#2a1d16", 0.8), mid: rgba("#2a1d16", 0.78), bot: rgba("#2a1d16", 0.9), topFade: paper, pad: "84px 32px 56px", inner: `<div class="fx-up">${title(c.visitTitle, "#fffaf3", 27)}${rule(tint(a, 0.4), 44)}${hrs ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:20px;max-width:420px;margin-left:auto;margin-right:auto">${hrs}</table>` : ""}${cta(c.bookText, c.bookLink, tint(a, 0.15), ink)}</div>` }) : "";
      const ps = c.ps ? row(`<div style="font:italic 15px/1.7 ${SERIF};color:${mute};text-align:left;${wrap}">${nl(c.ps)}</div>`, "26px 44px 30px", paper, "left") : "";
      return withFx(H.shell(c, hero + letter + video + newsBlock + favBlock + ladder + quote + visit + ps, "editorial"), a);
    },
  });

  const IMG = { rest: "1414235077428-338989a2e8c0", grill: "1555939594-58d7cb561ad1", pasta: "1476224203421-9ac39bcb3327", steak: "1544025162-d76694265947", dessert: "1551024506-0bccd828d307", terrace: "1517248135467-4c7edcad34c4", pizza: "1565299624946-b28f40a0ae38", salad: "1546069901-ba9599a7e63c", sweet: "1567620905732-2d1ec7ab7445", feast: "1504674900247-0877df9cc836", room: "1559339352-11d035aa65de", brunch: "1493770348161-369560ae357d", cocktail: "1514362545857-3bc16c4c7d1b", cake: "1464349095431-e9a21285b5f3" };
  const VID = { kitchen: 15875, room: 4672, pour: 2433, plate: 4385 };
  out.media = { IMG, VID, band, reel, photo, fx, withFx, cta, eyebrow, title, text, rule, rgba, has, UN, MX, MXP, SANS, SERIF, wrap };
  return out;
};
