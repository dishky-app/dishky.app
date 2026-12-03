/**
 * sections — how the editors' content fields are grouped into page sections (Header · Hero · Page sections · Footer…).
 *   Website:  the content schema has one block per page section, but "brand" and "chrome" mix header and footer fields,
 *             so they are split here by field key. buildSiteGroups(schema) → [{ id, label, hint, entries: [{ id, key, label, fields }] }]
 *   E-mail:   the schema is one flat list, so fields are bucketed by key. buildEmailGroups(fields) → [{ id, label, hint, fields }]
 * Only the display is grouped — values are still read and written through the original paths (brand.name, hero.title, footerNote…).
 */

/** group → entries. `keys` limits an entry to some fields of a schema section; no `keys` = the whole section */
const SITE_LAYOUT = [
  { id: "header", label: "Header", hint: "Logo, name and top menu links", entries: [
    { id: "brand-id", key: "brand", label: "Logo & name", keys: ["name", "tagline", "logo", "logoMark", "logoColor"] },
    { id: "nav", key: "chrome", label: "Menu links", keys: ["navHome", "navMenu", "navAbout", "navOffers", "navContact"] },
  ] },
  { id: "hero", label: "Hero", hint: "The big banner at the top of the page", entries: [
    { id: "hero", key: "hero", label: "Hero banner" },
  ] },
  { id: "sections", label: "Page sections", hint: "About, menu, offers, gallery, reviews, contact", entries: [
    { id: "about", key: "about", label: "About us" },
    { id: "menu", key: "menu", label: "Menu" },
    { id: "menu-btn", key: "chrome", label: "Menu “See more” button", keys: ["seeMore"] },
    { id: "offers", key: "offers", label: "Offers" },
    { id: "gallery", key: "gallery", label: "Gallery" },
    { id: "testimonials", key: "testimonials", label: "Guest reviews" },
    { id: "contact", key: "contact", label: "Contact & hours" },
  ] },
  { id: "footer", label: "Footer", hint: "Contact details, social links and footer text", entries: [
    { id: "brand-contact", key: "brand", label: "Contact & social links", keys: ["phone", "email", "address", "mapUrl", "instagram", "facebook", "youtube", "whatsapp"] },
    { id: "footer-text", key: "chrome", label: "Footer text", keys: ["footerAbout", "copyright", "footerNote"] },
  ] },
];

/** where the "Fix" buttons of the publish checklist should land: [group id, entry id] */
export const SITE_FOCUS = {
  name: ["header", "brand-id"], phone: ["footer", "brand-contact"], address: ["footer", "brand-contact"],
  hours: ["sections", "contact"], menu: ["sections", "menu"], images: ["header", "brand-id"],
  headline: ["hero", "hero"], brand: ["header", "brand-id"], contact: ["sections", "contact"],
};

export function buildSiteGroups(schema) {
  const by = Object.fromEntries((schema || []).filter((s) => !s.noEdit).map((s) => [s.key, s]));
  const claimed = {};
  const groups = SITE_LAYOUT.map((g) => ({
    id: g.id, label: g.label, hint: g.hint,
    entries: g.entries.map((e) => {
      const sec = by[e.key];
      if (!sec) return null;
      if (e.keys) (claimed[e.key] = claimed[e.key] || new Set()), e.keys.forEach((k) => claimed[e.key].add(k));
      return { id: e.id, key: e.key, label: e.label, keys: e.keys || null, fields: e.keys ? sec.fields.filter((f) => e.keys.includes(f.key)) : sec.fields };
    }).filter((e) => e && e.fields.length),
  }));
  // fields of "brand" / "chrome" that no entry claims (e.g. added to the schema later) stay reachable in the first entry of that section
  for (const key of Object.keys(claimed)) {
    const left = by[key].fields.filter((f) => !claimed[key].has(f.key));
    if (!left.length) continue;
    for (const g of groups) { const e = g.entries.find((x) => x.key === key); if (e) { e.fields = [...e.fields, ...left]; e.keys = e.keys && [...e.keys, ...left.map((f) => f.key)]; break; } }
  }
  // whole sections that are not listed above (new sections) go under "Page sections"
  const used = new Set(SITE_LAYOUT.flatMap((g) => g.entries.map((e) => e.key)));
  const extra = Object.values(by).filter((s) => !used.has(s.key)).map((s) => ({ id: s.key, key: s.key, label: s.label, keys: null, fields: s.fields }));
  if (extra.length) { const g = groups.find((x) => x.id === "sections"); g.entries = [...g.entries, ...extra]; }
  return groups.filter((g) => g.entries.length);
}

/** e-mail: field key → group id. Anything not listed is body content. */
const EMAIL_LAYOUT = [
  { id: "header", label: "Header", hint: "Subject, preview text, name, logo and brand colour", keys: ["subject", "preheader", "brand", "logo", "accent"] },
  { id: "hero", label: "Hero", hint: "Banner picture and main headline", keys: ["heroImage", "kicker", "badge", "headline", "eventName", "offer", "greeting", "intro"] },
  { id: "body", label: "Body", hint: "The message and details of this email", keys: null },
  { id: "cta", label: "Button", hint: "The main call-to-action button", keys: ["ctaText", "ctaLink"] },
  { id: "footer", label: "Footer", hint: "Address, links and footer text", keys: ["address", "phone", "website", "unsubscribe", "visitText", "unsubText", "footerNote"] },
];

export function buildEmailGroups(fields) {
  const named = new Set(EMAIL_LAYOUT.flatMap((g) => g.keys || []));
  return EMAIL_LAYOUT.map((g) => ({
    id: g.id, label: g.label, hint: g.hint,
    fields: g.keys ? (fields || []).filter((f) => g.keys.includes(f.key)) : (fields || []).filter((f) => !named.has(f.key)),
  })).filter((g) => g.fields.length);
}
