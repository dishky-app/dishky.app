/**
 * emailDesignsA.js — bespoke designs for five of the earlier templates. Each one REPLACES the template's render with its own
 * layout, palette, typography, structure and motion (schema keys and their defaults are kept; new fields are appended).
 *
 *   new-menu          editorial MENU CARD       cream paper, vertical side label, two-column dotted-leader dish list     ultra   / rich
 *   promo-offer       brutalist POSTER          black + acid yellow, giant stacked type, ticker, hard-edged coupon        light   / rich
 *   weekend-special   pastel BENTO grid         rounded tiles of different sizes, sticker, bouncy motion                  premium / balanced
 *   event-invite      TICKET / boarding pass    navy + gold, photo hero, perforated stub, barcode                         ultra   / balanced
 *   thank-you         handwritten LETTER        lined paper, tilted polaroid, sticky-note reward, ink signature           light   / minimal
 *
 * Text values are only escaped (never sliced / upper-cased in JS / put in attributes) so click-to-edit markers survive.
 */
module.exports = function designs(targets, M, H) {
  const { F, esc, nl, color, safeUrl, tint, LAYOUTS } = H;
  const { band, reel, photo, withFx, cta, eyebrow, text, rgba, has, UN, MX, MXP, IMG, VID, SANS, SERIF, wrap } = M;
  const get = (id) => targets.find((t) => t.id === id);
  const design = (f) => ({ ...f, group: "design" });
  const MOTIONS = [{ value: "minimal", label: "Minimal — soft fade only" }, { value: "balanced", label: "Balanced — reveals, zoom, pulse" }, { value: "rich", label: "Rich — everything moves" }];
  const sel = (def) => design({ key: "motion", label: "Animation", type: "select", options: MOTIONS, def });
  const level = (c) => (c.motion === "minimal" || c.motion === "rich" ? c.motion : "balanced");
  const lum = (hex) => { const h = String(hex).replace("#", ""), n = h.length === 3 ? h.split("").map((x) => x + x).join("") : h.padEnd(6, "0"); return (0.299 * parseInt(n.slice(0, 2), 16) + 0.587 * parseInt(n.slice(2, 4), 16) + 0.114 * parseInt(n.slice(4, 6), 16)) / 255; };
  const css = (html, s) => html.replace("</head>", `<style>${s}</style></head>`);
  const mediaFields = () => [design(F.url("heroVideo", "Video reel (MP4 link — plays in Apple Mail / iOS Mail)")), design(F.image("heroPoster", "Video poster photo (shown where video can't play)")), F.text("videoKicker", "Video small heading", { max: 50 }), F.text("videoCaption", "Video caption", { max: 120 })];
  const NORM = "@media (prefers-reduced-motion:reduce){[class*=fx-],[class*=mc-],[class*=pz-],[class*=bn-],[class*=tk-],[class*=ty-]{animation:none!important}}";

  /* ══ 1. NEW MENU LAUNCH — editorial menu card ═════════════════════════ */
  (function newMenu() {
    const t = get("new-menu"); if (!t) return;
    LAYOUTS.menucard = (a) => ({ page: "#e4d6ba", width: 640, font: SERIF, card: "background:#fbf5e8;border:1px solid #c9b48a;border-radius:2px",
      head: `<tr><td align="center" style="background:#fbf5e8;padding:30px 36px 0"><div style="border-top:3px double #c9b48a;border-bottom:3px double #c9b48a;padding:15px 0" class="mc-head">@@HEAD@@</div></td></tr>`, headColor: "#2b2118",
      foot: { bg: "#2b2118", text: "#bfae8d", strong: "#fbf5e8", link: tint(a, 0.55), align: "center" } });
    t.schema = t.schema.map((f) => (f.key === "dishes" ? { ...f, items: [...f.items, F.text("course", "Course (e.g. Starter)", { max: 30 })] } : f));
    t.schema = [...t.schema, F.text("season", "Small heading above the headline", { max: 60 }), F.text("sideLabel", "Vertical side label", { max: 40 }), F.text("picksTitle", "Dish list heading", { max: 50 }),
      ...mediaFields(), design(F.image("closeBg", "Closing band photo (background)")), F.text("closeTitle", "Closing heading", { max: 80 }), F.area("closeText", "Closing text", { max: 240 }), sel("rich")];
    t.defaults = { ...t.defaults, accent: "#8c2f1b", heroImage: UN(IMG.pasta, 1200), season: "Autumn · Winter", sideLabel: "The Seasonal Menu", picksTitle: "Chef's picks",
      dishes: [{ name: "Smoked Paneer Tikka", description: "Charred over coal, finished with mint chutney.", price: "₹329", image: UN(IMG.grill, 300), course: "To begin" }, { name: "Truffle Mushroom Risotto", description: "Creamy arborio rice, wild mushrooms, parmesan.", price: "₹449", image: UN(IMG.pasta, 300), course: "The main" }, { name: "Mango Cheesecake Jar", description: "Alphonso mango, biscuit crumb, whipped cream.", price: "₹189", image: UN(IMG.dessert, 300), course: "To finish" }],
      motion: "rich", heroVideo: MX(VID.kitchen), heroPoster: MXP(VID.kitchen), videoKicker: "From the pass", videoCaption: "Every plate starts here — fire, timing and care.",
      closeBg: UN(IMG.terrace, 1400), closeTitle: "Come taste it first", closeText: "Tables for launch week are filling quickly — save yours today." };
    t.render = function render(c) {
      const a = color(c.accent, "#8c2f1b"), ink = "#2b2118", mute = "#6e5f4d", paper = "#fbf5e8", line = "#c9b48a", lvl = level(c);
      const k = (x) => (lvl === "minimal" ? "" : x), r = (x) => (lvl === "rich" ? x : "");
      const hero = has(c.heroImage) ? `<tr><td style="background:${paper};padding:26px 36px 0"><div class="${k("fx-fade")}" style="border:1px solid ${line};padding:8px;background:#ffffff">${photo(c.heroImage, 270, 0, lvl !== "minimal")}</div></td></tr>` : "";
      const head = `<tr><td style="background:${paper};padding:30px 40px 6px;text-align:center"><div class="${k("fx-up")}">${eyebrow(c.season, a)}</div><h1 class="${k("fx-up2")}" style="margin:12px 0 0;font:italic 400 40px/1.15 ${SERIF};color:${ink};${wrap}">${esc(c.headline)}</h1><div class="${r("mc-orn")}" style="margin-top:12px;font:400 20px/1 ${SERIF};color:${a}">&#10086;</div><div class="${k("fx-up3")}">${text(c.intro, mute, 15.5, `font-style:italic;max-width:470px;margin-left:auto;margin-right:auto;font-family:${SERIF};`)}</div></td></tr>`;
      const caption = (c.videoKicker || c.videoCaption) ? `${eyebrow(c.videoKicker, a)}${text(c.videoCaption, mute, 15, `font-family:${SERIF};font-style:italic;`)}` : "";
      const video = reel({ video: c.heroVideo, poster: c.heroPoster, solid: paper, h: 280, caption });

      const ds = (c.dishes || []).filter((d) => d && (d.name || d.price));
      const cell = (d, i) => !d ? `<td class="mc-col" width="50%" valign="top"></td>` : `<td class="mc-col" width="50%" valign="top" style="padding:16px 12px 8px 14px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${has(d.image) ? `<td width="76" valign="top" style="padding-right:12px"><img class="${r("mc-float")}" src="${safeUrl(d.image)}" width="64" height="64" alt="" style="display:block;width:64px;height:64px;border-radius:50%;object-fit:cover;border:2px solid ${line};animation-delay:${(i * 0.5).toFixed(1)}s"></td>` : ""}<td valign="top" style="text-align:left">${d.course ? `<div style="font:700 9px ${SANS};letter-spacing:3px;text-transform:uppercase;color:${a};${wrap}">${esc(d.course)}</div>` : ""}<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:3px"><tr><td style="font:700 16px/1.25 ${SERIF};color:${ink};${wrap}">${esc(d.name)}</td><td width="26%" style="border-bottom:2px dotted #b39e74;font-size:0;line-height:0">&nbsp;</td><td align="right" style="font:700 16px ${SERIF};color:${a};white-space:nowrap;padding-left:4px">${esc(d.price)}</td></tr></table><div style="margin-top:4px;font:italic 13.5px/1.55 ${SERIF};color:${mute};${wrap}">${nl(d.description)}</div></td></tr></table></td>`;
      let pairs = "";
      for (let i = 0; i < ds.length; i += 2) pairs += `<tr>${cell(ds[i], i)}${cell(ds[i + 1], i + 1)}</tr>`;
      const list = ds.length ? `<tr><td style="background:${paper};padding:30px 0 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="padding:0 40px 4px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="border-top:1px solid ${line};font-size:0;line-height:0">&nbsp;</td><td width="1" style="padding:0 14px;white-space:nowrap;font:700 11px ${SANS};letter-spacing:4px;text-transform:uppercase;color:${ink}">${esc(c.picksTitle)}</td><td style="border-top:1px solid ${line};font-size:0;line-height:0">&nbsp;</td></tr></table></td></tr>
<tr><td style="padding:0 18px 22px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td class="mc-side" width="50" valign="top" align="center" style="padding:14px 0 0 14px"><div style="writing-mode:vertical-rl;transform:rotate(180deg);font:700 10px ${SANS};letter-spacing:6px;text-transform:uppercase;color:${a};max-height:260px;overflow:hidden;word-break:break-word">${esc(c.sideLabel)}</div></td><td valign="top"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${pairs}</table></td></tr></table></td></tr></table></td></tr>` : "";

      const closing = band({ src: c.closeBg, solid: ink, top: rgba(ink, 0.58), mid: rgba(ink, 0.52), bot: rgba(ink, 0.78), topFade: paper, pad: "84px 36px 74px", inner: `<div class="${k("fx-up")}">${c.closeTitle ? `<h2 style="margin:0;font:italic 400 32px/1.2 ${SERIF};color:#fbf5e8;${wrap}">${esc(c.closeTitle)}</h2><div style="width:44px;height:1px;background:#e8d9b4;margin:14px auto 0;font-size:0;line-height:0">&nbsp;</div>` : ""}${text(c.closeText, "#efe5d0", 15.5, "max-width:420px;margin-left:auto;margin-right:auto;")}${cta(c.ctaText, c.ctaLink, paper, ink, 0, "", k("fx-pulse"))}</div>` });
      const rows = hero + head + video + list + closing;
      return withFx(css(H.shell(c, rows, "menucard"), `.mc-float{animation:fxFloat 5s ease-in-out infinite}.mc-orn{animation:fxBlink 3s ease-in-out infinite}@media (max-width:480px){.mc-col{display:block!important;width:100%!important;padding-left:18px!important}.mc-side{display:none!important}.mc-head span{font-size:20px!important}}${NORM}`), a);
    };
  })();

  /* ══ 2. DISCOUNT OFFER — brutalist poster ═════════════════════════════ */
  (function promo() {
    const t = get("promo-offer"); if (!t) return;
    LAYOUTS.poster = (a) => { const fg = lum(a) > 0.55 ? "#0a0a0a" : "#ffffff"; return { page: "#0a0a0a", width: 640, font: "Arial,Helvetica,sans-serif", card: `background:#0a0a0a;border:6px solid ${a};border-radius:0`,
      head: `<tr><td class="pz-head" style="background:${a};padding:12px 20px;text-align:left"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td>@@HEAD@@</td><td align="right" style="font:700 11px 'Courier New',monospace;letter-spacing:2px;color:${fg};white-space:nowrap"><span class="pz-dot">&#9679;</span> LIVE NOW</td></tr></table></td></tr>`, headColor: fg,
      foot: { bg: "#0a0a0a", text: "#8a8a8a", strong: a, link: a, align: "left" } }; };
    t.schema = [...t.schema, sel("rich")];
    t.defaults = { ...t.defaults, accent: "#e4ff1a", image: UN(IMG.grill, 900), motion: "rich" };
    t.render = function render(c) {
      const a = color(c.accent, "#e4ff1a"), fg = lum(a) > 0.55 ? "#0a0a0a" : "#ffffff", lvl = level(c);
      const k = (x) => (lvl === "minimal" ? "" : x), r = (x) => (lvl === "rich" ? x : "");
      const one = `${esc(c.offer)} &#9733; ${esc(c.kicker)} &#9733; ${esc(c.code)} &#9733; `;
      const ticker = `<tr><td style="background:${a};padding:0;max-width:0;overflow:hidden;white-space:nowrap;border-bottom:4px solid #0a0a0a"><div class="${r("pz-tick")}" style="display:inline-block;padding:9px 0;font:900 13px 'Courier New',monospace;letter-spacing:3px;text-transform:uppercase;color:${fg};white-space:nowrap">${one}${r("x") ? one + one : ""}</div></td></tr>`;
      const big = `<tr><td style="background:#0a0a0a;padding:34px 26px 12px;text-align:left"><span class="${k("fx-up")}" style="display:inline-block;background:${a};color:${fg};padding:5px 11px;font:700 12px 'Courier New',monospace;letter-spacing:3px;text-transform:uppercase;${wrap}">${esc(c.kicker)}</span>
<div class="${k("pz-slam")} pz-big" style="margin:14px 0 0;font:900 116px/0.86 Impact,'Arial Black',Arial,sans-serif;color:${a};letter-spacing:-2px;${wrap}">${esc(c.offer)}</div>
<table class="${k("fx-up2")}" role="presentation" cellpadding="0" cellspacing="0" style="margin:22px 0 0 34px;max-width:calc(100% - 44px)"><tr><td style="background:#ffffff;padding:14px 18px;font:900 26px/1.1 'Arial Black',Arial,sans-serif;color:#0a0a0a;text-transform:uppercase;border-right:8px solid ${a};${wrap}">${esc(c.headline)}</td></tr></table>
<div class="${k("fx-up3")}" style="margin:22px 34px 0 0;padding:4px 0 4px 16px;border-left:6px solid ${a};font:400 15.5px/1.7 Arial,sans-serif;color:#e8e8e8;${wrap}">${nl(c.message)}</div></td></tr>`;
      const pic = has(c.image) ? `<tr><td style="background:#0a0a0a;padding:26px 30px 6px"><div style="border:4px solid ${a};box-shadow:10px 10px 0 #ffffff;filter:grayscale(1) contrast(1.15)">${photo(c.image, 230, 0, lvl !== "minimal")}</div></td></tr>` : "";
      const coupon = c.code ? `<tr><td style="background:#0a0a0a;padding:34px 30px 8px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="${r("pz-flash")}" style="border:4px solid ${a}"><tr><td style="background:${a};color:${fg};padding:10px 14px;font:900 12px 'Courier New',monospace;letter-spacing:3px;white-space:nowrap">USE CODE</td><td align="center" style="padding:12px 16px;font:900 34px 'Courier New',monospace;letter-spacing:6px;color:${a};${wrap}">${esc(c.code)}</td></tr>${c.validity ? `<tr><td colspan="2" style="background:#ffffff;color:#0a0a0a;padding:8px 14px;font:700 12px 'Courier New',monospace;letter-spacing:2px;text-transform:uppercase;${wrap}">${esc(c.validity)}</td></tr>` : ""}</table></td></tr>` : "";
      const btn = c.ctaText ? `<tr><td style="background:#0a0a0a;padding:22px 30px 10px"><a class="${r("pz-wob")}" href="${safeUrl(c.ctaLink)}" style="display:block;background:${a};color:${fg};padding:22px 10px;font:900 24px Impact,'Arial Black',Arial,sans-serif;letter-spacing:2px;text-align:center;text-transform:uppercase;text-decoration:none;border:4px solid #ffffff">${esc(c.ctaText)} &rarr;</a></td></tr>` : "";
      const terms = c.terms ? `<tr><td style="background:#0a0a0a;padding:16px 30px 28px;font:400 11px/1.6 'Courier New',monospace;color:#8a8a8a;${wrap}">${nl(c.terms)}</td></tr>` : "";
      return withFx(css(H.shell(c, ticker + big + pic + coupon + btn + terms, "poster"), `.pz-head span{font:900 20px Impact,'Arial Black',Arial,sans-serif!important;letter-spacing:2px;text-transform:uppercase}.pz-tick{animation:pzTick 16s linear infinite}.pz-slam{animation:pzSlam .7s cubic-bezier(.2,1.4,.4,1) both}.pz-flash{animation:pzFlash 1.2s steps(2,end) infinite}.pz-wob{animation:pzWob 2.2s ease-in-out infinite}.pz-dot{animation:fxBlink 1s steps(2,end) infinite}@keyframes pzTick{from{transform:translateX(0)}to{transform:translateX(-33.33%)}}@keyframes pzSlam{from{opacity:0;transform:scale(1.5) translateX(-30px)}to{opacity:1;transform:none}}@keyframes pzFlash{50%{border-color:#ffffff}}@keyframes pzWob{0%,100%{transform:rotate(0)}25%{transform:rotate(-1deg)}75%{transform:rotate(1deg)}}@media (max-width:480px){.pz-big{font-size:64px!important}}${NORM}`), a);
    };
  })();

  /* ══ 3. WEEKEND / FESTIVAL SPECIAL — pastel bento grid ════════════════ */
  (function weekend() {
    const t = get("weekend-special"); if (!t) return;
    LAYOUTS.bento = (a) => { const pg = tint(a, 0.9); return { page: pg, width: 640, font: "'Trebuchet MS',Verdana,Arial,sans-serif", card: `background:${pg};border-radius:32px`,
      head: `<tr><td style="background:${pg};padding:24px 22px 12px;text-align:left"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="background:#ffffff;border-radius:999px;padding:9px 20px" bgcolor="#ffffff">@@HEAD@@</td></tr></table></td></tr>`, headColor: a,
      foot: { bg: pg, text: "#7a6d92", strong: a, link: a, align: "center" } }; };
    t.schema = [...t.schema, F.text("sticker", "Sticker emoji", { max: 8 }), design(F.image("photo2", "Second photo tile (behind the last combo)")), sel("balanced")];
    t.defaults = { ...t.defaults, heroImage: UN(IMG.brunch, 700), sticker: "🥳", photo2: UN(IMG.feast, 1000), motion: "balanced" };
    t.render = function render(c) {
      const a = color(c.accent, "#8e44ad"), lvl = level(c), P = ["#e9defc", "#ffe3d3", "#d8f3e6", "#fff2bf", "#d9ecff"], ink = "#2a2140", mute = "#665b80";
      const k = (x) => (lvl === "minimal" ? "" : x), ft = "font-family:'Trebuchet MS',Verdana,Arial,sans-serif;";
      const tile = (inner, bg, pad = "22px", extra = "") => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td bgcolor="${bg}" style="background:${bg};border-radius:24px;padding:${pad};text-align:left;${extra}">${inner}</td></tr></table>`;
      const grid = (l, rt, wl, wr, cls = "") => `<tr><td class="${cls}" style="padding:0 20px 12px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td class="bn-c" width="${wl}%" valign="top" style="padding-right:6px">${l}</td><td class="bn-c" width="${wr}%" valign="top" style="padding-left:6px">${rt}</td></tr></table></td></tr>`;
      const intro = tile(`<h1 style="margin:0;font:800 32px/1.12 ${ft}color:#ffffff;${wrap}">${esc(c.headline)}</h1><p style="margin:12px 0 0;font:400 14.5px/1.65 ${ft}color:rgba(255,255,255,.92);${wrap}">${nl(c.intro)}</p>`, a, "26px 24px");
      const pic = has(c.heroImage) ? `<div style="border-radius:24px;overflow:hidden;line-height:0;font-size:0">${photo(c.heroImage, 250, 24, lvl !== "minimal")}</div>` : tile(`<div style="text-align:center;font-size:64px">${esc(c.sticker)}</div>`, P[3], "40px 20px");
      const sticker = tile(`<div class="${lvl === "minimal" ? "" : "bn-bounce"}" style="text-align:center;font-size:56px;line-height:1.1">${esc(c.sticker)}</div>`, P[3], "22px 10px");
      const when = tile(`<div style="font:700 11px ${ft}letter-spacing:3px;color:${mute}">&#128338; WHEN</div><div style="margin-top:6px;font:800 26px/1.15 ${ft}color:${ink};${wrap}">${esc(c.kicker)}</div>`, P[2], "22px 22px");
      const cs = (c.combos || []).filter((x) => x && (x.title || x.price));
      const combo = (x, i) => tile(`<div style="font:800 18px/1.25 ${ft}color:${ink};${wrap}">${esc(x.title)}</div><div style="margin-top:6px;font:400 13px/1.55 ${ft}color:${mute};${wrap}">${nl(x.includes)}</div><div style="margin-top:14px"><span style="display:inline-block;background:#ffffff;border-radius:999px;padding:7px 16px;font:800 20px ${ft}color:${a}">${esc(x.price)}</span>${x.was ? ` <span style="font:400 13px ${ft}color:#9a8fb0;text-decoration:line-through">${esc(x.was)}</span>` : ""}</div>`, P[i % 5 === 2 ? 4 : i % 2 ? 1 : 0], "22px 22px");
      let rows = "";
      for (let i = 0; i + 1 < cs.length; i += 2) rows += grid(combo(cs[i], i), combo(cs[i + 1], i + 1), 50, 50, k(`fx-up${(i % 3) + 1}`));
      if (cs.length % 2) {
        const x = cs[cs.length - 1];
        const inner = `<div style="font:800 22px/1.2 ${ft}color:#ffffff;${wrap}">${esc(x.title)}</div><div style="margin-top:6px;font:400 14px/1.6 ${ft}color:rgba(255,255,255,.92);${wrap}">${nl(x.includes)}</div><div style="margin-top:16px"><span style="display:inline-block;background:#ffffff;border-radius:999px;padding:8px 18px;font:800 22px ${ft}color:${a}">${esc(x.price)}</span>${x.was ? ` <span style="font:400 14px ${ft}color:#e9defc;text-decoration:line-through">${esc(x.was)}</span>` : ""}</div>`;
        const okp = has(c.photo2);
        rows += `<tr><td style="padding:0 20px 12px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td bgcolor="${a}" ${okp ? `background="${safeUrl(c.photo2)}"` : ""} style="background-color:${a};${okp ? `background-image:linear-gradient(90deg,${rgba(ink, 0.82)} 0%,${rgba(ink, 0.55)} 100%),url(${safeUrl(c.photo2).replace(/\(/g, "%28").replace(/\)/g, "%29")});background-size:cover;background-position:center;` : ""}border-radius:24px;padding:46px 26px;text-align:left"><div class="${k("fx-up")}">${inner}</div></td></tr></table></td></tr>`;
      }
      const last = `<tr><td style="padding:0 20px 24px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td bgcolor="${P[3]}" style="background:${P[3]};border-radius:24px;padding:26px 22px;text-align:center"><div style="font:400 13.5px/1.6 ${ft}color:${mute};${wrap}">${esc(c.note)}</div>${c.ctaText ? `<table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:16px auto 0"><tr><td class="${k("bn-bounce")}" bgcolor="${a}" style="background:${a};border-radius:999px"><a href="${safeUrl(c.ctaLink)}" style="display:inline-block;padding:16px 40px;color:#ffffff;font:800 16px ${ft}text-decoration:none">${esc(c.ctaText)} &rarr;</a></td></tr></table>` : ""}</td></tr></table></td></tr>`;
      const body = grid(intro, pic, 60, 40, k("fx-up")) + grid(sticker, when, 34, 66, k("fx-up2")) + rows + last;
      return withFx(css(H.shell(c, body, "bento"), `.bn-bounce{animation:bnBounce 2.6s ease-in-out infinite}@keyframes bnBounce{0%,100%{transform:translateY(0)}40%{transform:translateY(-10px)}60%{transform:translateY(-3px)}}@media (max-width:480px){.bn-c{display:block!important;width:100%!important;padding:0 0 8px!important}}${NORM}`), a);
    };
  })();

  /* ══ 4. EVENT INVITATION — ticket / boarding pass ═════════════════════ */
  (function eventInvite() {
    const t = get("event-invite"); if (!t) return;
    const NAVY = "#0e1a33";
    LAYOUTS.ticket = (a) => ({ page: "#070d1c", width: 640, font: SERIF, card: `background:${NAVY};border:1px solid ${rgba(a, 0.45)};border-radius:18px`,
      head: `<tr><td align="center" style="background:#0a1226;padding:20px 24px 16px;border-bottom:1px solid ${rgba(a, 0.4)}"><div style="font:700 9px ${SANS};letter-spacing:6px;color:${rgba(a, 0.9)};margin-bottom:8px">&#9733; &nbsp;ADMIT ONE&nbsp; &#9733;</div>@@HEAD@@</td></tr>`, headColor: "#f7f1e3",
      foot: { bg: "#0a1226", text: "#8c97b3", strong: "#f7f1e3", link: tint(a, 0.3), align: "center" } });
    t.schema = [...t.schema, ...mediaFields(), design(F.image("stubImage", "Hero photo (behind the headline)")), sel("balanced")];
    t.defaults = { ...t.defaults, accent: "#d4a24c", heroImage: UN(IMG.room, 1400), motion: "balanced", heroVideo: MX(VID.room), heroPoster: MXP(VID.room), videoKicker: "The room", videoCaption: "Candlelight, live music and a menu cooked for the night." };
    const bars = [2, 1, 3, 1, 2, 4, 1, 2, 1, 3, 2, 1, 4, 1, 2, 3, 1, 2, 1, 3, 2, 1, 4, 2];
    t.render = function render(c) {
      const a = color(c.accent, "#d4a24c"), cream = "#f7f1e3", ink = NAVY, lvl = level(c), k = (x) => (lvl === "minimal" ? "" : x);
      const photoSrc = c.heroImage;
      const heroInner = `<div class="${k("fx-up")}">${eyebrow(c.kicker, a, "text-align:left;")}</div><h1 class="${k("fx-up2")} h1big" style="margin:12px 0 0;font:italic 400 44px/1.1 ${SERIF};color:#ffffff;text-align:left;${wrap}">${esc(c.eventName)}</h1><div style="width:60px;height:2px;background:${a};margin:18px 0 0;font-size:0;line-height:0">&nbsp;</div>`;
      const hero = band({ src: photoSrc, solid: NAVY, top: rgba("#070d1c", 0.5), mid: rgba("#070d1c", 0.62), bot: rgba(NAVY, 0.9), botFade: NAVY, pad: "70px 36px 40px", inner: heroInner, align: "left", h: 460, cls: k("fx-fade") });
      const lab = (t_) => `<div style="font:700 9px ${SANS};letter-spacing:3px;color:#8a8266;text-transform:uppercase">${t_}</div>`;
      const barRow = bars.map((w, i) => `<td width="${w}" style="width:${w}px;background:${i % 2 ? cream : ink};font-size:0;line-height:0">&nbsp;</td>`).join("");
      const detail = (l, v, size = 17) => v ? `<div style="margin-top:14px">${lab(l)}<div style="margin-top:3px;font:700 ${size}px/1.25 ${SERIF};color:${ink};${wrap}">${esc(v)}</div></div>` : "";
      const main = `${lab("Date")}<div style="margin-top:3px;font:700 26px/1.15 ${SERIF};color:${ink};${wrap}">${esc(c.date)}</div><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td class="tk-c" valign="top" width="45%">${detail("Time", c.time)}</td><td class="tk-c" valign="top">${detail("Venue / gate", c.venue)}</td></tr></table>`;
      const stub = `${lab("Entry")}<div style="margin-top:3px;font:700 24px/1.15 ${SERIF};color:#8a6420;${wrap}">${esc(c.price)}</div><table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:16px;height:46px"><tr>${barRow}</tr></table><div style="margin-top:6px;font:700 9px 'Courier New',monospace;letter-spacing:4px;color:${ink}">ADMIT ONE</div>`;
      const bite = (top) => `<tr class="tk-bite"><td bgcolor="${cream}" style="background:${cream};height:11px;line-height:11px;font-size:0">&nbsp;</td><td bgcolor="${cream}" valign="${top ? "top" : "bottom"}" style="background:${cream};height:11px;line-height:0;font-size:0;width:32%"><div style="width:22px;height:11px;margin-left:-11px;background:#0e1a33;border-radius:${top ? "0 0 11px 11px" : "11px 11px 0 0"};font-size:0;line-height:0">&nbsp;</div></td></tr>`;
      const ticket = `<tr><td style="background:${NAVY};padding:6px 22px 26px"><table class="${k("fx-up")}" role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${cream}" style="background:${cream};border-radius:14px;overflow:hidden">${bite(true)}<tr><td class="tk-c" valign="top" style="padding:8px 8px 14px 24px;text-align:left">${main}</td><td class="tk-c tk-stub" width="32%" valign="top" style="padding:8px 20px 14px 22px;border-left:2px dashed #c9b88a;text-align:left">${stub}</td></tr>${bite(false)}</table></td></tr>`;
      const hl = (c.highlights || []).filter((h) => h && h.text);
      const chips = hl.map((h) => `<td class="tk-c" width="50%" valign="top" style="padding:0 6px 10px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="border:1px solid ${rgba(a, 0.45)};border-radius:8px;padding:11px 14px;text-align:left;font:400 14px/1.4 ${SANS};color:#e6e9f2;${wrap}"><span style="color:${a}">&#10022;</span>&nbsp; ${esc(h.text)}</td></tr></table></td>`);
      let chipRows = ""; for (let i = 0; i < chips.length; i += 2) chipRows += `<tr>${chips[i]}${chips[i + 1] || `<td class="tk-c" width="50%"></td>`}</tr>`;
      const about = `<tr><td style="background:${NAVY};padding:6px 36px 26px;text-align:left"><div class="${k("fx-up2")}">${text(c.description, "#d3d9e8", 15.5, "text-align:left;")}</div>${chipRows ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:20px">${chipRows}</table>` : ""}</td></tr>`;
      const caption = (c.videoKicker || c.videoCaption) ? `${eyebrow(c.videoKicker, a)}${text(c.videoCaption, "#cfd6e6", 15, `font-family:${SERIF};font-style:italic;`)}` : "";
      const video = reel({ video: c.heroVideo, poster: c.heroPoster, solid: NAVY, h: 300, caption });
      const rsvp = `<tr><td style="background:${NAVY};padding:14px 30px 34px;text-align:center">${cta(c.ctaText, c.ctaLink, a, ink, 2, "", k("fx-pulse"))}<div style="margin-top:18px;font:italic 13px ${SERIF};color:#97a2bf;${wrap}">${esc(c.note)}</div></td></tr>`;
      return withFx(css(H.shell(c, hero + ticket + about + video + rsvp, "ticket"), `@media (max-width:480px){.tk-c{display:block!important;width:100%!important;padding-right:20px!important;padding-bottom:8px!important}.tk-stub{border-left:0!important;border-top:2px dashed #c9b88a!important}.tk-bite{display:none!important}.h1big{font-size:34px!important}}${NORM}`), a);
    };
  })();

  /* ══ 5. THANK YOU — handwritten letter ════════════════════════════════ */
  (function thankYou() {
    const t = get("thank-you"); if (!t) return;
    const SCRIPT = "'Segoe Script','Bradley Hand','Snell Roundhand','Brush Script MT',cursive";
    LAYOUTS.handletter = (a) => ({ page: "#e5dac7", width: 600, font: SERIF, card: "background:#fbf6ec;border-radius:2px;box-shadow:0 10px 28px rgba(60,40,10,.22)",
      head: `<tr><td style="background:#fbf6ec;padding:34px 52px 0;text-align:left"><div style="border-bottom:3px double #d8c9a8;padding-bottom:14px" class="ty-head">@@HEAD@@</div></td></tr>`, headColor: "#3a2f26",
      foot: { bg: "#fbf6ec", text: "#a39378", strong: "#6b5d45", link: a, align: "left", rule: true } });
    t.schema = [...t.schema, F.text("greeting", "Greeting (use {{name}})", { max: 60 }), design(F.image("photo", "Polaroid photo")), F.text("photoCaption", "Polaroid caption", { max: 50 }), sel("minimal")];
    t.defaults = { ...t.defaults, greeting: "Dear {{name}},", photo: UN(IMG.terrace, 500), photoCaption: "Our table, your evening", motion: "minimal" };
    t.render = function render(c) {
      const a = color(c.accent, "#2980b9"), ink = "#3a2f26";
      const pol = has(c.photo) ? `<div class="ty-pol" style="width:176px;margin:6px auto 0;background:#ffffff;padding:10px 10px 12px;box-shadow:0 6px 16px rgba(0,0,0,.22);transform:rotate(-3deg)"><div style="width:70px;height:20px;background:rgba(214,196,150,.75);margin:-24px auto 8px;transform:rotate(2deg);font-size:0;line-height:0">&nbsp;</div><img src="${safeUrl(c.photo)}" width="156" height="156" alt="" style="display:block;width:156px;height:156px;object-fit:cover;border:0">${c.photoCaption ? `<div style="margin-top:10px;font:400 15px ${SCRIPT};color:${ink};text-align:center;${wrap}">${esc(c.photoCaption)}</div>` : ""}</div>` : "";
      const letter = `<div style="font:400 20px/1.3 ${SCRIPT};color:${a};${wrap}">${esc(c.greeting)}</div><h1 style="margin:14px 0 10px;font:400 36px/1.2 ${SCRIPT};color:${ink};${wrap}">${esc(c.headline)}</h1><div class="ty-lines" style="font:italic 16px/32px ${SERIF};color:${ink};background-image:repeating-linear-gradient(transparent 0,transparent 31px,#e6dcc4 31px,#e6dcc4 32px);${wrap}">${nl(c.message)}</div>`;
      const top = `<tr><td style="background:#fbf6ec;padding:30px 52px 8px;text-align:left"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td class="ty-c" valign="top" style="padding-right:${pol ? 22 : 0}px">${letter}</td>${pol ? `<td class="ty-c ty-polcell" width="196" valign="top" style="padding:14px 0 0 0">${pol}</td>` : ""}</tr></table></td></tr>`;
      const review = c.reviewText ? `<tr><td style="background:#fbf6ec;padding:14px 52px 8px;text-align:center"><div style="font:400 16px ${SANS};letter-spacing:6px;color:#e0a823">&#9733;&#9733;&#9733;&#9733;&#9733;</div><a href="${safeUrl(c.reviewLink)}" style="display:inline-block;margin-top:12px;padding:12px 30px;border:2px solid ${a};border-radius:30px 12px 28px 10px / 12px 26px 10px 28px;color:${a};font:400 19px ${SCRIPT};text-decoration:none">${esc(c.reviewText)}</a></td></tr>` : "";
      const reward = (c.rewardTitle || c.rewardText || c.code) ? `<tr><td style="background:#fbf6ec;padding:26px 52px 6px"><table role="presentation" cellpadding="0" cellspacing="0" align="center" style="max-width:100%"><tr><td bgcolor="#fff0a6" style="background:#fff0a6;padding:20px 26px;text-align:center;box-shadow:0 5px 12px rgba(80,60,0,.2);transform:rotate(1.2deg)"><div style="font:400 22px/1.2 ${SCRIPT};color:${ink};${wrap}">${esc(c.rewardTitle)}</div><div style="margin:6px 0 12px;font:italic 14.5px/1.6 ${SERIF};color:#6b5d45;${wrap}">${nl(c.rewardText)}</div>${c.code ? `<span style="display:inline-block;border:2px dashed ${a};padding:7px 18px;font:700 17px 'Courier New',monospace;letter-spacing:3px;color:${ink};${wrap}">${esc(c.code)}</span>` : ""}</td></tr></table></td></tr>` : "";
      const sign = `<tr><td style="background:#fbf6ec;padding:20px 52px 34px;text-align:right"><div style="font:400 26px/1.3 ${SCRIPT};color:${a};${wrap}">${esc(c.signoff)}</div><div style="margin-top:2px;font:400 18px ${SANS};color:#c0504d">&#9829;</div></td></tr>`;
      return withFx(css(H.shell(c, top + review + reward + sign, "handletter"), `.ty-head span{font:italic 400 26px Georgia,serif!important}.ty-pol{animation:tySettle 1.4s cubic-bezier(.2,.9,.3,1) both}@keyframes tySettle{from{opacity:0;transform:rotate(-9deg) translateY(14px)}to{opacity:1;transform:rotate(-3deg)}}@media (max-width:480px){.ty-c{display:block!important;width:100%!important;padding-right:0!important}.ty-polcell{padding:22px 0 0!important}}${NORM}`), a);
    };
  })();
};
