/**
 * emailTemplatesUpgrade.js — gives the 20 earlier e-mail templates the same photo / video / motion treatment as the two
 * cinematic ones, at a DIFFERENT level each, so the gallery spans a range:
 *
 *   polish  classic  = a slim photo hero that fades into the page
 *           premium  = taller hero with headline + a photo strip
 *           ultra    = full-bleed hero, video reel, photo strip and a photo-backed closing band
 *   motion  minimal  = one soft fade-in, nothing moves afterwards
 *           balanced = fade-up reveals + slow photo zoom + pulsing button
 *           rich     = balanced + shimmering accent bar, staggered reveals, floating / blinking details
 *
 * Nothing in a template's own body is rewritten: the wrapper adds media rows before / after it and (for balanced / rich)
 * tags its headings and buttons with animation classes. The owner can change the animation level per e-mail ("Animation"),
 * and every photo / video is an ordinary field, so it can be replaced or cleared (cleared = the band simply disappears).
 * Old saved e-mails have none of the new fields, so they render exactly as before.
 */
module.exports = function upgrade(targets, M, H) {
  const { F, color, tint } = H;
  const { band, reel, photo, fx, cta, eyebrow, title, text, rule, rgba, has, UN, MX, MXP, SANS, SERIF, wrap } = M;
  const I = { rest: "1414235077428-338989a2e8c0", grill: "1555939594-58d7cb561ad1", pasta: "1476224203421-9ac39bcb3327", steak: "1544025162-d76694265947", dessert: "1551024506-0bccd828d307", terrace: "1517248135467-4c7edcad34c4", pizza: "1565299624946-b28f40a0ae38", salad: "1546069901-ba9599a7e63c", sweet: "1567620905732-2d1ec7ab7445", feast: "1504674900247-0877df9cc836", room: "1559339352-11d035aa65de", brunch: "1493770348161-369560ae357d", cocktail: "1514362545857-3bc16c4c7d1b", cake: "1464349095431-e9a21285b5f3" };
  const V = { kitchen: 15875, room: 4672 };
  const strip3 = (a, b, c, la, lb, lc) => [{ image: UN(I[a], 500), label: la }, { image: UN(I[b], 500), label: lb }, { image: UN(I[c], 500), label: lc }];
  const vid = (k) => ({ heroVideo: MX(V[k]), heroPoster: MXP(V[k]) });

  /* id → how far it goes, and its default media */
  const SPEC = {
    "new-menu": { tier: "ultra", motion: "rich", hero: "pasta", kicker: "Fresh this season", title: "A menu written around the market", ...vid("kitchen"), videoKicker: "From the pass", videoCaption: "Every plate starts here — fire, timing and care.", stripTitle: "On the new menu", strip: strip3("grill", "pasta", "dessert", "Charred", "Handmade", "Finished sweet"), closeBg: "terrace", closeTitle: "Come taste it first", closeText: "Tables for the launch week are filling quickly — save yours today.", closeCta: "Reserve a table" },
    "promo-offer": { tier: "premium", motion: "rich", hero: "grill", kicker: "Limited-time offer", title: "Good food. Better price.", stripTitle: "Guest favourites", strip: strip3("pizza", "steak", "sweet", "Wood-fired", "Slow-cooked", "Sweet") },
    "weekend-special": { tier: "premium", motion: "balanced", hero: "brunch", kicker: "This weekend only", title: "Make it a long, lazy one", stripTitle: "On the table", strip: strip3("brunch", "salad", "sweet", "Brunch", "Garden", "Sweets") },
    "event-invite": { tier: "ultra", motion: "balanced", hero: "room", kicker: "You're invited", title: "An evening to remember", ...vid("room"), videoKicker: "The room", videoCaption: "Candlelight, live music and a menu cooked for the night.", stripTitle: "A taste of the night", strip: strip3("rest", "dessert", "terrace", "Dinner", "Dessert", "Terrace"), closeBg: "terrace", closeTitle: "Seats are limited", closeText: "Reply early so we can keep your table close to the stage.", closeCta: "Save my seat" },
    "thank-you": { tier: "classic", motion: "minimal", hero: "room", kicker: "With thanks", title: "It was a pleasure to host you" },
    "reservation-confirmed": { tier: "classic", motion: "minimal", hero: "terrace", kicker: "See you soon", title: "Your table is waiting" },
    "welcome-subscriber": { tier: "premium", motion: "balanced", hero: "rest", kicker: "Welcome", title: "Pull up a chair", stripTitle: "What's cooking", strip: strip3("pizza", "salad", "dessert", "Mains", "Fresh", "Desserts") },
    "birthday-treat": { tier: "ultra", motion: "rich", hero: "cake", kicker: "Happy birthday", title: "Dessert is on us", ...vid("room"), videoKicker: "Celebrate with us", videoCaption: "A candle, a song and your favourite table.", stripTitle: "Sweet things", strip: strip3("cake", "dessert", "sweet", "Cake", "Dessert", "Pancakes"), closeBg: "feast", closeTitle: "Bring your favourite people", closeText: "Your treat is valid all month — the more, the merrier.", closeCta: "Book my celebration" },
    "loyalty-rewards": { tier: "premium", motion: "balanced", hero: "feast", kicker: "Members only", title: "Your rewards are growing", stripTitle: "Ways to spend them", strip: strip3("dessert", "pizza", "cocktail", "Dessert", "Main", "Drink") },
    "we-miss-you": { tier: "premium", motion: "minimal", hero: "room", kicker: "It's been a while", title: "Your table is still here", stripTitle: "Come back to", strip: strip3("pasta", "steak", "dessert", "Pasta", "Grill", "Dessert") },
    "order-receipt": { tier: "classic", motion: "minimal", hero: "feast", kicker: "Thank you", title: "Your order is on its way" },
    "chefs-special": { tier: "ultra", motion: "balanced", hero: "steak", kicker: "Chef's special", title: "One dish. All our attention.", ...vid("kitchen"), videoKicker: "Behind the dish", videoCaption: "Watch it come together, start to finish.", stripTitle: "The craft", strip: strip3("grill", "steak", "salad", "Fire", "Rest", "Fresh"), closeBg: "rest", closeTitle: "Only this week", closeText: "Made in small batches and gone when it's gone.", closeCta: "Order the special" },
    "newsletter": { tier: "premium", motion: "minimal", hero: "terrace", kicker: "The monthly", title: "Stories from our table", stripTitle: "This month", strip: strip3("brunch", "pasta", "dessert", "Brunch", "Pasta", "Sweet") },
    "festival-greeting": { tier: "ultra", motion: "rich", hero: "feast", kicker: "Warm wishes", title: "Celebrate at our table", ...vid("room"), videoKicker: "The festive table", videoCaption: "Lights, laughter and a menu made for sharing.", stripTitle: "Festive favourites", strip: strip3("feast", "sweet", "pizza", "Feast", "Sweets", "Sharing"), closeBg: "room", closeTitle: "Gather the whole family", closeText: "Festive tables are limited — book early.", closeCta: "Reserve for the festival" },
    "catering-packages": { tier: "premium", motion: "balanced", hero: "feast", kicker: "Catering", title: "Great food, wherever you gather", stripTitle: "From our kitchen to your event", strip: strip3("feast", "grill", "salad", "Buffets", "Live grill", "Fresh") },
    "happy-hour": { tier: "classic", motion: "rich", hero: "cocktail", kicker: "Happy hour", title: "Cheers to the evening" },
    "feedback-survey": { tier: "classic", motion: "minimal", hero: "rest", kicker: "Tell us", title: "How did we do?" },
    "gift-card": { tier: "premium", motion: "rich", hero: "dessert", kicker: "The gift of a good meal", title: "Give them a seat at our table", stripTitle: "What it buys", strip: strip3("pasta", "dessert", "cocktail", "Dinner", "Dessert", "Drinks") },
    "grand-opening": { tier: "ultra", motion: "rich", hero: "room", kicker: "Now open", title: "Our doors are open", ...vid("room"), videoKicker: "Step inside", videoCaption: "A new room, a new menu and the same warm welcome.", stripTitle: "A first look", strip: strip3("rest", "pizza", "dessert", "The room", "The food", "The finish"), closeBg: "terrace", closeTitle: "Be among the first", closeText: "Opening-week guests get a welcome treat.", closeCta: "Book opening week" },
    "holiday-hours": { tier: "classic", motion: "balanced", hero: "terrace", kicker: "A quick note", title: "Our holiday hours" },
  };
  const TIER_LABEL = { classic: "Light", premium: "Premium", ultra: "Ultra-premium" }, MOTION_LABEL = { minimal: "minimal motion", balanced: "balanced motion", rich: "rich motion" };
  const dk = "#14100c";
  const lum = (hex) => { const h = String(hex).replace("#", ""), n = h.length === 3 ? h.split("").map((x) => x + x).join("") : h.padEnd(6, "0"); return (0.299 * parseInt(n.slice(0, 2), 16) + 0.587 * parseInt(n.slice(2, 4), 16) + 0.114 * parseInt(n.slice(4, 6), 16)) / 255; };
  const design = (f) => ({ ...f, group: "design" });
  const sel = (key, label, options, def) => design({ key, label, type: "select", options, def });
  const MOTIONS = [{ value: "minimal", label: "Minimal — soft fade only" }, { value: "balanced", label: "Balanced — reveals, zoom, pulse" }, { value: "rich", label: "Rich — everything moves" }];

  for (const t of targets) {
    const s = SPEC[t.id];
    if (!s) continue;
    const accentDef = t.defaults.accent || "#c0392b";
    t.description = `${t.description} ${TIER_LABEL[s.tier]} · ${MOTION_LABEL[s.motion]}.`;
    t.schema = [...t.schema,
      sel("motion", "Animation", MOTIONS, s.motion),
      design(F.image("heroImage", "Hero photo (background)")), design(F.text("heroKicker", "Hero small heading", { max: 50 })), design(F.text("heroTitle", "Hero headline", { max: 80 })),
      design(F.url("heroVideo", "Video reel (MP4 link — plays in Apple Mail / iOS Mail)")), design(F.image("heroPoster", "Video poster photo (shown where video can't play)")),
      design(F.text("videoKicker", "Video small heading", { max: 50 })), design(F.text("videoCaption", "Video caption", { max: 120 })),
      design(F.text("stripTitle", "Photo strip heading", { max: 80 })),
      design(F.list("strip", "Photo strip (3 per row, slow zoom)", [F.image("image", "Photo"), F.text("label", "Label")], { max: 6, itemLabel: "label" })),
      design(F.image("closeBg", "Closing band photo (background)")), design(F.text("closeTitle", "Closing heading", { max: 80 })), design(F.area("closeText", "Closing text", { max: 240 })),
      design(F.text("closeCta", "Closing button text", { max: 40 })), design(F.url("closeLink", "Closing button link"))];
    t.defaults = { ...t.defaults, motion: s.motion, heroImage: M.UN(I[s.hero], 1400), heroKicker: s.kicker, heroTitle: s.title, heroVideo: s.heroVideo || "", heroPoster: s.heroPoster || "", videoKicker: s.videoKicker || "", videoCaption: s.videoCaption || "",
      stripTitle: s.stripTitle || "", strip: s.strip || [], closeBg: s.closeBg ? M.UN(I[s.closeBg], 1400) : "", closeTitle: s.closeTitle || "", closeText: s.closeText || "", closeCta: s.closeCta || "", closeLink: s.closeCta ? "https://example.com/reserve" : "" };

    const orig = t.render;
    t.render = function render(c) {
      const html = orig.call(this, c);
      const open = html.indexOf("<!--cms-body-->"), close = html.indexOf("<!--/cms-body-->");
      if (open < 0 || close < open) return html;
      const lvl = c.motion === "minimal" || c.motion === "rich" ? c.motion : "balanced";
      const a = color(c.accent, accentDef);
      const card = html.match(/max-width:\d+px;([^"]*)"/), bgm = card && card[1].match(/background:\s*(#[0-9a-fA-F]{3,6})/);
      const surf = bgm ? bgm[1] : "#ffffff", onLight = lum(surf) > 0.5, ink = onLight ? "#2b2b2b" : "#f1ebe2", mute = onLight ? "#6b6b6b" : "#b9b1a5";
      const k = (cls) => (lvl === "minimal" ? "" : cls); // animation class only at balanced / rich
      const zoom = lvl !== "minimal";
      const ph = s.tier === "ultra" ? 500 : s.tier === "premium" ? 380 : 290, tsize = s.tier === "ultra" ? 38 : s.tier === "premium" ? 31 : 25;

      /* body: tag the template's own headings and buttons so they animate */
      let body = html.slice(open, close);
      if (lvl !== "minimal") {
        let n = 0;
        body = body.replace(/<(h[1-3])( style=)/g, (m, tag, rest) => `<${tag} class="${lvl === "rich" ? ["fx-up", "fx-up2", "fx-up3"][n++ % 3] : "fx-up"}"${rest}`);
        body = body.replace(/<td style="(background:[^"]*border-radius:999px)"/g, '<td class="fx-pulse" style="$1"');
      }

      /* top rows: shimmer bar (rich), hero photo, video reel, photo strip */
      let top = "";
      if (lvl === "rich") top += `<tr><td class="fx-shine" style="height:4px;line-height:4px;font-size:1px;background:${a};background-image:linear-gradient(90deg,${a} 0%,${tint(a, 0.6)} 50%,${a} 100%)">&nbsp;</td></tr>`;
      if (has(c.heroImage) || c.heroTitle || c.heroKicker) {
        const inner = `${c.heroKicker ? `<div class="${k("fx-up")}">${eyebrow(c.heroKicker, "#ffffff", "opacity:.9;")}</div>` : ""}${c.heroTitle ? `<div class="${k("fx-up2")}">${title(c.heroTitle, "#ffffff", tsize, "font-style:italic;font-weight:400;")}${rule(tint(a, 0.4), 44)}</div>` : ""}`;
        top += band({ src: c.heroImage, solid: has(c.heroImage) ? dk : a, top: rgba(dk, 0.3), mid: rgba(dk, 0.42), bot: rgba(dk, 0.55), botFade: surf, pad: "40px 32px 56px", inner, h: ph, cls: k("fx-fade") });
      }
      const caption = (c.videoKicker || c.videoCaption) ? `${eyebrow(c.videoKicker, a)}${text(c.videoCaption, mute, 15, `font-family:${SERIF};font-style:italic;`)}` : "";
      top += reel({ video: c.heroVideo, poster: c.heroPoster, solid: surf, h: 300, caption });
      const tiles = (c.strip || []).filter((m) => m && (has(m.image) || m.label));
      if (tiles.length) {
        top += `<tr><td style="background:${surf};padding:${c.stripTitle ? "34px 24px 14px" : "20px 24px 0"};text-align:center">${title(c.stripTitle, ink, 24)}${c.stripTitle ? rule(a, 44) : ""}</td></tr>`;
        for (let i = 0; i < tiles.length; i += 3) {
          const cell = (m, j) => m ? `<td width="33%" valign="top" style="padding:0 ${j < 2 ? 4 : 0}px 8px ${j ? 4 : 0}px">${photo(m.image, 140, 8, zoom)}<div style="padding:8px 0 0;font:700 10px ${SANS};letter-spacing:2px;text-transform:uppercase;color:${a};text-align:center;${wrap}">${H.esc(m.label)}</div></td>` : `<td width="33%"></td>`;
          top += `<tr><td style="background:${surf};padding:0 24px 6px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${cell(tiles[i], 0)}${cell(tiles[i + 1], 1)}${cell(tiles[i + 2], 2)}</tr></table></td></tr>`;
        }
        top += `<tr><td style="background:${surf};font-size:0;line-height:0;height:14px">&nbsp;</td></tr>`;
      }

      /* bottom row: photo-backed closing band */
      let bottom = "";
      if (c.closeTitle || c.closeText || has(c.closeBg)) {
        const inner = `<div class="${k("fx-up")}">${title(c.closeTitle, "#ffffff", 28)}${rule(tint(a, 0.4), 44)}${text(c.closeText, "#efe7da", 15, "max-width:420px;margin-left:auto;margin-right:auto;")}${cta(c.closeCta, c.closeLink, a, "#ffffff", 999, "", k("fx-pulse"))}</div>`;
        bottom = band({ src: c.closeBg, solid: dk, top: rgba(dk, 0.7), mid: rgba(dk, 0.66), bot: rgba(dk, 0.8), topFade: surf, pad: "76px 32px 70px", inner });
      }
      return M.withFx(html.slice(0, open) + "<!--cms-body-->" + top + body.slice("<!--cms-body-->".length) + bottom + html.slice(close), a);
    };
  }
};
