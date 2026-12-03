/**
 * CMS render tests — run:  node test/cms-render.test.js
 * Renders every website + email template with default, empty, hostile and very long content and fails on:
 * stray editor markers, "undefined"/"NaN" text, unescaped HTML, unknown editable paths, a missing "See more" button.
 * If Playwright is installed it also checks phone widths for sideways scrolling.
 */
const S = require("../src/modules/cms/siteTemplates.js");
const E = require("../src/modules/cms/emailTemplates.js");
let bad = 0;
const fail = (m) => { bad++; console.log("FAIL", m); };
const XSS = `<script>alert(1)</script>"><img src=x onerror=alert(2)>\u0001a.b\u0002x\u0003\u0006`;
const fillAll = (o, v) => Array.isArray(o) ? o.map((x) => fillAll(x, v)) : o && typeof o === "object" ? Object.fromEntries(Object.entries(o).map(([k, x]) => [k, fillAll(x, v)])) : typeof o === "string" ? v : o;
const get = (o, p) => p.split(".").reduce((a, k) => (a == null ? undefined : a[k]), o);
const check = (id, label, h) => {
  if (/[\u0001-\u0006]/.test(h)) fail(`${id} ${label}: stray marker`);
  if (/undefined|\[object|NaN</.test(h.replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/g, ""))) fail(`${id} ${label}: undefined/NaN text`);
  if (/<script>alert|<img src=x/.test(h)) fail(`${id} ${label}: unescaped HTML`);
};
for (const t of S.TEMPLATES) {
  const base = t.content;
  const variants = { default: null, empty: { content: fillAll(base, "") }, xss: { content: fillAll(base, XSS) }, long: { content: fillAll(base, "W".repeat(5000)) } };
  for (const [vn, site] of Object.entries(variants)) for (const page of ["home", "menu", "about", "contact"]) for (const mode of [{}, { preview: true }, { preview: true, edit: true }]) {
    try { check(t.id, `${vn}/${page}/${JSON.stringify(mode)}`, S.renderSite(t.id, site, { ...mode, page, menuUrl: "https://x.test/r?browse=1" })); } catch (e) { fail(`${t.id} ${vn}/${page} threw ${e.message}`); }
  }
  const menuPage = S.renderSite(t.id, null, { page: t.pages === "multi" ? "menu" : "all", menuUrl: "https://x.test/r?browse=1" });
  if (!/class="btn see-more-btn" href="https:\/\/x\.test\/r\?browse=1"/.test(menuPage)) fail(`${t.id}: no "See more" button on the menu`);
  const c = S.cleanContent(t.content);
  const h = S.renderSite(t.id, { content: t.content }, { preview: true, page: "all" });
  for (const p of new Set([...h.matchAll(/data-(?:f|img)="([^"]+)"/g)].map((x) => x[1]))) if (!p.includes("'") && get(c, p) === undefined) fail(`${t.id}: editable path ${p} is not in the content`);
}
for (const t of E.templates) {
  const base = t.defaults || {};
  for (const [vn, c] of Object.entries({ default: null, empty: fillAll(base, ""), xss: fillAll(base, XSS), long: fillAll(base, "W".repeat(5000)) })) for (const o of [{}, { preview: true }]) {
    try { check(t.id, `${vn}/${JSON.stringify(o)}`, E.renderEmail(t, c, o)); } catch (e) { fail(`${t.id} ${vn} threw ${e.message}`); }
  }
}
/* extras: images, blocks, social links, themes, merge tags — on every template, with hostile input */
for (const t of E.templates) {
  const evil = "<img src=x onerror=alert(1)>";
  const c = { ...t.defaults, couponCode: "SAVE20", theme: "dark",
    images: [{ src: "https://x.test/a.jpg", alt: evil, link: "javascript:alert(1)", position: "top" }],
    blocks: [{ type: "text", heading: evil, text: "Hi {{first_name}} {{coupon_code}}", position: "1" }, { type: "button", buttonText: "Go", url: "javascript:alert(1)", position: "bottom" }, { type: "video", image: "https://x.test/v.jpg", url: "https://x.test", alt: evil, position: "bottom" }, { type: "divider" }, { type: "spacer", height: "l" }, { type: "social" }],
    social: [{ network: "instagram", url: "https://instagram.com/x" }, { network: "facebook", url: "javascript:alert(1)" }] };
  try {
    const h = E.mergeTags(E.renderEmail(t, c), E.sampleVars(E.clean(t, c)));
    if (/javascript:|<img src=x|cms-body|\{\{/i.test(h)) fail(`${t.id} extras leaked unsafe/unfilled markup`);
    if (!/instagram\.com/.test(h) || /facebook\.com|>Facebook</.test(h)) fail(`${t.id} social row wrong`);
    if ((h.match(/x\.test\/a\.jpg/g) || []).length !== 1) fail(`${t.id} extra image missing`);
  } catch (e) { fail(`${t.id} extras threw ${e.message}`); }
}
/* free picture layers (website): hostile input is neutralised, published pages carry no editor markup */
for (const t of S.TEMPLATES.slice(0, 3)) {
  const evil = "<img src=x onerror=alert(1)>";
  const content = { ...t.content, layers: [{ src: "https://x.test/a.jpg", alt: evil, link: "javascript:alert(1)", x: 500, y: -50, w: 999, opacity: 0, rotate: 999 }, { src: "javascript:alert(1)" }] };
  const pub = S.renderSite(t.id, { content }, { preview: false, page: "all" });
  if (!/class="cms-layer"/.test(pub) || /javascript:alert|<img src=x|data-layer|cms-hd/.test(pub)) fail(`${t.id} published layers unsafe`);
  if (!/left:100%;top:0px;width:100%/.test(pub) || !/opacity:0\.05/.test(pub) || !/rotate\(180deg\)/.test(pub)) fail(`${t.id} layer values not clamped`);
  if (!/data-layer="0"/.test(S.renderSite(t.id, { content }, { preview: true, page: "all" }))) fail(`${t.id} editor layer missing`);
}
(async () => {
  let chromium; try { ({ chromium } = require("playwright")); } catch { /* optional */ }
  if (chromium) {
    const b = await chromium.launch();
    for (const [w, items] of [[390, S.TEMPLATES.map((t) => ({ id: t.id, html: S.renderSite(t.id, null, { preview: true, page: "all" }) }))], [360, E.templates.map((t) => ({ id: t.id, html: E.renderEmail(t, null, { preview: true }) }))]]) {
      const p = await b.newPage({ viewport: { width: w, height: 800 } });
      for (const it of items) { await p.setContent(it.html.replace(/<link[^>]*googleapis[^>]*>/g, "")); const ov = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (ov > 2) fail(`${it.id}: ${ov}px sideways overflow at ${w}px`); }
    }
    await b.close();
  } else console.log("(Playwright not installed — skipped phone-width checks)");
  console.log(bad ? `${bad} failure(s)` : "All CMS render checks passed");
  process.exit(bad ? 1 : 0);
})();
