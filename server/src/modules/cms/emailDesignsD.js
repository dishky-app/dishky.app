/**
 * emailDesignsD.js — bespoke designs for five templates (each with its own layout, palette, type and UX):
 *   happy-hour       NEON BAR SIGN        near-black, glowing pink/cyan sign, neon-framed photo, bar menu board
 *   feedback-survey  FRIENDLY SURVEY UI   airy blue, team avatar, one question card, big emoji rating buttons
 *   gift-card        PHYSICAL GIFT CARD   champagne foil card on black, redeem-code strip, 3 redeem steps
 *   grand-opening    COUNTDOWN LAUNCH     coral + white, marquee, giant date, photo collage, day cards, map block
 *   holiday-hours    CALM TIMETABLE       sage + off-white, calendar chip, open/closed pills, one soft photo
 * Every earlier schema key + default is kept (saved e-mails keep rendering); new fields are appended (visual ones in the
 * "design" group). Text values are only passed through esc()/nl() so click-to-edit markers survive.
 */
module.exports = function designs(targets, M, H) {
  const { F, esc, nl, color, safeUrl, tint, LAYOUTS } = H;
  const { band, reel, photo, title, rule, rgba, has, UN, MX, MXP, IMG, VID } = M;
  const find = (id) => targets.find((t) => t.id === id);
  const design = (f) => ({ ...f, group: "design" });
  const MOTIONS = [{ value: "minimal", label: "Minimal — soft fade only" }, { value: "balanced", label: "Balanced — reveals, zoom, pulse" }, { value: "rich", label: "Rich — everything moves" }];
  const motionField = (def) => design({ key: "motion", label: "Animation", type: "select", options: MOTIONS, def });
  const lvlOf = (c, def) => (["minimal", "balanced", "rich"].includes(c.motion) ? c.motion : def);
  const css = (html, s) => html.replace("</head>", `<style>${s}\n@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style></head>`);
  const wrapT = "word-break:break-word;overflow-wrap:anywhere;";
  const row = (inner, pad, bg, align = "center", cls = "") => `<tr><td${cls ? ` class="${cls}"` : ""} style="${bg ? `background:${bg};` : ""}padding:${pad};text-align:${align}">${inner}</td></tr>`;

  /* ═════ 1. HAPPY HOUR — neon bar sign ═════ */
  (() => {
    const t = find("happy-hour"); if (!t) return;
    const PINK = "#ff2e93", BG = "#08060f", PANEL = "#120c20";
    LAYOUTS.neonbar = (a) => ({ page: "#030208", width: 600, font: "Arial,Helvetica,sans-serif", card: `background:${BG};border:1px solid #2a1840;border-radius:26px`,
      head: `<tr><td align="center" style="background:${BG};padding:26px 24px 0"><div style="text-shadow:0 0 12px ${a}">@@HEAD@@</div></td></tr>`, headColor: a,
      foot: { bg: "#050310", text: "#7d739c", strong: "#ffd6ea", link: a, align: "center" } });
    t.schema = [...t.schema, motionField("rich"), design(F.image("heroImage", "Cocktail photo (neon frame)")), design(F.url("heroVideo", "Optional video (MP4) instead of the photo")), design(F.image("heroPoster", "Video poster photo"))];
    t.defaults = { ...t.defaults, motion: "rich", heroImage: UN(IMG.cocktail, 1000), heroVideo: "", heroPoster: "" };
    t.render = function render(c) {
      const a = color(c.accent, "#22d3ee"), lvl = lvlOf(c, "rich"), mv = lvl !== "minimal", rich = lvl === "rich";
      const glowP = `0 0 4px #fff,0 0 12px ${PINK},0 0 28px ${PINK},0 0 54px ${PINK}`;
      const sign = row(`<div class="nbox" style="border:2px solid ${PINK};border-radius:22px;padding:30px 14px 28px;box-shadow:0 0 16px ${rgba(PINK, 0.7)},inset 0 0 16px ${rgba(PINK, 0.3)}">
${c.kicker ? `<div style="font:700 12px Arial;letter-spacing:6px;text-transform:uppercase;color:${a};text-shadow:0 0 8px ${a};${wrapT}">${esc(c.kicker)}</div>` : ""}
${c.headline ? `<div class="nflick nh" style="margin:14px 0 8px;font:900 58px/1.02 'Arial Black',Arial,sans-serif;letter-spacing:4px;color:#ffe3f1;text-shadow:${glowP};${wrapT}">${esc(c.headline)}</div>` : ""}
${c.hours ? `<div class="nh2" style="font:900 40px/1.1 'Arial Black',Arial,sans-serif;color:#ffffff;text-shadow:0 0 8px ${a},0 0 24px ${a};${wrapT}">${esc(c.hours)}</div>` : ""}
${c.days ? `<div style="display:inline-block;margin-top:16px;border:1.5px solid ${a};border-radius:999px;padding:6px 18px;font:700 12px Arial;letter-spacing:3px;text-transform:uppercase;color:${a};box-shadow:0 0 12px ${rgba(a, 0.45)};${wrapT}">${esc(c.days)}</div>` : ""}</div>`, "28px 18px 6px", BG);
      const frame = has(c.heroVideo)
        ? reel({ video: c.heroVideo, poster: c.heroPoster, solid: BG, h: 280 })
        : has(c.heroImage) ? row(`<div class="nfloat" style="border:3px solid ${a};border-radius:18px;overflow:hidden;line-height:0;box-shadow:0 0 22px ${a},0 0 54px ${rgba(a, 0.35)}">${photo(c.heroImage, 230, 0, mv)}</div>`, "18px 28px 8px", BG) : "";
      const deals = (c.deals || []).filter((x) => x && (x.name || x.price));
      const board = deals.length ? row(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${PANEL};border:1px dashed ${rgba(a, 0.6)};border-radius:16px"><tr><td style="padding:8px 20px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${deals.map((x, i) => `<tr><td width="22" valign="middle" style="padding:14px 0;border-bottom:1px dotted ${rgba("#ffffff", 0.2)};font:16px Arial;color:${i % 2 ? a : PINK};text-shadow:0 0 8px ${i % 2 ? a : PINK}">&#9733;</td><td style="padding:14px 0;border-bottom:1px dotted ${rgba("#ffffff", 0.2)};font:400 16px/1.4 Arial;color:#f2eefb;text-align:left;${wrapT}">${esc(x.name)}</td><td align="right" style="padding:14px 0 14px 10px;border-bottom:1px dotted ${rgba("#ffffff", 0.2)};font:900 18px Arial;color:${a};text-shadow:0 0 8px ${rgba(a, 0.7)};white-space:nowrap">${esc(x.price)}</td></tr>`).join("")}</table></td></tr></table>`, "14px 24px 6px", BG) : "";
      const foot = row(`${c.note ? `<div style="font:400 12.5px/1.6 Arial;color:#8a82a8;${wrapT}">${nl(c.note)}</div>` : ""}${c.ctaText ? `<table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:22px auto 0"><tr><td class="${rich ? "nglow" : ""}" style="border:2px solid ${PINK};border-radius:999px;box-shadow:0 0 16px ${rgba(PINK, 0.6)}"><a href="${safeUrl(c.ctaLink)}" style="display:inline-block;padding:15px 40px;font:800 13px Arial;letter-spacing:3px;text-transform:uppercase;color:#ffe3f1;text-shadow:0 0 10px ${PINK};text-decoration:none">${esc(c.ctaText)}</a></td></tr></table>` : ""}`, "14px 28px 38px", BG);
      const html = H.shell(c, sign + frame + board + foot, "neonbar");
      return css(html, `
@keyframes nFlick{0%,17%,22%,25%,53%,57%,100%{opacity:1}19%,24%,55%{opacity:.5}}
@keyframes nGlow{0%,100%{box-shadow:0 0 12px ${rgba(PINK, 0.5)}}50%{box-shadow:0 0 30px ${rgba(PINK, 0.95)}}}
@keyframes nFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}
@keyframes nIn{from{opacity:0}to{opacity:1}}
${rich ? ".nflick{animation:nFlick 5s linear infinite}.nglow{animation:nGlow 2.2s ease-in-out infinite}.nfloat{animation:nFloat 5s ease-in-out infinite}" : ""}
${mv ? ".nbox{animation:nIn 1.2s ease both}" : ""}
@media (max-width:480px){.nh{font-size:40px!important}.nh2{font-size:30px!important}}`);
    };
  })();

  /* ═════ 2. FEEDBACK SURVEY — friendly UI ═════ */
  (() => {
    const t = find("feedback-survey"); if (!t) return;
    LAYOUTS.friendly = (a) => ({ page: "#e6f0fb", width: 560, font: "Verdana,Geneva,'Trebuchet MS',sans-serif", card: "background:#ffffff;border-radius:28px;border:1px solid #d4e2f4",
      head: `<tr><td align="center" style="background:#ffffff;padding:26px 24px 0;font-size:0">@@HEAD@@</td></tr>`, headColor: "#1d3557",
      foot: { bg: "#f4f8fd", text: "#8a9bb4", strong: "#3a5078", link: "#3a5078", align: "center" } });
    t.schema = [...t.schema, motionField("minimal"), design(F.image("avatar", "Team photo (small round avatar)")), design(F.text("avatarCaption", "Avatar caption (e.g. the team's name)", { max: 60 }))];
    t.defaults = { ...t.defaults, motion: "minimal", avatar: UN(IMG.rest, 300), avatarCaption: "The kitchen team" };
    t.render = function render(c) {
      const a = color(c.accent, "#10b981"), lvl = lvlOf(c, "minimal"), mv = lvl !== "minimal";
      const sep = String(c.surveyLink || "").includes("?") ? "&" : "?";
      const faces = [["&#128542;", "#fdeceb", "#f4b9b3"], ["&#128577;", "#fef1e3", "#f6cc9a"], ["&#128528;", "#fdf8dc", "#ecdc8a"], ["&#128578;", "#eef8dc", "#c4df8c"], ["&#128525;", tint(a, 0.88), tint(a, 0.45)]];
      const av = has(c.avatar) ? `<div style="font-size:0;line-height:0"><img src="${safeUrl(c.avatar)}" alt="" width="68" height="68" style="display:inline-block;width:68px;height:68px;border-radius:50%;border:4px solid #ffffff;object-fit:cover;box-shadow:0 4px 14px rgba(29,53,87,.18)"></div>${c.avatarCaption ? `<div style="margin-top:8px;font:700 12px Verdana,Arial;color:#3a5078;${wrapT}">${esc(c.avatarCaption)}</div>` : ""}` : "";
      const top = `<tr><td style="padding:18px 24px 16px;text-align:center;background:#ffffff;background-image:linear-gradient(180deg,#e6f0fb 0%,#ffffff 100%)">${av}</td></tr>`;
      const dots = `<div style="font-size:0;line-height:0;margin:0 0 14px"><span style="display:inline-block;width:26px;height:8px;border-radius:8px;background:${a};margin:0 3px"></span><span style="display:inline-block;width:8px;height:8px;border-radius:8px;background:#cfdcec;margin:0 3px"></span><span style="display:inline-block;width:8px;height:8px;border-radius:8px;background:#cfdcec;margin:0 3px"></span></div>`;
      const q = row(`<div class="sv-in">${dots}${c.headline ? `<h1 style="margin:0;font:800 28px/1.25 Verdana,Arial,sans-serif;color:#1d3557;${wrapT}">${esc(c.headline)}</h1>` : ""}${c.message ? `<p style="margin:12px auto 0;max-width:400px;font:400 15px/1.75 Verdana,Arial,sans-serif;color:#51698c;${wrapT}">${nl(c.message)}</p>` : ""}</div>`, "6px 28px 8px", "#ffffff");
      const btns = faces.map((f, i) => `<td width="20%" style="padding:0 4px"><a href="${safeUrl(c.surveyLink)}${sep}rating=${i + 1}" style="display:block;background:${f[1]};border:2px solid ${f[2]};border-radius:18px;padding:12px 0 10px;text-align:center;text-decoration:none"><span style="display:block;font-size:26px;line-height:30px">${f[0]}</span><span style="display:block;margin-top:4px;font:800 17px Verdana,Arial;color:#1d3557">${i + 1}</span></a></td>`).join("");
      const scale = row(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:440px;margin:0 auto"><tr>${btns}</tr></table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:440px;margin:12px auto 0"><tr><td style="padding:0 6px;font:700 11px Verdana,Arial;letter-spacing:1px;text-transform:uppercase;color:#8a9bb4;text-align:left">&larr; ${esc(c.low)}</td><td style="padding:0 6px;font:700 11px Verdana,Arial;letter-spacing:1px;text-transform:uppercase;color:#8a9bb4;text-align:right">${esc(c.high)} &rarr;</td></tr></table>`, "14px 14px 8px", "#ffffff");
      const end = row(`${c.note ? `<div style="font:400 12.5px/1.6 Verdana,Arial;color:#8a9bb4;${wrapT}">${nl(c.note)}</div>` : ""}${c.ctaText ? `<div style="margin-top:14px"><a href="${safeUrl(c.ctaLink)}" style="display:inline-block;border:2px solid ${a};border-radius:999px;padding:10px 24px;font:700 13px Verdana,Arial;color:${a};text-decoration:none">${esc(c.ctaText)}</a></div>` : ""}`, "10px 28px 34px", "#ffffff");
      const html = H.shell(c, top + q + scale + end, "friendly");
      return css(html, `@keyframes svIn{from{opacity:0}to{opacity:1}}${mv ? ".sv-in{animation:svIn 1.2s ease both}" : ".sv-in{animation:svIn .8s ease both}"}@media (max-width:480px){td[width="20%"]{padding:0 2px!important}}`);
    };
  })();

  /* ═════ 3. GIFT CARD — physical champagne card ═════ */
  (() => {
    const t = find("gift-card"); if (!t) return;
    const CH = "#e9d3a0", INK = "#16110a", PG = "#0b0a09";
    LAYOUTS.foilcard = (a) => ({ page: "#000000", width: 600, font: "Georgia,'Times New Roman',serif", card: `background:${PG};border:1px solid #2c2415;border-radius:6px`,
      head: `<tr><td align="center" style="background:${PG};padding:26px 24px 10px">@@HEAD@@<div style="width:54px;height:1px;background:${CH};margin:14px auto 0;line-height:1px;font-size:1px">&nbsp;</div></td></tr>`, headColor: CH,
      foot: { bg: "#070605", text: "#8d8068", strong: CH, link: CH, align: "center" } });
    t.schema = [...t.schema, motionField("rich"), design(F.image("heroImage", "Background photo (behind the headline)")),
      design(F.text("stepsTitle", "Steps heading", { max: 60 })), design(F.list("steps", "How to redeem (3 steps)", [F.text("title", "Step"), F.text("text", "Details")], { max: 3, itemLabel: "title" }))];
    t.defaults = { ...t.defaults, accent: "#d4af6a", motion: "rich", heroImage: UN(IMG.dessert, 1400), stepsTitle: "How to redeem",
      steps: [{ title: "Book a table", text: "Reserve online or call us." }, { title: "Quote your code", text: "Share the code with your server." }, { title: "Enjoy", text: "Food, drinks and dessert included." }] };
    t.render = function render(c) {
      const a = color(c.accent, "#d4af6a"), lvl = lvlOf(c, "rich"), rich = lvl === "rich", mv = lvl !== "minimal";
      const intro = band({ src: c.heroImage, solid: PG, top: rgba(PG, 0.62), mid: rgba(PG, 0.72), bot: rgba(PG, 0.86), botFade: PG, pad: "56px 36px 70px", h: 330,
        inner: `${c.headline ? `<h2 class="${mv ? "gc-up" : ""}" style="margin:0;font:italic 400 32px/1.25 Georgia,serif;color:${CH};${wrapT}">${esc(c.headline)}</h2>` : ""}${c.message ? `<p class="${mv ? "gc-up2" : ""}" style="margin:14px auto 0;max-width:420px;font:400 15px/1.8 Arial,sans-serif;color:#d8cdb6;${wrapT}">${nl(c.message)}</p>` : ""}` });
      const face = `background:#d9b36a;background-image:linear-gradient(135deg,#f7e8bf 0%,#dcb872 28%,#fbf1d2 50%,#c99f55 76%,#8e6d2f 100%)`;
      const card = row(`<table class="${rich ? "gc-float" : ""}" role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;margin:0 auto;${face};border-radius:22px;overflow:hidden;box-shadow:0 30px 60px rgba(0,0,0,.65)">
<tr><td style="padding:0"><div class="${rich ? "gc-gloss" : ""}" style="height:7px;line-height:7px;font-size:1px;background-image:linear-gradient(90deg,rgba(255,255,255,0) 0%,rgba(255,255,255,.9) 50%,rgba(255,255,255,0) 100%);background-size:200% 100%">&nbsp;</div></td></tr>
<tr><td style="padding:24px 28px 0;text-align:left"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="font:700 12px Arial;letter-spacing:5px;color:#4a3714;${wrapT}">${esc(c.cardLabel)}</td><td align="right" style="font-size:28px;line-height:1"><span class="${rich ? "gc-bob" : ""}" style="display:inline-block">&#127872;</span></td></tr></table></td></tr>
<tr><td style="padding:10px 28px 4px;text-align:left"><div class="gc-amt" style="font:700 78px/1.05 Georgia,serif;color:${INK};text-shadow:0 1px 0 rgba(255,255,255,.55);${wrapT}">${esc(c.amount)}</div></td></tr>
<tr><td style="padding:6px 28px 22px;text-align:left"><div style="font:italic 15px/1.6 Georgia,serif;color:#3a2c10;${wrapT}">${esc(c.to)}<br>${esc(c.from)}</div></td></tr>
<tr><td align="center" style="background:${INK};padding:14px 20px"><div style="font:700 15px 'Courier New',monospace;letter-spacing:4px;color:${a};${wrapT}">${esc(c.code)}</div></td></tr></table>
${c.validity ? `<div style="margin-top:16px;font:italic 13px Georgia,serif;color:#9a8c70;${wrapT}">${esc(c.validity)}</div>` : ""}`, "0 20px 34px", PG);
      const steps = (c.steps || []).filter((s) => s && (s.title || s.text));
      const stepsBlock = steps.length ? row(`${title(c.stepsTitle, CH, 24, "font-weight:400;font-style:italic;")}${c.stepsTitle ? rule(a, 40) : ""}<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:22px"><tr>${steps.map((s, i) => `<td width="${Math.floor(100 / steps.length)}%" valign="top" style="padding:0 7px"><div style="width:38px;height:38px;border:1px solid ${a};border-radius:50%;margin:0 auto;font:italic 18px/36px Georgia,serif;color:${a};text-align:center">${i + 1}</div><div style="margin-top:10px;font:700 13px Arial;letter-spacing:1px;color:#f1e7d0;${wrapT}">${esc(s.title)}</div><div style="margin-top:5px;font:400 12.5px/1.55 Arial;color:#9a8f78;${wrapT}">${nl(s.text)}</div></td>`).join("")}</tr></table>`, "6px 24px 30px", PG) : "";
      const btn = row(c.ctaText ? `<table role="presentation" cellpadding="0" cellspacing="0" align="center"><tr><td class="${rich ? "gc-pulse" : ""}" style="background:${a};border-radius:2px"><a href="${safeUrl(c.ctaLink)}" style="display:inline-block;padding:16px 42px;font:700 13px Arial;letter-spacing:3px;text-transform:uppercase;color:${INK};text-decoration:none">${esc(c.ctaText)}</a></td></tr></table>` : "", "0 24px 44px", PG);
      const html = H.shell(c, intro + card + stepsBlock + btn, "foilcard");
      return css(html, `
@keyframes gcUp{from{opacity:0;transform:translateY(20px)}to{opacity:1;transform:none}}
@keyframes gcFloat{0%,100%{transform:translateY(0) rotate(-.6deg)}50%{transform:translateY(-8px) rotate(.6deg)}}
@keyframes gcGloss{0%{background-position:-200% 0}100%{background-position:200% 0}}
@keyframes gcPulse{0%{box-shadow:0 0 0 0 ${rgba(a, 0.55)}}70%{box-shadow:0 0 0 16px ${rgba(a, 0)}}100%{box-shadow:0 0 0 0 ${rgba(a, 0)}}}
@keyframes gcBob{0%,100%{transform:rotate(-8deg)}50%{transform:rotate(8deg)}}
.gc-up{animation:gcUp 1s cubic-bezier(.22,1,.36,1) both}.gc-up2{animation:gcUp 1s .2s cubic-bezier(.22,1,.36,1) both}
.gc-float{animation:gcFloat 6s ease-in-out infinite}.gc-gloss{animation:gcGloss 3.4s linear infinite}.gc-pulse{animation:gcPulse 2.4s ease-out infinite}.gc-bob{animation:gcBob 2.6s ease-in-out infinite}
@media (max-width:480px){.gc-amt{font-size:56px!important}}`);
    };
  })();

  /* ═════ 4. GRAND OPENING — countdown launch ═════ */
  (() => {
    const t = find("grand-opening"); if (!t) return;
    const CO = "#ff5a4d", INK = "#141414";
    LAYOUTS.launch = (a) => ({ page: a, width: 640, font: "'Arial Black',Helvetica,Arial,sans-serif", card: "background:#ffffff;border-radius:30px",
      head: `<tr><td style="background:#ffffff;padding:22px 30px 18px;text-align:left;border-bottom:3px solid ${INK}">@@HEAD@@</td></tr>`, headColor: INK,
      foot: { bg: INK, text: "#b9b9b9", strong: "#ffffff", link: tint(a, 0.4), align: "left" } });
    t.schema = [...t.schema, motionField("rich"), design(F.image("collage2", "Collage photo 2")), design(F.image("collage3", "Collage photo 3")),
      design(F.url("heroVideo", "Video reel (MP4 — plays in Apple Mail / iOS Mail)")), design(F.image("heroPoster", "Video poster photo")),
      design(F.text("cdLabel", "Countdown heading", { max: 40 })), design(F.text("cdDays", "Days", { max: 3 })), design(F.text("cdHours", "Hours", { max: 3 })), design(F.text("cdMins", "Minutes", { max: 3 }))];
    t.defaults = { ...t.defaults, accent: "#ff5a4d", motion: "rich", heroImage: UN(IMG.room, 900), collage2: UN(IMG.pizza, 600), collage3: UN(IMG.dessert, 600), heroVideo: MX(VID.room), heroPoster: MXP(VID.room), cdLabel: "Doors open in", cdDays: "05", cdHours: "12", cdMins: "30" };
    t.render = function render(c) {
      const a = color(c.accent, CO), lvl = lvlOf(c, "rich"), rich = lvl === "rich", mv = lvl !== "minimal";
      const mq = (c.headline ? Array(6).fill(`<span style="padding:0 18px">${esc(c.headline)}</span><span style="color:${INK}">&#10022;</span>`).join("") : "");
      const strip = c.headline ? `<tr><td style="background:${a};padding:12px 0;border-bottom:3px solid ${INK}"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="table-layout:fixed;width:100%"><tr><td style="overflow:hidden;white-space:nowrap;font:900 20px 'Arial Black',Arial;letter-spacing:4px;color:#ffffff"><div class="lc-mq" style="display:inline-block;white-space:nowrap">${mq}${mq}</div></td></tr></table></td></tr>` : "";
      const hero = row(`${c.kicker ? `<div style="display:inline-block;background:${INK};color:#fff;font:700 11px Arial;letter-spacing:4px;text-transform:uppercase;padding:7px 14px;border-radius:999px;${wrapT}">${esc(c.kicker)}</div>` : ""}
${c.headline ? `<div class="lc-up lc-h" style="margin:16px 0 10px;font:900 84px/0.92 'Arial Black',Arial,sans-serif;letter-spacing:-3px;color:${INK};${wrapT}">${esc(c.headline)}</div>` : ""}
${c.date ? `<div class="lc-up2 lc-d" style="display:inline-block;background:${a};color:#ffffff;font:900 34px/1.15 'Arial Black',Arial,sans-serif;letter-spacing:-1px;padding:12px 22px;border-radius:16px;${wrapT}">${esc(c.date)}</div>` : ""}`, "32px 30px 26px", "#ffffff", "left");
      const box = (v, l) => `<td align="center" style="padding:0 5px"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td align="center" style="background:${INK};border-radius:14px;padding:12px 0 9px;width:78px"><div style="font:900 32px/1 'Arial Black',Arial;color:#ffffff">${esc(v)}</div><div style="font:700 9px Arial;letter-spacing:2px;text-transform:uppercase;color:${tint(a, 0.4)};margin-top:5px">${l}</div></td></tr></table></td>`;
      const cd = (c.cdDays || c.cdHours || c.cdMins) ? row(`${c.cdLabel ? `<div style="font:700 11px Arial;letter-spacing:4px;text-transform:uppercase;color:#6b6b6b;margin-bottom:12px;${wrapT}">${esc(c.cdLabel)}</div>` : ""}<table role="presentation" cellpadding="0" cellspacing="0" align="center"><tr>${box(c.cdDays, "Days")}${box(c.cdHours, "Hours")}${box(c.cdMins, "Mins")}</tr></table>`, "4px 24px 26px", "#ffffff") : "";
      const t1 = has(c.heroImage) ? photo(c.heroImage, 292, 20, mv) : "", t2 = has(c.collage2) ? photo(c.collage2, 143, 20, mv) : "", t3 = has(c.collage3) ? photo(c.collage3, 143, 20, mv) : "";
      const collage = (t1 || t2 || t3) ? row(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td width="56%" valign="top" style="padding:0 5px 0 0">${t1}</td><td width="44%" valign="top" style="padding:0 0 0 5px">${t2}${t2 && t3 ? '<div style="height:6px;line-height:6px;font-size:1px">&nbsp;</div>' : ""}${t3}</td></tr></table>`, "0 24px 8px", "#ffffff") : "";
      const msg = c.message ? row(`<p style="margin:0;font:400 16px/1.8 Arial,sans-serif;color:#3d3d3d;text-align:left;${wrapT}">${nl(c.message)}</p>`, "22px 34px 6px", "#ffffff", "left") : "";
      const video = reel({ video: c.heroVideo, poster: c.heroPoster, solid: "#ffffff", h: 290 });
      const offers = (c.offers || []).filter((x) => x && x.text);
      const cardBg = [a, INK, tint(a, 0.8)], cardFg = ["#ffffff", "#ffffff", INK];
      let offerRows = "";
      for (let i = 0; i < offers.length; i += 2) {
        const cell = (x, k) => x ? `<td width="50%" valign="top" style="padding:0 ${k ? 0 : 5}px 10px ${k ? 5 : 0}px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${cardBg[(i + k) % 3]};border-radius:18px"><tr><td style="padding:18px 18px 20px;text-align:left"><div class="${rich ? "lc-num" : ""}" style="font:900 40px/1 'Arial Black',Arial;color:${cardFg[(i + k) % 3]};opacity:.95">${String(i + k + 1).padStart(2, "0")}</div><div style="margin-top:10px;font:700 14.5px/1.45 Arial,sans-serif;color:${cardFg[(i + k) % 3]};${wrapT}">${esc(x.text)}</div></td></tr></table></td>` : `<td width="50%"></td>`;
        offerRows += `<tr>${cell(offers[i], 0)}${cell(offers[i + 1], 1)}</tr>`;
      }
      const offerBlock = offerRows ? row(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${offerRows}</table>`, "18px 24px 4px", "#ffffff") : "";
      const map = (c.place || c.ctaText) ? row(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:3px solid ${INK};border-radius:20px;overflow:hidden"><tr><td align="center" style="height:130px;background-color:#ffe6e2;background-image:linear-gradient(0deg,${rgba(a, 0.22)} 1px,transparent 1px),linear-gradient(90deg,${rgba(a, 0.22)} 1px,transparent 1px);background-size:26px 26px;font-size:46px;line-height:130px"><span class="${rich ? "lc-pin" : ""}" style="display:inline-block">&#128205;</span></td></tr>
<tr><td style="background:#ffffff;padding:16px 20px 20px;text-align:left;border-top:3px solid ${INK}">${c.place ? `<div style="font:800 16px/1.4 Arial,sans-serif;color:${INK};${wrapT}">${esc(c.place)}</div>` : ""}${c.ctaText ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:14px"><tr><td class="${rich ? "lc-pulse" : ""}" style="background:${INK};border-radius:999px"><a href="${safeUrl(c.ctaLink)}" style="display:inline-block;padding:14px 30px;font:900 13px 'Arial Black',Arial;letter-spacing:2px;text-transform:uppercase;color:#ffffff;text-decoration:none">${esc(c.ctaText)}</a></td></tr></table>` : ""}</td></tr></table>`, "12px 24px 30px", "#ffffff") : "";
      const html = H.shell(c, strip + hero + cd + collage + msg + video + offerBlock + map, "launch");
      return css(html, `
@keyframes lcMq{from{transform:translateX(0)}to{transform:translateX(-50%)}}
@keyframes lcUp{from{opacity:0;transform:translateY(24px)}to{opacity:1;transform:none}}
@keyframes lcPin{0%,100%{transform:translateY(0)}50%{transform:translateY(-12px)}}
@keyframes lcPulse{0%{box-shadow:0 0 0 0 ${rgba(INK, 0.5)}}70%{box-shadow:0 0 0 16px ${rgba(INK, 0)}}100%{box-shadow:0 0 0 0 ${rgba(INK, 0)}}}
@keyframes lcNum{0%,100%{transform:scale(1)}50%{transform:scale(1.12)}}
${mv ? ".lc-up{animation:lcUp .9s cubic-bezier(.22,1,.36,1) both}.lc-up2{animation:lcUp .9s .2s cubic-bezier(.22,1,.36,1) both}" : ""}
${rich ? ".lc-mq{animation:lcMq 18s linear infinite}.lc-pin{animation:lcPin 1.6s ease-in-out infinite}.lc-pulse{animation:lcPulse 2.2s ease-out infinite}.lc-num{display:inline-block;transform-origin:left center;animation:lcNum 3s ease-in-out infinite}" : ""}
@media (max-width:480px){.lc-h{font-size:54px!important}.lc-d{font-size:24px!important}}`);
    };
  })();

  /* ═════ 5. HOLIDAY HOURS — calm timetable ═════ */
  (() => {
    const t = find("holiday-hours"); if (!t) return;
    const SAGE = "#7a9b86", DEEP = "#2f4a3b", PAPER = "#fbfaf6";
    LAYOUTS.calm = (a) => ({ page: "#e4eadf", width: 560, font: "'Trebuchet MS',Verdana,sans-serif", card: `background:${PAPER};border-radius:22px;border:1px solid #d3dccb`,
      head: `<tr><td style="background:${PAPER};padding:26px 34px 6px;text-align:left">@@HEAD@@</td></tr>`, headColor: DEEP,
      foot: { bg: "#eef2e9", text: "#7b8a7a", strong: DEEP, link: DEEP, align: "left" } });
    t.schema = [...t.schema, motionField("balanced"), design(F.image("heroImage", "Photo")), design(F.text("dateMonth", "Calendar chip — month", { max: 8 })), design(F.text("dateDay", "Calendar chip — day", { max: 3 }))];
    t.defaults = { ...t.defaults, accent: "#7a9b86", motion: "balanced", heroImage: UN(IMG.terrace, 1000), dateMonth: "Dec", dateDay: "24" };
    t.render = function render(c) {
      const a = color(c.accent, SAGE), lvl = lvlOf(c, "balanced"), mv = lvl !== "minimal", rich = lvl === "rich";
      const chip = (c.dateMonth || c.dateDay) ? `<table role="presentation" cellpadding="0" cellspacing="0" style="border-radius:14px;overflow:hidden;border:1.5px solid ${a};background:#ffffff"><tr><td align="center" style="background:${a};padding:5px 16px;font:700 11px Arial;letter-spacing:2px;text-transform:uppercase;color:#ffffff">${esc(c.dateMonth)}</td></tr><tr><td align="center" style="padding:6px 16px 8px;font:700 30px/1 Georgia,serif;color:${DEEP}">${esc(c.dateDay)}</td></tr></table>` : "";
      const intro = row(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${chip ? `<td width="86" valign="top" style="padding-right:16px">${chip}</td>` : ""}<td valign="middle" style="text-align:left">${c.badge ? `<span style="display:inline-block;border:1px solid ${a};color:${DEEP};font:700 10.5px Arial;letter-spacing:2px;text-transform:uppercase;padding:4px 11px;border-radius:999px;${wrapT}">${esc(c.badge)}</span>` : ""}${c.headline ? `<h1 style="margin:10px 0 0;font:400 28px/1.2 Georgia,'Times New Roman',serif;color:${DEEP};${wrapT}">${esc(c.headline)}</h1>` : ""}</td></tr></table>${c.message ? `<p style="margin:16px 0 0;font:400 15px/1.8 'Trebuchet MS',Verdana,sans-serif;color:#566a5c;text-align:left;${wrapT}">${nl(c.message)}</p>` : ""}`, "14px 34px 8px", PAPER, "left", mv ? "hh-in" : "");
      const pic = has(c.heroImage) ? row(`${photo(c.heroImage, 190, 16, mv)}`, "10px 34px 8px", PAPER) : "";
      const hrs = (c.hours || []).filter((x) => x && (x.day || x.time));
      const pill = (x) => { const s = String(x.time || ""); const closed = /closed/i.test(s), norm = /normal|regular|usual/i.test(s); const bg = closed ? "#f6dfd8" : norm ? "#e8ece4" : tint(a, 0.75), fg = closed ? "#a2402b" : norm ? "#5d6c60" : DEEP, dot = closed ? "#d9644c" : norm ? "#9aa89c" : a; return `<span style="display:inline-block;background:${bg};color:${fg};font:700 13px 'Trebuchet MS',Arial;padding:6px 14px;border-radius:999px;${wrapT}"><span style="color:${dot};font-size:10px">&#9679;</span>&nbsp; ${esc(x.time)}</span>`; };
      const grid = hrs.length ? row(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff;border:1px solid #dfe6d9;border-radius:16px">${hrs.map((x, i) => `<tr><td style="padding:15px 18px;${i ? "border-top:1px solid #e8eee3;" : ""}font:700 14.5px 'Trebuchet MS',Arial;color:${DEEP};text-align:left;${wrapT}">${esc(x.day)}</td><td align="right" style="padding:11px 14px 11px 6px;${i ? "border-top:1px solid #e8eee3;" : ""}">${pill(x)}</td></tr>`).join("")}</table>`, "12px 34px 8px", PAPER) : "";
      const end = row(`${c.note ? `<div style="font:400 13px/1.65 'Trebuchet MS',Arial;color:#6f8174;text-align:left;${wrapT}"><span style="color:${a}">&#9432;</span>&nbsp; ${nl(c.note)}</div>` : ""}${c.ctaText ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:20px"><tr><td class="${rich ? "hh-pulse" : ""}" style="background:${DEEP};border-radius:999px"><a href="${safeUrl(c.ctaLink)}" style="display:inline-block;padding:14px 32px;font:700 13px 'Trebuchet MS',Arial;letter-spacing:1px;color:#ffffff;text-decoration:none">${esc(c.ctaText)}</a></td></tr></table>` : ""}`, "8px 34px 34px", PAPER, "left");
      const html = H.shell(c, intro + pic + grid + end, "calm");
      return css(html, `
@keyframes hhIn{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
@keyframes hhZoom{from{transform:scale(1)}to{transform:scale(1.07)}}
@keyframes hhPulse{0%{box-shadow:0 0 0 0 ${rgba(DEEP, 0.4)}}70%{box-shadow:0 0 0 14px ${rgba(DEEP, 0)}}100%{box-shadow:0 0 0 0 ${rgba(DEEP, 0)}}}
${mv ? ".hh-in{animation:hhIn 1s ease both}.fx-zoom{animation:hhZoom 14s ease-in-out infinite alternate}" : ""}
${rich ? ".hh-pulse{animation:hhPulse 2.6s ease-out infinite}" : ""}`);
    };
  })();
};
