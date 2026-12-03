/**
 * emailDesignsB.js — bespoke designs for five templates, each with its own layout, palette, type and UX:
 *   reservation-confirmed  CONCIERGE itinerary   deep teal + brass, confirmation badge, vertical timeline, map block   (premium / minimal)
 *   welcome-subscriber     ONBOARDING stepper    split photo/text hero, big numerals, punched coupon, orange + green   (premium / balanced)
 *   birthday-treat         CONFETTI PARTY        pink→violet page, floating balloons, circular cake photo, scalloped voucher (ultra / rich)
 *   loyalty-rewards        MEMBERSHIP CARD       graphite metal card face, emerald progress, claim / locked reward tiles (premium / balanced)
 *   we-miss-you            CINEMATIC full-bleed  tall photo + handwritten message, dusk blue + peach, quiet list          (premium / minimal)
 * Every existing schema key / default is kept; new fields are appended. Text values are only ever esc()/nl()'d (click-to-edit markers).
 */
module.exports = function designs(targets, M, H) {
  const { F, esc, nl, color, safeUrl, tint, LAYOUTS } = H;
  const { band, reel, cta, eyebrow, text, rule, rgba, has, UN, MX, MXP, IMG, VID, SANS, SERIF, wrap } = M;
  const get = (id) => targets.find((t) => t.id === id);
  const plain = (v) => String(v == null ? "" : v).replace(/\u0001[\w.]+\u0002([\s\S]*?)\u0003/g, "$1");
  const num = (v) => parseInt(plain(v).replace(/[^\d]/g, ""), 10) || 0;
  const lvl = (c) => (c.motion === "minimal" || c.motion === "rich" ? c.motion : "balanced");
  const design = (f) => ({ ...f, group: "design" });
  const MOTIONS = [{ value: "minimal", label: "Minimal — soft fade only" }, { value: "balanced", label: "Balanced — reveals, pulse" }, { value: "rich", label: "Rich — everything moves" }];
  const motionField = (def) => design({ key: "motion", label: "Animation", type: "select", options: MOTIONS, def });
  const extend = (t, fields, defs) => { t.schema = [...t.schema, ...fields]; t.defaults = { ...t.defaults, ...defs }; };
  const finish = (html, a, css) => M.withFx(html, a).replace("</head>", `<style>${css}@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style></head>`);
  const row = (inner, style = "", cls = "") => `<tr><td${cls ? ` class="${cls}"` : ""} style="${style}">${inner}</td></tr>`;
  const SCRIPT = "'Segoe Script','Bradley Hand','Brush Script MT','Lucida Handwriting',cursive";

  /* ═══ 1. RESERVATION CONFIRMED — concierge itinerary ═══ */
  const rc = get("reservation-confirmed");
  if (rc) {
    LAYOUTS.concierge = (a) => ({ page: "#061a1d", width: 620, font: SANS, card: `background:#0e3338;border:1px solid ${rgba(a, 0.45)};border-radius:20px`,
      head: `<tr><td align="center" style="background:#0a2a2e;padding:24px 24px 18px;border-bottom:1px solid ${rgba(a, 0.35)}">@@HEAD@@<div style="font:700 9px ${SANS};letter-spacing:5px;color:${a};margin-top:8px">CONCIERGE &middot; RESERVATION</div></td></tr>`, headColor: a,
      foot: { bg: "#0a2a2e", text: "#7fa3a3", strong: "#f6efe0", link: a, align: "center" } });
    extend(rc, [motionField("minimal"), design(F.image("mapImage", "Map block background photo")), design(F.text("calText", "Calendar button text", { max: 30 })), design(F.url("calLink", "Calendar link")), design(F.text("mapText", "Directions button text", { max: 30 })), design(F.url("mapLink", "Directions link"))],
      { accent: "#c9a45c", motion: "minimal", mapImage: UN(IMG.terrace, 1200), calText: "Add to calendar", calLink: "https://example.com/calendar", mapText: "Get directions", mapLink: "https://maps.google.com" });
    rc.render = function (c) {
      const a = color(c.accent, "#c9a45c"), teal = "#0e3338", glass = "background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);border-radius:14px";
      const items = [["Date", c.date], ["Time", c.time], ["Party", c.guests], ["Seating", c.table], ["Reserved for", c.guestName]].filter((i) => i[1]);
      const tl = items.map((i, n) => `<tr><td width="26" align="center" valign="top" style="background-image:linear-gradient(${rgba(a, 0.35)},${rgba(a, 0.35)});background-size:2px 100%;background-position:center;background-repeat:no-repeat;padding:0"><span style="display:inline-block;width:12px;height:12px;border-radius:50%;background:${a};border:3px solid ${teal};margin-top:3px">&nbsp;</span></td><td style="padding:0 0 ${n < items.length - 1 ? 20 : 2}px 14px"><div style="font:700 10px ${SANS};letter-spacing:3px;text-transform:uppercase;color:${a}">${i[0]}</div><div style="font:400 21px/1.3 ${SERIF};color:#f6efe0;margin-top:3px;${wrap}">${esc(i[1])}</div></td></tr>`).join("");
      const badge = `<div class="${lvl(c) === "rich" ? "fx-float" : "fx-fade"}" style="width:74px;height:74px;line-height:70px;margin:0 auto;border-radius:50%;border:2px solid ${a};background:${rgba(a, 0.12)};color:${a};font:400 36px/70px ${SANS};text-align:center">&#10003;</div>`;
      const hero = row(`${badge}${eyebrow("Booking confirmed", a, "margin-top:20px;")}${c.headline ? `<h1 style="margin:10px 0 0;font:400 31px/1.2 ${SERIF};color:#f6efe0;${wrap}">${esc(c.headline)}</h1>` : ""}${text(c.message, "#a9c4c4", 15, "max-width:440px;margin-left:auto;margin-right:auto;")}`, `padding:44px 32px 26px;text-align:center;background:linear-gradient(180deg,#0a2a2e 0%,${teal} 100%)`);
      const itin = row(`<div style="${glass};padding:26px 24px 20px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${tl}</table>${c.reference ? `<div style="margin-top:18px;padding-top:14px;border-top:1px dashed ${rgba(a, 0.4)};font:700 12px ${SANS};letter-spacing:3px;color:#a9c4c4;text-align:center">REF &nbsp;<span style="color:${a};font-size:15px;letter-spacing:2px;${wrap}">${esc(c.reference)}</span></div>` : ""}</div>`, "padding:6px 24px 14px");
      const grid = "linear-gradient(rgba(255,255,255,.07) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.07) 1px,transparent 1px)";
      const map = row(`<div style="border-radius:14px;overflow:hidden;border:1px solid rgba(255,255,255,.12)"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td${has(c.mapImage) ? ` background="${safeUrl(c.mapImage)}"` : ""} bgcolor="#0a2a2e" style="background-color:#0a2a2e;background-image:${grid},linear-gradient(180deg,${rgba("#061a1d", 0.82)},${rgba("#0a2a2e", 0.9)})${has(c.mapImage) ? `,url(${safeUrl(c.mapImage).replace(/[()\s]/g, "")})` : ""};background-size:28px 28px,28px 28px,cover${has(c.mapImage) ? ",cover" : ""};background-position:center;padding:26px 22px;text-align:center"><div style="font-size:28px;line-height:1">&#128205;</div><div style="font:400 19px/1.4 ${SERIF};color:#f6efe0;margin-top:6px;${wrap}">${esc(c.brand)}</div><div style="font:400 13px/1.6 ${SANS};color:#c3d6d6;${wrap}">${esc(c.address)}${c.phone ? ` &middot; ${esc(c.phone)}` : ""}</div></td></tr></table></div>`, "padding:0 24px 14px");
      const ghost = (t, l) => t ? `<td align="center" style="padding:0 5px"><table role="presentation" cellpadding="0" cellspacing="0" width="100%"><tr><td align="center" style="border:1px solid ${rgba(a, 0.6)};border-radius:10px;background:rgba(255,255,255,.04)"><a href="${safeUrl(l)}" style="display:block;padding:13px 8px;color:${a};font:700 12px ${SANS};letter-spacing:2px;text-transform:uppercase;text-decoration:none">${esc(t)}</a></td></tr></table></td>` : "";
      const acts = (c.calText || c.mapText) ? row(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${ghost(c.calText, c.calLink)}${ghost(c.mapText, c.mapLink)}</tr></table>`, "padding:0 19px 10px") : "";
      const foot = row(`${c.note ? `<div style="${glass};padding:14px 18px;text-align:left;font:400 13px/1.7 ${SANS};color:#a9c4c4;${wrap}"><span style="color:${a}">&#9432;</span>&nbsp; ${nl(c.note)}</div>` : ""}${cta(c.ctaText, c.ctaLink, a, "#0a2a2e", 10, "", "")}`, "padding:6px 24px 34px;text-align:center");
      return finish(H.shell(c, hero + itin + map + acts + foot, "concierge"), a, `@media (max-width:480px){.cn{padding-left:12px!important;padding-right:12px!important}}`);
    };
  }

  /* ═══ 2. WELCOME — onboarding stepper ═══ */
  const ws = get("welcome-subscriber");
  if (ws) {
    LAYOUTS.onboard = (a) => ({ page: "#1f3d2b", width: 640, font: "'Trebuchet MS',Arial,sans-serif", card: "background:#fffaf2;border-radius:8px",
      head: `<tr><td style="background:#fffaf2;padding:22px 30px 18px;border-bottom:1px solid #eadfcb"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td>@@HEAD@@</td><td align="right"><span style="display:inline-block;background:${a};color:#ffffff;font:700 10px Arial;letter-spacing:3px;padding:6px 12px;border-radius:99px">WELCOME</span></td></tr></table></td></tr>`, headColor: "#1f3d2b",
      foot: { bg: "#1f3d2b", text: "#a8c2b0", strong: "#fffaf2", link: "#f6a15c", align: "left" } });
    extend(ws, [motionField("balanced"), design(F.text("stepsTitle", "Steps heading", { max: 60 })), design(F.text("couponLabel", "Coupon small heading", { max: 40 }))],
      { accent: "#ea7a1c", motion: "balanced", heroImage: UN(IMG.brunch, 900), stepsTitle: "Your first three steps", couponLabel: "Your first-visit treat" });
    ws.render = function (c) {
      const a = color(c.accent, "#ea7a1c"), green = "#1f3d2b", cream = "#fffaf2", m = lvl(c) !== "minimal";
      const k = (x) => (m ? x : "");
      const photoCell = has(c.heroImage) ? `<td class="split" width="50%" valign="top"${` background="${safeUrl(c.heroImage)}"`} bgcolor="${green}" style="width:50%;height:330px;background-color:${green};background-image:linear-gradient(0deg,${rgba(green, 0.25)},${rgba(green, 0)}),url(${safeUrl(c.heroImage).replace(/[()\s]/g, "")});background-size:cover;background-position:center;font-size:0;line-height:0">&nbsp;</td>` : "";
      const hero = row(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${photoCell}<td class="split" ${photoCell ? 'width="50%"' : ""} valign="middle" style="padding:34px 28px;text-align:left;background:${cream}"><div class="${k("fx-up")}">${eyebrow("Step 0 · You're in", a)}${c.headline ? `<h1 style="margin:12px 0 0;font:800 29px/1.15 'Trebuchet MS',Arial,sans-serif;color:${green};${wrap}">${esc(c.headline)}</h1>` : ""}${rule(a, 44).replace("margin:16px auto 0", "margin:16px 0 0")}${text(c.intro, "#5b6b5f", 15, "text-align:left;")}</div></td></tr></table>`, "padding:0");
      const perks = (c.perks || []).filter((p) => p && (p.title || p.text));
      const steps = perks.map((p, i) => `<tr class="${k("fx-up")}"><td width="64" valign="top" style="padding:0 0 22px;font:italic 800 52px/1 Georgia,serif;color:${a}">${i + 1}</td><td valign="top" style="padding:6px 0 22px;border-left:2px dashed ${rgba(green, 0.25)};padding-left:18px;text-align:left"><div style="font:700 16px ${SANS};color:${green};${wrap}"><span style="font-size:20px">${esc(p.emoji)}</span>&nbsp; ${esc(p.title)}</div><div style="margin-top:4px;font:400 13.5px/1.65 ${SANS};color:#5b6b5f;${wrap}">${esc(p.text)}</div></td></tr>`).join("");
      const stepBlock = steps ? row(`${c.stepsTitle ? `<div style="font:700 11px ${SANS};letter-spacing:4px;text-transform:uppercase;color:${a};margin-bottom:18px;text-align:left">${esc(c.stepsTitle)}</div>` : ""}<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${steps}</table>`, "padding:14px 30px 4px") : "";
      const punch = `radial-gradient(circle at 0 50%,${cream} 0,${cream} 13px,transparent 14px),radial-gradient(circle at 100% 50%,${cream} 0,${cream} 13px,transparent 14px)`;
      const coupon = row(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td bgcolor="${a}" style="background-color:${a};background-image:${punch};border-radius:12px;padding:28px 36px;text-align:center">${c.couponLabel ? `<div style="font:700 10px ${SANS};letter-spacing:4px;text-transform:uppercase;color:#ffe9d2">${esc(c.couponLabel)}</div>` : ""}<div style="font:800 22px/1.3 'Trebuchet MS',Arial,sans-serif;color:#ffffff;margin-top:8px;${wrap}">${esc(c.offerText)}</div>${c.code ? `<table role="presentation" align="center" cellpadding="0" cellspacing="0" style="margin:16px auto 0"><tr><td class="${k("fx-pulse")}" style="background:#ffffff;border-radius:6px;padding:10px 22px;font:700 20px 'Courier New',monospace;letter-spacing:5px;color:${green};border:2px dashed ${green}">${esc(c.code)}</td></tr></table>` : ""}</td></tr></table>`, "padding:18px 22px 6px");
      const go = row(cta(c.ctaText, c.ctaLink, green, "#ffffff", 8, "", k("fx-pulse")), "padding:2px 30px 34px;text-align:center");
      return finish(H.shell(c, hero + stepBlock + coupon + go, "onboard"), a, `@media (max-width:480px){.split{display:block!important;width:100%!important;box-sizing:border-box}td.split[background],td.split[bgcolor]{height:220px!important}}`);
    };
  }

  /* ═══ 3. BIRTHDAY — confetti party ═══ */
  const bt = get("birthday-treat");
  if (bt) {
    LAYOUTS.confetti = (a) => ({ page: "linear-gradient(160deg,#ff6fb1 0%,#b45cf0 55%,#6d5bf5 100%)", width: 620, font: "'Trebuchet MS',Arial,sans-serif", card: "background:#ffffff;border-radius:32px",
      head: `<tr><td align="center" style="background:linear-gradient(90deg,#ff6fb1,#b45cf0,#6d5bf5);padding:12px 10px;font-size:22px;letter-spacing:12px;color:#ffffff"><span class="pb1">&#127881;</span><span class="pb2">&#127880;</span><span class="pb3">&#127874;</span><span class="pb2">&#127880;</span><span class="pb1">&#127881;</span></td></tr><tr><td align="center" style="padding:22px 24px 0">@@HEAD@@</td></tr>`, headColor: a,
      foot: { bg: "#7a3fd8", text: "#e6d4ff", strong: "#ffffff", link: "#ffffff", align: "center" } });
    extend(bt, [motionField("rich"), design(F.image("heroImage", "Cake photo (shown in a circle)")), design(F.url("partyVideo", "Party video (MP4 — plays in Apple Mail / iOS Mail)")), design(F.image("partyPoster", "Video poster photo")), design(F.text("videoCaption", "Video caption", { max: 100 }))],
      { accent: "#ec4899", motion: "rich", heroImage: UN(IMG.cake, 700), partyVideo: MX(VID.room), partyPoster: MXP(VID.room), videoCaption: "A candle, a song and your favourite table." });
    bt.render = function (c) {
      const a = color(c.accent, "#ec4899"), m = lvl(c) !== "minimal", rich = lvl(c) === "rich", k = (x) => (m ? x : "");
      const fl = (e, cls, size = 54) => `<td class="pbs" align="center" valign="middle" width="25%" style="font-size:${size}px;line-height:1"><span class="${rich ? cls : ""}" style="display:inline-block">${e}</span></td>`;
      const circle = `<div class="${k("fx-up")}" style="width:236px;height:236px;margin:0 auto;border-radius:50%;padding:6px;background:linear-gradient(135deg,#ff6fb1,#ffd34d,#6d5bf5)"><img src="${safeUrl(c.heroImage)}" alt="" width="224" height="224" style="display:block;width:224px;height:224px;border-radius:50%;object-fit:cover;border:5px solid #ffffff"></div>`;
      const hero = row(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${fl("&#127880;", "pb2", 58)}<td align="center" width="50%">${has(c.heroImage) ? circle : `<div style="font-size:90px">&#127874;</div>`}</td>${fl("&#127880;", "pb3", 58)}</tr></table>${c.headline ? `<h1 class="${k("fx-up2")} h1big" style="margin:22px 0 0;font:800 44px/1.05 'Trebuchet MS',Arial,sans-serif;color:${a};text-shadow:3px 3px 0 #ffe3f1;${wrap}">${esc(c.headline)}</h1>` : ""}<div class="${k("fx-up3")}">${text(c.message, "#6b5b78", 16, "max-width:430px;margin-left:auto;margin-right:auto;")}</div>`, "padding:24px 24px 10px;text-align:center");
      const video = reel({ video: c.partyVideo, poster: c.partyPoster, solid: "#ffffff", h: 250, caption: c.videoCaption ? text(c.videoCaption, "#8a6fa0", 14, `font-family:${SERIF};font-style:italic;`) : "" });
      const scal = (top) => `<tr><td style="height:10px;line-height:10px;font-size:0;background-color:#ff6fb1;background-image:radial-gradient(circle at 10px ${top ? 0 : 10}px,#ffffff 0,#ffffff 7px,transparent 8px);background-size:20px 10px;background-repeat:repeat-x">&nbsp;</td></tr>`;
      const voucher = row(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="${k("fx-up")}" style="filter:drop-shadow(0 8px 14px rgba(180,92,240,.35))">${scal(true)}<tr><td bgcolor="${a}" style="background-color:${a};background-image:linear-gradient(135deg,${a} 0%,#b45cf0 100%);padding:22px 26px;text-align:center"><div style="font-size:34px;line-height:1">&#127873;</div><div style="font:700 10px ${SANS};letter-spacing:4px;color:#ffe3f1;margin-top:8px">GIFT VOUCHER</div><div style="font:800 25px/1.2 'Trebuchet MS',Arial,sans-serif;color:#ffffff;margin-top:6px;${wrap}">${esc(c.giftTitle)}</div><div style="font:400 14px/1.6 ${SANS};color:#ffeaf5;margin-top:4px;${wrap}">${esc(c.giftText)}</div>${c.code ? `<table role="presentation" align="center" cellpadding="0" cellspacing="0" style="margin:16px auto 0"><tr><td class="${k("fx-pulse")}" style="background:#ffffff;border-radius:10px;padding:11px 24px;font:800 21px 'Courier New',monospace;letter-spacing:5px;color:${a};border:2px dashed ${a};${wrap}">${esc(c.code)}</td></tr></table>` : ""}<div style="margin-top:12px;font:400 12px ${SANS};color:#ffe3f1;${wrap}">${esc(c.validity)}</div></td></tr>${scal(false)}</table>`, "padding:14px 26px 6px");
      const end = row(`${cta(c.ctaText, c.ctaLink, "#ff4f9a", "#ffffff", 999, "", k("fx-pulse"))}${c.signoff ? `<div style="margin-top:18px;font:italic 17px ${SCRIPT};color:#8a6fa0;${wrap}">${esc(c.signoff)}</div>` : ""}<div style="margin-top:20px;font-size:26px;letter-spacing:10px"><span class="${rich ? "pb1" : ""}" style="display:inline-block">&#127882;</span><span class="${rich ? "pb3" : ""}" style="display:inline-block">&#127881;</span><span class="${rich ? "pb2" : ""}" style="display:inline-block">&#127882;</span></div>`, "padding:4px 24px 30px;text-align:center");
      const css = `@keyframes pbF{0%,100%{transform:translateY(0) rotate(-5deg)}50%{transform:translateY(-12px) rotate(6deg)}}.pb1,.pb2,.pb3{display:inline-block;animation:pbF 3.2s ease-in-out infinite}.pb2{animation-delay:-1s}.pb3{animation-delay:-2s;animation-duration:4s}${rich ? "" : ".pb1,.pb2,.pb3{animation:none}"}@media (max-width:480px){.h1big{font-size:34px!important}.pbs{display:none!important}}`;
      return finish(H.shell(c, hero + video + voucher + end, "confetti"), a, css);
    };
  }

  /* ═══ 4. LOYALTY — graphite membership card ═══ */
  const lr = get("loyalty-rewards");
  if (lr) {
    LAYOUTS.graphite = (a) => ({ page: "#0b0d0c", width: 620, font: SANS, card: "background:#151816;border:1px solid #262b28;border-radius:24px",
      head: `<tr><td style="padding:24px 30px 4px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td>@@HEAD@@</td><td align="right"><span style="font:700 10px ${SANS};letter-spacing:3px;color:${a};border:1px solid ${rgba(a, 0.5)};border-radius:99px;padding:5px 11px">MEMBER</span></td></tr></table></td></tr>`, headColor: "#f1f5f2",
      foot: { bg: "#0f1211", text: "#7b867f", strong: "#dfe8e2", link: a, align: "left" } });
    extend(lr, [motionField("balanced"), design(F.text("rewardsTitle", "Rewards heading", { max: 60 })), design(F.text("claimText", "Claim chip text", { max: 16 })), design(F.text("lockedText", "Locked chip text", { max: 16 }))],
      { accent: "#2fd08a", motion: "balanced", rewardsTitle: "Rewards you can claim", claimText: "Claim", lockedText: "Locked" });
    lr.render = function (c) {
      const a = color(c.accent, "#2fd08a"), m = lvl(c) !== "minimal", k = (x) => (m ? x : "");
      const pct = Math.max(0, Math.min(100, num(c.progress))), pts = num(c.points);
      const sheen = "linear-gradient(115deg,transparent 38%,rgba(255,255,255,.08) 50%,transparent 62%)";
      const cardFace = row(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="${k("fx-up")}"><tr><td bgcolor="#1c211e" style="background-color:#1c211e;background-image:${sheen},linear-gradient(135deg,#2e3631 0%,#131715 55%,#1b2a23 100%);border:1px solid #3a423d;border-radius:18px;padding:24px 26px;text-align:left"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td><div style="width:42px;height:30px;border-radius:6px;background:linear-gradient(135deg,#e8d28f,#b8963e);line-height:30px;font-size:0">&nbsp;</div></td><td align="right" style="font:300 22px ${SANS};color:#7b867f;letter-spacing:-2px">)))</td></tr></table><div style="font:700 10px ${SANS};letter-spacing:4px;color:${a};margin-top:22px;${wrap}">${esc(c.tier)}</div><div style="font:800 52px/1.05 ${SANS};color:#f1f5f2;margin-top:6px;letter-spacing:-1px">${esc(c.points)} <span style="font:600 15px ${SANS};color:#8f9a93;letter-spacing:1px">POINTS</span></div><div style="font:400 15px ${SANS};color:#c7d1ca;letter-spacing:3px;margin-top:26px;text-transform:uppercase;${wrap}">${esc(c.memberName)}</div></td></tr></table>`, "padding:14px 24px 8px");
      const bar = row(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="font:700 11px ${SANS};letter-spacing:2px;color:#8f9a93;text-transform:uppercase">Progress</td><td align="right" style="font:800 14px ${SANS};color:${a}">${pct}%</td></tr></table><div style="height:10px;background:#252b28;border-radius:10px;margin:10px 0 8px;overflow:hidden"><div style="width:${pct}%;height:10px;background:linear-gradient(90deg,${tint(a, 0.0)},${tint(a, 0.35)});border-radius:10px;${m ? "animation:barGrow 1.6s cubic-bezier(.22,1,.36,1) both;" : ""}box-shadow:0 0 12px ${rgba(a, 0.6)}">&nbsp;</div></div><div style="font:400 13px ${SANS};color:#a1ada5;${wrap}">${esc(c.toNext)}</div>`, "padding:10px 30px 6px");
      const head = row(`${c.headline ? `<h1 style="margin:0;font:700 25px/1.25 ${SANS};color:#f1f5f2;${wrap}">${esc(c.headline)}</h1>` : ""}${text(c.message, "#a1ada5", 14.5)}`, "padding:12px 30px 6px;text-align:left");
      const rws = (c.rewards || []).filter((r) => r && (r.title || r.cost));
      const tile = (r) => { if (!r) return `<td width="50%"></td>`; const ok = num(r.cost) <= pts, gap = num(r.cost) - pts; return `<td width="50%" valign="top" style="padding:0 5px 10px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="background:${ok ? rgba(a, 0.08) : "#1b1f1d"};border:1px solid ${ok ? rgba(a, 0.45) : "#2a302d"};border-radius:14px;padding:16px 16px 14px;text-align:left"><div style="font:700 15px/1.3 ${SANS};color:${ok ? "#f1f5f2" : "#8f9a93"};${wrap}">${esc(r.title)}</div><div style="font:700 13px ${SANS};color:${ok ? a : "#6d7871"};margin-top:6px;${wrap}">${esc(r.cost)}</div><div style="margin-top:12px"><span style="display:inline-block;font:800 10px ${SANS};letter-spacing:2px;text-transform:uppercase;border-radius:99px;padding:6px 13px;${ok ? `background:${a};color:#06231a` : "border:1px solid #3a423d;color:#7b867f"}">${ok ? `${esc(c.claimText)} &rarr;` : `&#128274; ${esc(c.lockedText)}${gap > 0 ? ` &middot; ${gap}` : ""}`}</span></div></td></tr></table></td>`; };
      let tiles = "";
      for (let i = 0; i < rws.length; i += 2) tiles += `<tr>${tile(rws[i])}${tile(rws[i + 1])}</tr>`;
      const rewards = rws.length ? row(`${c.rewardsTitle ? `<div style="font:700 11px ${SANS};letter-spacing:3px;text-transform:uppercase;color:#7b867f;margin:0 5px 12px;text-align:left">${esc(c.rewardsTitle)}</div>` : ""}<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="table-layout:fixed;width:100%">${tiles}</table>`, "padding:14px 25px 4px", k("fx-up2")) : "";
      const go = row(cta(c.ctaText, c.ctaLink, a, "#06231a", 12, "", k("fx-pulse")), "padding:0 30px 34px;text-align:center");
      return finish(H.shell(c, head + cardFace + bar + rewards + go, "graphite"), a, `@keyframes barGrow{from{width:0}}@media (max-width:480px){.tl td{display:block}}`);
    };
  }

  /* ═══ 5. WE MISS YOU — cinematic full-bleed ═══ */
  const wm = get("we-miss-you");
  if (wm) {
    LAYOUTS.dusk = (a) => ({ page: "#10172e", width: 600, font: "Georgia,'Times New Roman',serif", card: "background:#1b2440;border-radius:0",
      head: `<tr><td align="center" style="background:#1b2440;padding:22px 24px 16px">@@HEAD@@</td></tr>`, headColor: "#f8b88b",
      foot: { bg: "#141b33", text: "#8c97bd", strong: "#f6e7dc", link: "#f8b88b", align: "center" } });
    extend(wm, [motionField("minimal"), design(F.image("heroImage", "Hero photo (full-bleed)")), design(F.url("heroVideo", "Video (MP4 — plays in Apple Mail / iOS Mail)")), design(F.image("heroPoster", "Video poster photo")), design(F.text("videoCaption", "Video caption", { max: 100 })),
      design(F.text("missedTitle", "'What you missed' heading", { max: 60 })), design(F.list("missed", "What you missed", [F.text("title", "Title"), F.text("text", "Short text")], { max: 5, itemLabel: "title" }))],
      { accent: "#f8b88b", motion: "minimal", heroImage: UN(IMG.room, 1400), heroVideo: "", heroPoster: "", videoCaption: "", missedTitle: "What you've missed",
        missed: [{ title: "Twelve new dishes", text: "A menu written around what's fresh this season." }, { title: "The garden terrace", text: "Candlelit tables under the open sky." }, { title: "Sunday brunch", text: "Slow plates, live music, no rush." }] });
    wm.render = function (c) {
      const a = color(c.accent, "#f8b88b"), dusk = "#1b2440", m = lvl(c) !== "minimal", rich = lvl(c) === "rich", k = (x) => (m ? x : "");
      const inner = `<div class="${k("fx-up")}">${c.headline ? `<h1 class="h1big" style="margin:0;font:400 54px/1.05 ${SCRIPT};color:${a};${wrap}">${esc(c.headline)}</h1>` : ""}</div><div class="${k("fx-up2")}">${text(c.message, "#f6e7dc", 16, "max-width:400px;margin-left:auto;margin-right:auto;line-height:1.85;")}</div>`;
      const hero = band({ src: c.heroImage, solid: dusk, top: rgba(dusk, 0.15), mid: rgba(dusk, 0.38), bot: rgba(dusk, 0.72), botFade: dusk, pad: "230px 32px 56px", inner, h: 620, cls: "fx-fade" });
      const video = reel({ video: c.heroVideo, poster: c.heroPoster, solid: dusk, h: 300, caption: c.videoCaption ? text(c.videoCaption, "#c9cfe6", 14, `font-family:${SCRIPT};`) : "" });
      const offer = row(`<div style="font:400 26px/1.3 ${SERIF};color:#f6e7dc;${wrap}">${esc(c.offer)}</div>${c.code ? `<table role="presentation" align="center" cellpadding="0" cellspacing="0" style="margin:16px auto 0"><tr><td class="${rich ? "fx-pulse" : ""}" style="border:1px solid ${rgba(a, 0.7)};border-radius:99px;padding:9px 26px;font:700 14px 'Courier New',monospace;letter-spacing:6px;color:${a};${wrap}">${esc(c.code)}</td></tr></table>` : ""}<div style="margin-top:12px;font:400 12px ${SANS};letter-spacing:1px;color:#8c97bd;${wrap}">${esc(c.validity)}</div>${cta(c.ctaText, c.ctaLink, a, dusk, 99, "", k("fx-pulse")).replace("padding:16px 38px", "padding:21px 64px")}`, `padding:14px 32px 38px;text-align:center;background:${dusk}`);
      const ms = (c.missed || []).filter((x) => x && (x.title || x.text));
      const list = ms.length ? row(`${c.missedTitle ? `<div style="font:700 10px ${SANS};letter-spacing:5px;text-transform:uppercase;color:#8c97bd;margin-bottom:6px">${esc(c.missedTitle)}</div>` : ""}<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${ms.map((x) => `<tr><td width="22" valign="top" style="padding:16px 0;border-top:1px solid ${rgba("#ffffff", 0.1)};color:${a};font-size:10px;line-height:22px">&#9679;</td><td valign="top" style="padding:14px 0;border-top:1px solid ${rgba("#ffffff", 0.1)};text-align:left"><span style="font:400 17px/1.4 ${SERIF};color:#f6e7dc;${wrap}">${esc(x.title)}</span><br><span style="font:400 13px/1.6 ${SANS};color:#98a3c8;${wrap}">${esc(x.text)}</span></td></tr>`).join("")}</table>`, `padding:6px 40px 24px;background:${dusk};text-align:left`) : "";
      const sign = c.signoff ? row(`<div style="font:400 24px/1.3 ${SCRIPT};color:${a};${wrap}">${esc(c.signoff)}</div>`, `padding:6px 32px 40px;text-align:center;background:${dusk}`) : "";
      return finish(H.shell(c, hero + video + offer + list + sign, "dusk"), a, `@media (max-width:480px){.h1big{font-size:42px!important}}`);
    };
  }
};
