/**
 * siteTemplates.js — 20 food-business website templates + the renderer that turns (template, content) into HTML.
 *
 * All templates share ONE content structure (SITE_SCHEMA), so an owner can switch template at any time without
 * re-typing anything. Templates differ in: theme (colours / fonts), layout variants, motion (static | animated) and
 * structure (single page with anchors | multi page).
 *
 *   id            motion     pages    cuisine
 *   saffron       static     single   fine dining
 *   urban-bites   animated   single   fast food / street food
 *   brew-bean     static     multi    café & coffee
 *   spice-route   animated   multi    Indian restaurant
 *   sweet-crumbs  static     single   bakery & desserts
 *   green-plate   animated   single   healthy / vegan
 *   fire-smoke    animated   multi    BBQ & grill (dark)
 *   ocean-catch   static     multi    seafood
 *   sushi-zen     animated   single   Japanese / minimal
 *   napoli        static     single   pizzeria
 *   (11–20 live in siteTemplatesMore.js: midnight-velvet, harvest-table, lantern-house, coral-shack, maison-lumiere,
 *    casa-fiesta, neon-ramen, olive-grove, pressed-juice, chai-adda)
 *
 * Output is a complete HTML document with inline CSS (and, for animated templates, ~15 lines of inline JS for
 * scroll-reveal). Every value is HTML-escaped and every URL validated, so owner-entered content cannot inject script.
 */
const { SKINS } = require("./siteSkins");
const { LIST_JS, LIST_CSS, listMap } = require("./listTools");
const esc = (v) => String(v == null ? "" : v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const nl = (v) => esc(v).replace(/\n/g, "<br>");
/* in the editor preview an image URL carries "\u0006<content path>" (added by wrapContent); it becomes #cmsimg=<path> so the page can tell which field a picture belongs to */
const cssUrl = (u) => url(u).replace(/&#39;/g, "%27").replace(/\(/g, "%28").replace(/\)/g, "%29").replace(/\\/g, "%5C");
const url = (u) => { let s = String(u || "").trim(), m = ""; const i = s.indexOf("\u0006"); if (i >= 0) { m = s.slice(i + 1); s = s.slice(0, i); } return /^(https?:\/\/|mailto:|tel:|\/|#)/i.test(s) ? esc(s) + (m ? `#cmsimg=${m}` : "") : "#"; };
const digits = (v) => String(v || "").replace(/[^\d+]/g, "");
const cssColor = (v, d) => (/^#[0-9a-f]{3,8}$/i.test(String(v || "")) ? v : d);

/* ── field schema (drives the editor) ───────────────────────── */
const T = (key, label, extra = {}) => ({ key, label, type: "text", ...extra });
const A = (key, label, extra = {}) => ({ key, label, type: "textarea", ...extra });
const U = (key, label, extra = {}) => ({ key, label, type: "url", ...extra });
const I = (key, label, extra = {}) => ({ key, label, type: "image", ...extra });
const L = (key, label, items, extra = {}) => ({ key, label, type: "list", items, ...extra });

const CHROME_DEFAULTS = { navHome: "Home", navMenu: "Menu", navAbout: "About", navOffers: "Offers", navContact: "Contact", footerAbout: "Made with fresh ingredients and a lot of love.", copyright: "All rights reserved.", footerNote: "", seeMore: "See more dishes" };
const layersLib = require("./layers");
const SITE_SCHEMA = [
  { key: "brand", label: "Restaurant details", fields: [T("name", "Restaurant name", { max: 60 }), T("tagline", "Tagline", { max: 100 }), I("logo", "Logo image (optional)"), T("logoMark", "Logo letters / emoji (no image)", { max: 4 }), { key: "logoColor", label: "Logo colour", type: "color" }, T("phone", "Phone", { max: 30 }), T("email", "Email", { max: 80 }), A("address", "Address", { max: 200 }), U("mapUrl", "Google Maps link"),
    U("instagram", "Instagram link"), U("facebook", "Facebook link"), U("youtube", "YouTube link"), U("whatsapp", "WhatsApp number")] },
  { key: "chrome", label: "Header & footer", fields: [T("navHome", "Menu link — Home", { max: 20 }), T("navMenu", "Menu link — Menu", { max: 20 }), T("navAbout", "Menu link — About", { max: 20 }), T("navOffers", "Menu link — Offers", { max: 20 }), T("navContact", "Menu link — Contact", { max: 20 }),
    A("footerAbout", "Footer — short description", { max: 220 }), T("copyright", "Footer — copyright line (empty = © year + name)", { max: 80 }), T("footerNote", "Footer — extra line", { max: 100 }), T("seeMore", "Menu — \"See more\" button text (opens your full menu)", { max: 40 })] },
  { key: "hero", label: "Hero (top banner)", fields: [T("title", "Headline", { max: 90 }), A("subtitle", "Sub-heading", { max: 220 }), I("image", "Background / side image"), T("ctaText", "Button text"), U("ctaLink", "Button link"), T("badge", "Small badge text (optional)", { max: 40 })] },
  { key: "about", label: "About us", fields: [T("title", "Section title"), A("text", "Our story", { max: 900 }), I("image", "Photo")] },
  { key: "menu", label: "Menu", fields: [T("title", "Section title"), A("note", "Note under the title (e.g. prices include GST)", { max: 200 }),
    L("categories", "Menu categories", [T("name", "Category name"), L("items", "Dishes", [T("name", "Dish name", { max: 80 }), A("description", "Description", { max: 200 }), T("price", "Price", { max: 20 }), I("image", "Photo (optional)"), T("icon", "Emoji (shown when there is no photo)", { max: 4, noEdit: true }), T("tag", "Tag (e.g. Veg, Spicy, Chef's pick)", { max: 24 })], { max: 40, itemLabel: "name" })], { max: 10, itemLabel: "name" })] },
  { key: "offers", label: "Offers", fields: [T("title", "Section title"), L("items", "Offers", [T("title", "Offer title"), A("text", "Details"), T("code", "Coupon code (optional)")], { max: 6, itemLabel: "title" })] },
  { key: "gallery", label: "Gallery", fields: [T("title", "Section title"), L("images", "Photos", [I("url", "Photo"), T("caption", "Caption")], { max: 12, itemLabel: "caption" })] },
  { key: "testimonials", label: "Guest reviews", fields: [T("title", "Section title"), L("items", "Reviews", [T("name", "Guest name"), A("text", "Review", { max: 300 }), T("rating", "Stars (1-5)", { max: 1, noEdit: true })], { max: 8, itemLabel: "name" })] },
  { key: "contact", label: "Contact & hours", fields: [T("title", "Section title"), A("text", "Message", { max: 300 }), T("buttonText", "Button text (call / directions)"), U("buttonLink", "Reservation link (or leave empty to use phone)"),
    L("hours", "Opening hours", [T("day", "Days"), T("time", "Hours")], { max: 8, itemLabel: "day" }),
    T("formTitle", "Enquiry form title (leave empty to hide the form)", { max: 60 }), T("formButton", "Enquiry form button text", { max: 30 })] },
  { key: "seo", label: "Search engine (SEO)", noEdit: true, fields: [T("title", "Page title", { max: 70 }), A("description", "Description", { max: 160 }), I("shareImage", "Share image (shown when the link is shared)"), I("favicon", "Favicon (small icon in the browser tab)")] },
];

/* ── fonts the owner can pick (kept short on purpose: basic editing only) ── */
const FONTS = [
  { id: "playfair", label: "Playfair Display", stack: "'Playfair Display',Georgia,serif", google: "Playfair+Display:wght@500;700" },
  { id: "lora", label: "Lora", stack: "'Lora',Georgia,serif", google: "Lora:wght@400;700" },
  { id: "poppins", label: "Poppins", stack: "'Poppins',Arial,sans-serif", google: "Poppins:wght@400;600;700" },
  { id: "inter", label: "Inter", stack: "'Inter',Arial,sans-serif", google: "Inter:wght@400;600;700" },
  { id: "montserrat", label: "Montserrat", stack: "'Montserrat',Arial,sans-serif", google: "Montserrat:wght@400;600;700" },
  { id: "oswald", label: "Oswald", stack: "'Oswald',Impact,sans-serif", google: "Oswald:wght@500;700" },
  { id: "pacifico", label: "Pacifico (script)", stack: "'Pacifico',cursive", google: "Pacifico" },
  { id: "merriweather", label: "Merriweather", stack: "'Merriweather',Georgia,serif", google: "Merriweather:wght@400;700" },
  { id: "arial", label: "Arial", stack: "Arial,Helvetica,sans-serif", google: "" },
  { id: "georgia", label: "Georgia", stack: "Georgia,'Times New Roman',serif", google: "" },
];
const fontById = Object.fromEntries(FONTS.map((f) => [f.id, f]));
const hex = (v) => (/^#[0-9a-f]{6}$/i.test(String(v || "")) ? String(v).toLowerCase() : "");
const PATH_RE = /^[A-Za-z0-9_.]{1,80}$/;
/** per-text overrides { "hero.title": { color, font } } — colour must be a hex, font one of FONTS */
function cleanStyles(styles, fonts = fontById) {
  const out = {};
  if (styles && typeof styles === "object") for (const [p, v] of Object.entries(styles).slice(0, 300)) {
    if (!PATH_RE.test(p) || !v || typeof v !== "object") continue;
    const o = {}; if (hex(v.color)) o.color = hex(v.color); if (v.font && fonts[v.font]) o.font = v.font;
    if (Object.keys(o).length) out[p] = o;
  }
  return out;
}

/* ── layout options (template-level editing: structure, not just words) ── */
const SECTION_IDS = ["hero", "menu", "about", "offers", "gallery", "reviews", "contact"];
const SECTION_LABELS = { hero: "Hero banner", menu: "Menu", about: "About us", offers: "Offers", gallery: "Gallery", reviews: "Guest reviews", contact: "Contact & hours" };
const LAYOUT_OPTIONS = {
  header: [["bar", "Bar"], ["center", "Centered"]],
  hero: [["center", "Centered"], ["split", "Split with picture"], ["full", "Full image"]],
  menu: [["cards", "Cards"], ["list", "List"], ["grid", "Compact grid"]],
  radius: [["sharp", "Sharp"], ["soft", "Soft"], ["round", "Round"]],
  logoShape: [["circle", "Circle"], ["rounded", "Rounded square"], ["square", "Square"], ["pill", "Pill"]],
  motion: [["static", "Static"], ["animated", "Animated"]],
};
const RADIUS = { sharp: "0px", soft: "10px", round: "24px" };
const pick = (v, key) => (LAYOUT_OPTIONS[key].some(([k]) => k === v) ? v : "");
function cleanLayout(l) {
  l = l && typeof l === "object" ? l : {};
  const order = Array.isArray(l.order) ? [...new Set(l.order.filter((x) => SECTION_IDS.includes(x)))] : [];
  for (const id of SECTION_IDS) if (!order.includes(id)) order.push(id);
  return { header: pick(l.header, "header"), hero: pick(l.hero, "hero"), menu: pick(l.menu, "menu"), radius: pick(l.radius, "radius"), logoShape: pick(l.logoShape, "logoShape"), motion: pick(l.motion, "motion"), order, hidden: (Array.isArray(l.hidden) ? l.hidden : []).filter((x) => SECTION_IDS.includes(x) && x !== "contact") };
}

/* ── sample content builders ────────────────────────────────── */
const dish = (name, description, price, icon, tag = "") => ({ name, description, price, image: "", icon, tag });
const baseContent = (o) => ({
  brand: { name: "Your Restaurant", tagline: "Fresh food, made with love", logo: "", logoMark: "", logoColor: "", phone: "+91 90000 00000", email: "hello@example.com", address: "12 Main Street, Your City", mapUrl: "https://maps.google.com", instagram: "", facebook: "", youtube: "", whatsapp: "", ...o.brand },
  chrome: { ...CHROME_DEFAULTS },
  hero: { title: "Good food. Good mood.", subtitle: "Come hungry, leave happy.", image: "", ctaText: "See the menu", ctaLink: "", badge: "", ...o.hero },
  about: { title: "Our story", text: "We started with a simple idea: serve honest food made from fresh ingredients, the way it should be. Today our kitchen is still guided by that promise — every dish is cooked to order, every guest is treated like family.", image: "", ...o.about },
  menu: { title: "Our menu", note: "All prices include taxes.", categories: o.categories },
  offers: { title: "Today's offers", items: o.offers || [{ title: "Weekday lunch combo", text: "Any main + drink + dessert at a special price, Monday to Friday 12–3 PM.", code: "" }, { title: "Weekend brunch", text: "Free dessert with every main course on Saturdays and Sundays.", code: "BRUNCH" }] },
  gallery: { title: "From our kitchen", images: [] },
  testimonials: { title: "What guests say", items: [{ name: "Aarav S.", text: "Absolutely loved the food and the service. We'll be back this weekend!", rating: "5" }, { name: "Meera K.", text: "Cozy place, generous portions and really fair prices.", rating: "5" }, { name: "Rohan P.", text: "Great for family dinners. The kids cleaned their plates.", rating: "4" }] },
  contact: { title: "Visit us", text: "Walk in, call ahead or just drop by — we'd love to host you.", buttonText: "Call us", buttonLink: "", hours: [{ day: "Mon – Fri", time: "11:00 AM – 11:00 PM" }, { day: "Sat – Sun", time: "9:00 AM – 12:00 AM" }], formTitle: "Send us a message", formButton: "Send message" },
  seo: { title: "", description: "", shareImage: "", favicon: "" },
});

const TEMPLATES = [
  { id: "saffron", name: "Saffron Classic", cuisine: "Fine dining", motion: "static", pages: "multi", emoji: "", hero: "center", menu: "list", header: "center",
    theme: { bg: "#fbf7f0", surface: "#ffffff", fg: "#2a2118", muted: "#7a6c5c", accent: "#9a6b2f", on: "#ffffff", heading: "'Playfair Display',Georgia,serif", body: "'Lato',Arial,sans-serif", radius: "2px", fonts: "Playfair+Display:wght@500;700&family=Lato:wght@400;700" },
    content: baseContent({ brand: { name: "Saffron & Co.", tagline: "Fine dining, refined" }, hero: { title: "An evening worth savouring", subtitle: "Seasonal tasting menus, a curated wine list and warm, attentive service.", badge: "Est. 2012" },
      categories: [{ name: "Starters", items: [dish("Burrata & Heirloom Tomato", "Basil oil, aged balsamic, sourdough crisp", "₹520", ""), dish("Seared Scallops", "Cauliflower purée, caper raisin, brown butter", "₹690", "", "Chef's pick")] }, { name: "Mains", items: [dish("Herb-crusted Lamb Rack", "Rosemary jus, pommes purée, glazed carrots", "₹1,250", ""), dish("Wild Mushroom Risotto", "Parmesan, truffle oil, microgreens", "₹780", "", "Veg")] }, { name: "Desserts", items: [dish("Dark Chocolate Fondant", "Salted caramel, vanilla bean ice cream", "₹420", "")] }] }) },

  { id: "urban-bites", name: "Urban Bites", cuisine: "Fast food & street food", motion: "animated", pages: "multi", emoji: "", hero: "full", menu: "grid", header: "bar",
    theme: { bg: "#fff8e7", surface: "#ffffff", fg: "#1b1b1b", muted: "#6b6b6b", accent: "#ff3d2e", on: "#ffffff", heading: "'Bangers','Impact',sans-serif", body: "'Poppins',Arial,sans-serif", radius: "16px", fonts: "Bangers&family=Poppins:wght@400;600" },
    content: baseContent({ brand: { name: "Urban Bites", tagline: "Big flavours. Fast." }, hero: { title: "Burgers that bite back!", subtitle: "Smashed patties, crispy fries and shakes thick enough to chew.", ctaText: "See the menu", badge: "Open late" },
      categories: [{ name: "Burgers", items: [dish("Double Smash", "Two patties, cheddar, pickles, house sauce", "₹249", "", "Best seller"), dish("Crispy Chicken", "Buttermilk fried, slaw, chilli mayo", "₹219", ""), dish("Paneer Stack", "Spiced paneer, onion rings, mint mayo", "₹199", "", "Veg")] }, { name: "Sides & Shakes", items: [dish("Loaded Fries", "Cheese sauce, jalapeños, herbs", "₹149", ""), dish("Oreo Shake", "Thick, cold, ridiculous", "₹169", "")] }] }) },

  { id: "brew-bean", name: "Brew & Bean", cuisine: "Café & coffee", motion: "static", pages: "multi", emoji: "", hero: "split", menu: "cards", header: "bar",
    theme: { bg: "#f6efe7", surface: "#fffdf9", fg: "#33241a", muted: "#8a7565", accent: "#6f4e37", on: "#ffffff", heading: "'DM Serif Display',Georgia,serif", body: "'DM Sans',Arial,sans-serif", radius: "14px", fonts: "DM+Serif+Display&family=DM+Sans:wght@400;600" },
    content: baseContent({ brand: { name: "Brew & Bean", tagline: "Slow coffee, warm corners" }, hero: { title: "Coffee, cake and quiet corners", subtitle: "Single-origin beans roasted weekly, pastries baked every morning.", ctaText: "See the menu", badge: "Freshly roasted" },
      categories: [{ name: "Coffee", items: [dish("Flat White", "Double ristretto, silky milk", "₹180", ""), dish("Cold Brew", "18-hour steep, served over ice", "₹210", "", "Best seller"), dish("Hazelnut Latte", "House syrup, steamed milk", "₹220", "")] }, { name: "Bakes", items: [dish("Butter Croissant", "Laminated daily", "₹120", ""), dish("Banana Walnut Loaf", "Moist, spiced, toasted on request", "₹140", "", "Veg")] }] }) },

  { id: "spice-route", name: "Spice Route", cuisine: "Indian restaurant", motion: "animated", pages: "multi", emoji: "", hero: "split", menu: "cards", header: "bar",
    theme: { bg: "#fff6ea", surface: "#ffffff", fg: "#2d1608", muted: "#7b5b44", accent: "#c8461b", on: "#ffffff", heading: "'Cormorant Garamond',Georgia,serif", body: "'Mukta',Arial,sans-serif", radius: "12px", fonts: "Cormorant+Garamond:wght@600;700&family=Mukta:wght@400;600" },
    content: baseContent({ brand: { name: "Spice Route", tagline: "Authentic flavours from across India" }, hero: { title: "A journey through India's kitchens", subtitle: "Slow-cooked curries, tandoor-fired breads and biryanis sealed with dough.", ctaText: "Explore the menu", badge: "100% pure veg options" },
      categories: [{ name: "Tandoor", items: [dish("Tandoori Paneer Tikka", "Marinated in hung curd and spices", "₹320", "", "Veg"), dish("Chicken Malai Tikka", "Creamy, mildly spiced, charred", "₹360", "")] }, { name: "Curries & Biryani", items: [dish("Butter Chicken", "Tomato-butter gravy, kasuri methi", "₹380", "", "Best seller"), dish("Dal Makhani", "Overnight-simmered black lentils", "₹280", "", "Veg"), dish("Hyderabadi Dum Biryani", "Basmati, saffron, sealed in the pot", "₹420", "", "Spicy")] }, { name: "Breads", items: [dish("Garlic Naan", "Buttery, blistered, fresh from the tandoor", "₹70", "")] }] }) },

  { id: "sweet-crumbs", name: "Sweet Crumbs", cuisine: "Bakery & desserts", motion: "static", pages: "multi", emoji: "", hero: "center", menu: "cards", header: "center",
    theme: { bg: "#fff1f4", surface: "#ffffff", fg: "#3b1f2b", muted: "#9a6b7b", accent: "#e0527c", on: "#ffffff", heading: "'Pacifico',cursive", body: "'Nunito',Arial,sans-serif", radius: "22px", fonts: "Pacifico&family=Nunito:wght@400;700" },
    content: baseContent({ brand: { name: "Sweet Crumbs", tagline: "Baked with butter & big smiles" }, hero: { title: "Life is short. Eat the cake.", subtitle: "Custom cakes, fresh pastries and cookies still warm from the oven.", ctaText: "See our cakes", badge: "Eggless options" },
      categories: [{ name: "Cakes", items: [dish("Red Velvet Slice", "Cream cheese frosting", "₹160", "", "Best seller"), dish("Belgian Chocolate Truffle", "Three layers of dark chocolate", "₹180", "")] }, { name: "Pastries & Cookies", items: [dish("Strawberry Tart", "Vanilla custard, glazed berries", "₹140", ""), dish("Choco-chunk Cookie", "Crisp edge, gooey middle", "₹80", "", "Veg")] }] }) },

  { id: "green-plate", name: "Green Plate", cuisine: "Healthy & vegan", motion: "animated", pages: "multi", emoji: "", hero: "split", menu: "grid", header: "bar",
    theme: { bg: "#f3f9ee", surface: "#ffffff", fg: "#183016", muted: "#5d7a58", accent: "#3a9d3f", on: "#ffffff", heading: "'Fraunces',Georgia,serif", body: "'Inter',Arial,sans-serif", radius: "18px", fonts: "Fraunces:wght@600;700&family=Inter:wght@400;600" },
    content: baseContent({ brand: { name: "Green Plate", tagline: "Eat well. Feel brilliant." }, hero: { title: "Plant-powered plates, packed with flavour", subtitle: "Seasonal bowls, cold-pressed juices and zero-compromise vegan comfort food.", ctaText: "See the bowls", badge: "100% plant-based" },
      categories: [{ name: "Bowls", items: [dish("Buddha Bowl", "Quinoa, roasted veg, chickpeas, tahini", "₹320", "", "Vegan"), dish("Poke Bowl", "Marinated tofu, edamame, avocado, sesame", "₹360", "", "Vegan")] }, { name: "Juices & Smoothies", items: [dish("Green Detox", "Spinach, apple, cucumber, ginger", "₹180", ""), dish("Berry Blast", "Mixed berries, banana, oat milk", "₹210", "", "Best seller")] }] }) },

  { id: "fire-smoke", name: "Fire & Smoke", cuisine: "BBQ & grill", motion: "animated", pages: "multi", emoji: "", hero: "full", menu: "list", header: "bar",
    theme: { bg: "#141110", surface: "#1f1b19", fg: "#f5ede4", muted: "#a89a8d", accent: "#ff7a1a", on: "#141110", heading: "'Oswald',Impact,sans-serif", body: "'Barlow',Arial,sans-serif", radius: "6px", fonts: "Oswald:wght@500;700&family=Barlow:wght@400;600" },
    content: baseContent({ brand: { name: "Fire & Smoke", tagline: "Low. Slow. Smoked." }, hero: { title: "Meat. Fire. Patience.", subtitle: "Wood-smoked for 14 hours. Served until it's gone.", ctaText: "View the menu", badge: "Pit-smoked daily" },
      categories: [{ name: "From the Pit", items: [dish("Smoked Brisket", "14-hour oak smoke, pickles, white bread", "₹680", "", "Best seller"), dish("Pulled Pork Sandwich", "Slaw, BBQ glaze, brioche", "₹420", ""), dish("Smoked Wings", "Dry-rub or hot glaze", "₹380", "", "Spicy")] }, { name: "Sides", items: [dish("Mac & Cheese", "Three-cheese, crusted top", "₹220", ""), dish("Corn on the Cob", "Chilli butter, lime", "₹140", "")] }] }) },

  { id: "ocean-catch", name: "Ocean Catch", cuisine: "Seafood", motion: "static", pages: "multi", emoji: "", hero: "split", menu: "cards", header: "bar",
    theme: { bg: "#f2f8fb", surface: "#ffffff", fg: "#0f2a3a", muted: "#58798c", accent: "#0e7fa8", on: "#ffffff", heading: "'Libre Baskerville',Georgia,serif", body: "'Open Sans',Arial,sans-serif", radius: "10px", fonts: "Libre+Baskerville:wght@400;700&family=Open+Sans:wght@400;600" },
    content: baseContent({ brand: { name: "Ocean Catch", tagline: "From the boat to your plate" }, hero: { title: "Straight from the sea", subtitle: "Today's catch, grilled, fried or curried the coastal way.", ctaText: "See today's catch", badge: "Fresh daily" },
      categories: [{ name: "Starters", items: [dish("Calamari Fritti", "Lemon aioli", "₹380", ""), dish("Prawn Cocktail", "Marie-rose sauce, avocado", "₹460", "")] }, { name: "Mains", items: [dish("Grilled Pomfret", "Garlic butter, herb rice", "₹720", "", "Best seller"), dish("Goan Fish Curry", "Coconut, kokum, steamed rice", "₹480", "", "Spicy"), dish("Lobster Thermidor", "Cognac cream, gruyère", "₹1,950", "")] }] }) },

  { id: "sushi-zen", name: "Sushi Zen", cuisine: "Japanese", motion: "animated", pages: "multi", emoji: "", hero: "center", menu: "list", header: "center",
    theme: { bg: "#f7f5f0", surface: "#ffffff", fg: "#1c1c1c", muted: "#777777", accent: "#c0262d", on: "#ffffff", heading: "'Shippori Mincho','Noto Serif',Georgia,serif", body: "'Noto Sans',Arial,sans-serif", radius: "0px", fonts: "Shippori+Mincho:wght@500;700&family=Noto+Sans:wght@400;600" },
    content: baseContent({ brand: { name: "Sushi Zen", tagline: "Simplicity, perfected" }, hero: { title: "Quiet craft, perfect rice", subtitle: "Omakase, nigiri and robata — prepared in front of you.", ctaText: "See the menu", badge: "Omakase available" },
      categories: [{ name: "Nigiri (2 pcs)", items: [dish("Salmon", "Norwegian, lightly seared", "₹380", "", "Best seller"), dish("Tuna", "Bluefin akami", "₹460", ""), dish("Tamago", "Sweet egg omelette", "₹260", "", "Veg")] }, { name: "Rolls & Hot", items: [dish("Dragon Roll", "Eel, avocado, cucumber, unagi glaze", "₹680", ""), dish("Chicken Karaage", "Crisp, lemon, kewpie", "₹420", ""), dish("Miso Soup", "Tofu, wakame, spring onion", "₹180", "", "Veg")] }] }) },

  { id: "napoli", name: "Pizzeria Napoli", cuisine: "Pizza & Italian", motion: "static", pages: "multi", emoji: "", hero: "full", menu: "cards", header: "bar",
    theme: { bg: "#fffaf2", surface: "#ffffff", fg: "#2a1a12", muted: "#7d6a5d", accent: "#c1272d", on: "#ffffff", heading: "'Abril Fatface',Georgia,serif", body: "'Nunito Sans',Arial,sans-serif", radius: "14px", fonts: "Abril+Fatface&family=Nunito+Sans:wght@400;700" },
    content: baseContent({ brand: { name: "Pizzeria Napoli", tagline: "Wood-fired since day one" }, hero: { title: "Real Neapolitan, 90 seconds at 450°C", subtitle: "Slow-proved dough, San Marzano tomatoes and fior di latte.", ctaText: "See our pizzas", badge: "Wood-fired" },
      categories: [{ name: "Pizzas", items: [dish("Margherita", "San Marzano, mozzarella, basil", "₹349", "", "Veg"), dish("Diavola", "Spicy salami, chilli oil, mozzarella", "₹449", "", "Spicy"), dish("Quattro Formaggi", "Mozzarella, gorgonzola, parmesan, fontina", "₹499", "", "Best seller")] }, { name: "Pasta & Sides", items: [dish("Spaghetti Carbonara", "Guanciale, pecorino, egg yolk", "₹420", ""), dish("Garlic Bread", "Herb butter, mozzarella", "₹169", "", "Veg"), dish("Tiramisu", "Mascarpone, espresso, cocoa", "₹220", "")] }] }) },
];
TEMPLATES.push(...require("./siteTemplatesMore")({ baseContent, dish })); // templates 11–20
const byId = Object.fromEntries(TEMPLATES.map((t) => [t.id, t]));
const meta = (t) => ({ layout: { header: t.header, hero: t.hero, menu: t.menu }, id: t.id, name: t.name, cuisine: t.cuisine, motion: t.motion, pages: t.pages, emoji: t.emoji, theme: { bg: t.theme.bg, accent: t.theme.accent, fg: t.theme.fg, surface: t.theme.surface }, brandName: t.content.brand.name });

/** keeps only fields in the schema, clipped to sane lengths (no HTML is ever stored as markup — it is escaped on render) */
function cleanContent(content) {
  const walk = (fields, src) => {
    const out = {};
    for (const f of fields) {
      const v = src ? src[f.key] : undefined;
      if (f.type === "list") out[f.key] = (Array.isArray(v) ? v : []).slice(0, f.max || 10).map((it) => walk(f.items, it));
      else out[f.key] = String(v == null ? "" : v).replace(/[\u0000-\u0008\u000b-\u001f]/g, "").slice(0, f.type === "textarea" ? (f.max || 800) : (f.max || 300));
    }
    return out;
  };
  const out = {};
  for (const s of SITE_SCHEMA) {
    if (s.key === "menu") { out.menu = walk(s.fields, content && content.menu); continue; }
    out[s.key] = walk(s.fields, content && content[s.key]);
  }
  for (const k of Object.keys(CHROME_DEFAULTS)) if (!content || !content.chrome || content.chrome[k] === undefined) out.chrome[k] = CHROME_DEFAULTS[k];
  const d = (content && content.design) || {};
  out.design = { accent: hex(d.accent), bg: hex(d.bg), fg: hex(d.fg), headingFont: fontById[d.headingFont] ? d.headingFont : "", bodyFont: fontById[d.bodyFont] ? d.bodyFont : "" };
  out.styles = cleanStyles(content && content.styles);
  out.links = cleanLinks(content && content.links);
  out.alts = cleanAlts(content && content.alts);
  out.layout = cleanLayout(content && content.layout);
  out.layers = layersLib.cleanLayers(content && content.layers);
  return out;
}

/* Text the owner can edit is wrapped as <span data-f="path"> so the editor can select it and per-text colour / font
   can be applied. The wrapping is done with private control-character markers (they survive escaping) and turned
   into spans at the very end; markers that landed inside a tag attribute (alt, href …) are simply removed. */
const TOK = /\u0001([\w.]+)\u0002([\s\S]*?)\u0003/g;
function wrapContent(content, markImages) {
  const walk = (fields, src, base) => {
    const out = {};
    for (const f of fields) {
      const v = src ? src[f.key] : undefined, p = base ? `${base}.${f.key}` : f.key;
      if (f.type === "list") out[f.key] = (Array.isArray(v) ? v : []).map((it, i) => walk(f.items, it, `${p}.${i}`));
      else if (markImages && f.type === "image" && typeof v === "string" && v) out[f.key] = `${v}\u0006${p}`;
      else out[f.key] = (f.type === "text" || f.type === "textarea") && !f.noEdit && typeof v === "string" && v !== "" ? `\u0001${p}\u0002${v}\u0003` : v;
    }
    return out;
  };
  const out = { ...content };
  for (const s of SITE_SCHEMA) if (!s.noEdit) out[s.key] = walk(s.fields, content[s.key], s.key);
  return out;
}
/** links[path] = { url } — any piece of text can become a link (website, mail, phone) */
const linkOk = (u) => { const t = String(u || "").trim().slice(0, 500); return /^(https?:\/\/|mailto:|tel:)/i.test(t) ? t : ""; };
function cleanLinks(links) {
  const out = {};
  if (links && typeof links === "object") for (const [p, v] of Object.entries(links).slice(0, 200)) {
    if (!/^[A-Za-z0-9_.]{1,80}$/.test(p) || !v || typeof v !== "object") continue;
    const u = linkOk(v.url); if (u) out[p] = { url: u };
  }
  return out;
}
/** alts[path] = short description of a picture (screen readers + search engines) */
function cleanAlts(a) {
  const out = {};
  if (a && typeof a === "object") for (const [p, v] of Object.entries(a).slice(0, 200)) if (/^[A-Za-z0-9_.]{1,80}$/.test(p) && typeof v === "string" && v.trim()) out[p] = v.replace(/[\u0000-\u001f]/g, "").trim().slice(0, 140);
  return out;
}
function finalizeTokens(html, links = {}) {
  return html.replace(/<[^<>]*>/g, (tag) => tag.replace(TOK, "$2")).replace(TOK, (_, p, t, off, str) => {
    const L = links[p], before = str.slice(0, off);
    const inAnchor = before.lastIndexOf("<a ") > before.lastIndexOf("</a>");
    const span = `<span data-f="${p}">${t}</span>`;
    return L && !inAnchor ? `<a class="cms-tl" href="${esc(L.url)}" target="_blank" rel="noopener" style="color:inherit;text-decoration:underline">${span}</a>` : span;
  });
}
const PREVIEW_CSS = ".cms-sechandle{position:absolute;right:14px;z-index:2147483000;display:none;align-items:center;gap:6px;background:#111;color:#fff;padding:5px 8px;border-radius:9px;font:600 12px Arial,sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.3)}.cms-sechandle .g{cursor:grab;font-size:16px;padding:0 4px}.cms-sechandle button{border:0;background:#333;color:#fff;border-radius:6px;width:24px;height:22px;cursor:pointer}.cms-sechandle button:hover{background:#6366f1}.cms-dropline{position:absolute;left:0;right:0;height:4px;background:#6366f1;z-index:2147483000;display:none;pointer-events:none}.cms-dragging,.cms-dragging *{cursor:grabbing!important;user-select:none}[data-f]{cursor:pointer;outline:2px solid transparent;outline-offset:2px;border-radius:3px;transition:outline-color .15s}[data-f]:hover{outline-color:#a5b4fc}.cms-sel{outline:2px solid #6366f1!important;background:rgba(99,102,241,.08)}.reveal{opacity:1!important;transform:none!important}";
const SECTION_HANDLES = `var secs=[].slice.call(document.querySelectorAll('[data-sec]'));if(secs.length){var bar=document.createElement('div');bar.className='cms-sechandle';bar.innerHTML='<span class="g" title="Drag to move this section">⠿</span><b></b><button type="button" data-d="-1" title="Move up">↑</button><button type="button" data-d="1" title="Move down">↓</button>';document.body.appendChild(bar);var line=document.createElement('div');line.className='cms-dropline';document.body.appendChild(line);var cur=null,drag=null;
function show(s){cur=s;var r=s.getBoundingClientRect();bar.style.display='flex';bar.style.top=(window.scrollY+Math.max(r.top,8)+10)+'px';var bb=bar.querySelector('b');if(bb)bb.textContent=s.getAttribute('data-label')||''}
secs.forEach(function(s){s.addEventListener('mouseenter',function(){if(!drag)show(s)})});
bar.addEventListener('click',function(e){var b=e.target.closest('button');if(b&&cur)parent.postMessage({cmsMove:{id:cur.getAttribute('data-sec'),dir:+b.getAttribute('data-d')}},'*')});
bar.querySelector('.g').addEventListener('mousedown',function(e){e.preventDefault();if(!cur)return;drag={id:cur.getAttribute('data-sec')};document.body.classList.add('cms-dragging')});
document.addEventListener('mousemove',function(e){if(!drag)return;var t=null,after=false;secs.forEach(function(s){var r=s.getBoundingClientRect();if(e.clientY>=r.top&&e.clientY<=r.bottom){t=s;after=e.clientY>r.top+r.height/2}});if(t){drag.t=t.getAttribute('data-sec');drag.after=after;var r=t.getBoundingClientRect();line.style.display='block';line.style.top=(window.scrollY+(after?r.bottom:r.top)-2)+'px'}});
document.addEventListener('mouseup',function(){if(!drag)return;var d=drag;drag=null;document.body.classList.remove('cms-dragging');line.style.display='none';if(d.t&&d.t!==d.id)parent.postMessage({cmsMove:{id:d.id,to:d.t,after:d.after}},'*')})}`;
const FORM_JS = `(function(){var f=document.querySelector('.enq-form');if(!f)return;f.addEventListener('submit',function(e){e.preventDefault();var m=f.querySelector('.enq-msg');if(f.getAttribute('data-enq')==='preview'){m.textContent='Preview only — enquiries are sent from your live website.';return}var d={};new FormData(f).forEach(function(v,k){d[k]=v});if(!(d.name||'').trim()){m.textContent='Please enter your name.';return}if(!(d.phone||'').trim()&&!(d.email||'').trim()){m.textContent='Please add a phone number or an email so we can reply.';return}if(!(d.message||'').trim()){m.textContent='Please write a message.';return}var b=f.querySelector('button');b.disabled=true;m.textContent='Sending…';fetch(CMS_BASE+'/enquiry',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(d)}).then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||'Could not send');return j})}).then(function(){f.reset();m.textContent='Thank you! We have received your message and will get back to you soon.'}).catch(function(err){m.textContent=err.message||'Could not send'}).then(function(){b.disabled=false})})})();`;
const TRACK_JS = `(function(){function send(k,l){try{var d=JSON.stringify({k:k,l:l});if(navigator.sendBeacon)navigator.sendBeacon(CMS_BASE+'/track',new Blob([d],{type:'application/json'}));else fetch(CMS_BASE+'/track',{method:'POST',body:d,headers:{'Content-Type':'application/json'},keepalive:true})}catch(e){}}document.addEventListener('click',function(e){var a=e.target.closest('a');if(!a)return;var h=a.getAttribute('href')||'',k='';if(/^tel:/i.test(h))k='call';else if(/^mailto:/i.test(h))k='email';else if(/wa\\.me|whatsapp/i.test(h))k='whatsapp';else if(/maps\\.|google\\.com\\/maps|goo\\.gl\\/maps/i.test(h))k='directions';else if(/instagram|facebook|youtube/i.test(h))k='social';else if(a.classList.contains('btn'))k='button';if(k)send(k,(a.textContent||'').trim().slice(0,30))},true)})();`;
const LISTS_JSON = JSON.stringify(listMap(SITE_SCHEMA, true));
const PREVIEW_JS = `(function(){function go(a){var h=a.getAttribute('href')||'';if(/^(https?:|mailto:|tel:)/i.test(h)){parent.postMessage({cmsOpen:h},'*');return}if(h.charAt(0)==='#'){var t=h.length>1?document.getElementById(h.slice(1)):null;if(t)t.scrollIntoView({behavior:'smooth',block:'start'});else window.scrollTo({top:0,behavior:'smooth'})}}function q(p){return document.querySelectorAll('[data-f="'+p+'"],[data-img="'+p+'"]')}
document.addEventListener('click',function(e){if(e.target.closest('[data-cms-ui]'))return;var f=e.target.closest('[data-f]');if(f){e.preventDefault();parent.postMessage({cmsSelect:f.getAttribute('data-f')},'*');return}
var im=e.target.closest('[data-img]');if(im){e.preventDefault();parent.postMessage({cmsSelect:im.getAttribute('data-img')},'*');return}
var a=e.target.closest('a');if(a&&a.dataset.page){e.preventDefault();parent.postMessage({cmsPage:a.dataset.page},'*');return}
if(a){e.preventDefault();go(a)}},true);
window.addEventListener('message',function(e){var d=e.data||{};
if(d.cmsHighlight!==undefined){document.querySelectorAll('.cms-sel').forEach(function(n){n.classList.remove('cms-sel')});if(d.cmsHighlight)q(d.cmsHighlight).forEach(function(n,i){n.classList.add('cms-sel');if(i===0&&d.scroll)n.scrollIntoView({block:'center',behavior:'smooth'})})}
if(d.cmsPatch){q(d.cmsPatch.path).forEach(function(n){var c=d.cmsPatch;if(c.text!==undefined){n.textContent='';String(c.text).split('\\n').forEach(function(l,i){if(i)n.appendChild(document.createElement('br'));n.appendChild(document.createTextNode(l))})}if(c.color!==undefined)n.style.color=c.color;if(c.font!==undefined)n.style.fontFamily=c.font})}});
var t;window.addEventListener('scroll',function(){clearTimeout(t);t=setTimeout(function(){parent.postMessage({cmsScroll:window.scrollY},'*')},120)});
`+SECTION_HANDLES+LIST_JS+`parent.postMessage({cmsReady:1},'*')})();`;

const PAGE_JS = `function go(a){var h=a.getAttribute('href')||'';if(/^(https?:|mailto:|tel:)/i.test(h)){parent.postMessage({cmsOpen:h},'*');return}if(h.charAt(0)==='#'){var t=h.length>1?document.getElementById(h.slice(1)):null;if(t)t.scrollIntoView({behavior:'smooth',block:'start'});else window.scrollTo({top:0,behavior:'smooth'})}}document.addEventListener('click',function(e){var a=e.target.closest('a');if(!a)return;e.preventDefault();if(a.dataset.page)parent.postMessage({cmsPage:a.dataset.page},'*');else go(a)},true);`;

/* ── renderer ───────────────────────────────────────────────── */
const PAGES_MULTI = [["home", "Home"], ["menu", "Menu"], ["about", "About"], ["contact", "Contact"]];

function css(t, th) {
  const a = cssColor(th.accent, "#c0392b");
  const anim = t.motion === "animated";
  return `:root{--bg:${th.bg};--surface:${th.surface};--fg:${th.fg};--muted:${th.muted};--accent:${a};--on:${th.on};--r:${th.radius};--h:${th.heading};--b:${th.body}}
*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;background:var(--bg);color:var(--fg);font-family:var(--b);line-height:1.6;-webkit-font-smoothing:antialiased}
img{max-width:100%;display:block}a{color:inherit}h1,h2,h3{font-family:var(--h);line-height:1.15;margin:0}
.wrap{max-width:1080px;margin:0 auto;padding:0 20px}.sec{padding:72px 0}.sec.alt{background:var(--surface)}
.eyebrow{color:var(--accent);font-weight:700;letter-spacing:.14em;text-transform:uppercase;font-size:12px;margin-bottom:8px}
.sec h2{font-size:clamp(28px,4.4vw,42px);margin-bottom:10px}.lead{color:var(--muted);max-width:640px;margin:0 0 30px}
.btn{display:inline-block;background:var(--accent);color:var(--on);padding:13px 28px;border-radius:calc(var(--r) + 20px);text-decoration:none;font-weight:700;border:0;cursor:pointer;transition:transform .2s,box-shadow .2s}
.btn:hover{transform:translateY(-2px);box-shadow:0 10px 24px rgba(0,0,0,.18)}.btn.ghost{background:transparent;color:var(--fg);border:2px solid currentColor}
header.top{position:sticky;top:0;z-index:20;background:color-mix(in srgb,var(--bg) 88%,transparent);backdrop-filter:blur(10px);border-bottom:1px solid color-mix(in srgb,var(--fg) 10%,transparent)}
.nav{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:14px 20px;max-width:1080px;margin:0 auto;flex-wrap:wrap}
.header-center .nav{flex-direction:column;gap:6px}.logo{display:flex;align-items:center;gap:10px;text-decoration:none;font-family:var(--h);font-size:24px;font-weight:700}.logo img{height:38px}
.links{display:flex;gap:6px;flex-wrap:wrap}.links a{text-decoration:none;padding:8px 12px;border-radius:999px;font-size:14px;font-weight:600;color:var(--muted)}.links a:hover,.links a.on{color:var(--accent)}
.hero{position:relative;overflow:hidden;padding:96px 0 88px;background:radial-gradient(circle at 80% 10%,color-mix(in srgb,var(--accent) 22%,transparent),transparent 55%),var(--bg)}
.hero h1{font-size:clamp(36px,6.6vw,68px);max-width:760px}.hero p{font-size:clamp(16px,2vw,20px);color:var(--muted);max-width:560px;margin:16px 0 26px}
.badge{display:inline-block;border:1px solid var(--accent);color:var(--accent);padding:4px 14px;border-radius:999px;font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;margin-bottom:18px}
.hero-center .wrap{text-align:center}.hero-center h1,.hero-center p{margin-left:auto;margin-right:auto}
.hero-split .wrap{display:grid;grid-template-columns:1.1fr .9fr;gap:40px;align-items:center}.hero-art{aspect-ratio:1;border-radius:calc(var(--r) + 18px);background:linear-gradient(135deg,var(--accent),color-mix(in srgb,var(--accent) 45%,var(--bg)));display:grid;place-items:center;font-size:clamp(90px,16vw,170px);overflow:hidden}.hero-art img{width:100%;height:100%;object-fit:cover}
.hero-full{color:#fff;background:linear-gradient(120deg,rgba(0,0,0,.72),rgba(0,0,0,.25)),linear-gradient(135deg,var(--accent),#222);background-size:cover;background-position:center;min-height:78vh;display:flex;align-items:center}
.hero-full p{color:rgba(255,255,255,.86)}.hero-full .btn.ghost{color:#fff}
.see-more{text-align:center;padding-top:6px;padding-bottom:6px}.see-more-btn{display:inline-block;text-decoration:none}.menu-cat{margin-bottom:40px}.menu-cat h3{font-size:26px;margin-bottom:16px;padding-bottom:8px;border-bottom:2px solid var(--accent);display:inline-block}
.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:18px}.card{background:var(--surface);border-radius:var(--r);overflow:hidden;box-shadow:0 2px 14px rgba(0,0,0,.07);transition:transform .25s,box-shadow .25s;display:flex;flex-direction:column}.sec.alt .card{background:var(--bg)}
.card:hover{transform:translateY(-4px);box-shadow:0 14px 30px rgba(0,0,0,.13)}.thumb{height:150px;background:linear-gradient(135deg,color-mix(in srgb,var(--accent) 30%,var(--surface)),color-mix(in srgb,var(--accent) 8%,var(--surface)));display:grid;place-items:center;font-size:58px}.thumb img{width:100%;height:100%;object-fit:cover}
.card .in{padding:14px 16px 16px;display:flex;flex-direction:column;gap:4px;flex:1}.card h4{margin:0;font-size:17px}.card p{margin:0;color:var(--muted);font-size:14px;flex:1}.price{color:var(--accent);font-weight:800}
.tag{font-size:11px;font-weight:700;color:var(--accent);text-transform:uppercase;letter-spacing:.06em}
.grid-compact{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:12px}.grid-compact .row{background:var(--surface);padding:14px 16px;border-radius:var(--r);display:flex;gap:12px;align-items:center}.grid-compact .ic{font-size:30px}
.list .row{display:flex;gap:14px;align-items:baseline;padding:12px 0;border-bottom:1px dotted color-mix(in srgb,var(--fg) 30%,transparent)}.list .row .nm{font-weight:700}.list .row .dc{display:block;color:var(--muted);font-size:14px;font-weight:400}.list .row .grow{flex:1}
.two{display:grid;grid-template-columns:1fr 1fr;gap:40px;align-items:center}.pic{aspect-ratio:4/3;border-radius:var(--r);background:linear-gradient(135deg,color-mix(in srgb,var(--accent) 35%,var(--bg)),var(--surface));overflow:hidden;display:grid;place-items:center;font-size:90px}.pic img{width:100%;height:100%;object-fit:cover}
.offer{border:2px dashed var(--accent);border-radius:var(--r);padding:20px;background:var(--surface)}.offer h4{margin:0 0 4px;font-size:20px;font-family:var(--h)}.code{display:inline-block;margin-top:8px;background:var(--accent);color:var(--on);padding:3px 12px;border-radius:6px;font-family:monospace;letter-spacing:.12em;font-weight:700}
.gal{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px}.gal figure{margin:0;border-radius:var(--r);overflow:hidden;position:relative;aspect-ratio:1}.gal img{width:100%;height:100%;object-fit:cover;transition:transform .5s}.gal figure:hover img{transform:scale(1.07)}.gal figcaption{position:absolute;left:0;right:0;bottom:0;padding:18px 12px 8px;color:#fff;font-size:13px;background:linear-gradient(transparent,rgba(0,0,0,.65))}
.quotes{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:18px}.quote{background:var(--surface);padding:22px;border-radius:var(--r);box-shadow:0 2px 14px rgba(0,0,0,.06)}.stars{color:#f5a623;letter-spacing:2px}.quote b{display:block;margin-top:10px}
.enq{margin-top:34px;max-width:560px}.enq h3{margin:0 0 12px}.enq-form{display:grid;gap:10px}.enq-form input,.enq-form textarea{font:inherit;padding:12px 14px;border:1px solid color-mix(in srgb,var(--fg) 20%,transparent);border-radius:calc(var(--r) + 4px);background:var(--surface);color:var(--fg)}.enq-form .hp{position:absolute;left:-9999px;opacity:0;height:0;width:0}.enq-form .btn{justify-self:start}.enq-form .btn[disabled]{opacity:.6}.enq-msg{margin:0;min-height:1.2em;color:var(--muted);font-size:14px}
.info{display:grid;grid-template-columns:1fr 1fr;gap:30px}.info dl{margin:0}.info dt{font-weight:700}.info dd{margin:0 0 12px;color:var(--muted)}table.hours{border-collapse:collapse;width:100%}table.hours td{padding:8px 0;border-bottom:1px solid color-mix(in srgb,var(--fg) 12%,transparent)}table.hours td:last-child{text-align:right;font-weight:600}
footer{padding:34px 0;text-align:center;color:var(--muted);font-size:14px;border-top:1px solid color-mix(in srgb,var(--fg) 10%,transparent)}.lg-mark{font-style:normal;display:inline-grid;place-items:center;min-width:1.9em;height:1.9em;padding:0 .35em;background:var(--accent);color:var(--on,#fff);font-weight:700;font-size:.78em;line-height:1;letter-spacing:0;text-transform:none;-webkit-text-stroke:0;font-family:var(--b)}.lg-circle{border-radius:50%}.lg-rounded{border-radius:30%}.lg-square{border-radius:2px}.lg-pill{border-radius:99px}
.logo.has-logo::before{display:none!important}.logo img{max-height:38px;width:auto}
.ft-grid{display:grid;grid-template-columns:1.4fr 1fr 1.2fr;gap:36px;text-align:left;align-items:start;margin-bottom:26px}.ft-brand{display:flex;flex-direction:column;align-items:flex-start;gap:8px}.ft-logo{color:inherit!important;font-size:22px;text-decoration:none;display:inline-flex;align-items:center;gap:10px}.ft-slogan{margin:0;font-weight:600;opacity:1;font-style:italic}.ft-about{margin:0;max-width:340px;opacity:.85}
.ft-col{display:flex;flex-direction:column;align-items:flex-start;gap:8px}.ft-col h5{margin:0 0 2px;font-family:var(--h);font-size:13px;letter-spacing:.14em;text-transform:uppercase;color:inherit;opacity:.95}.ft-col a{color:inherit;opacity:.85;text-decoration:none}.ft-col a:hover{opacity:1;text-decoration:underline}.ft-phone{font-weight:700;font-size:16px;opacity:1!important}.ft-addr{opacity:.85;line-height:1.5}
.ft-copy{opacity:.85;font-size:13px;border-top:1px solid color-mix(in srgb,currentColor 18%,transparent);padding-top:16px}.soc{display:flex;gap:14px;justify-content:center;margin-bottom:14px;flex-wrap:wrap}.soc a{color:var(--accent);font-weight:700;text-decoration:none}
.pagehead{padding:56px 0 8px}.pagehead h1{font-size:clamp(32px,5vw,52px)}
@media(max-width:760px){.ft-grid{grid-template-columns:1fr;gap:24px;text-align:center}.ft-brand,.ft-col{align-items:center}.two,.info,.hero-split .wrap{grid-template-columns:1fr}.sec{padding:52px 0}.hero{padding:64px 0}}
${anim ? `.reveal{opacity:0;transform:translateY(26px);transition:opacity .7s ease,transform .7s ease}.reveal.in{opacity:1;transform:none}
.hero h1,.hero p,.hero .btn,.hero .badge{animation:rise .9s cubic-bezier(.2,.7,.2,1) both}.hero p{animation-delay:.12s}.hero .btn{animation-delay:.24s}
@keyframes rise{from{opacity:0;transform:translateY(30px)}to{opacity:1;transform:none}}
.hero-art{animation:floaty 5s ease-in-out infinite}.hero-art span{display:inline-block;animation:spin 18s linear infinite}
@keyframes floaty{50%{transform:translateY(-14px) rotate(1.5deg)}}@keyframes spin{to{transform:rotate(360deg)}}
.marquee{overflow:hidden;background:var(--accent);color:var(--on);padding:12px 0;white-space:nowrap;font-family:var(--h);font-size:20px}.marquee div{display:inline-block;padding-left:100%;animation:scroll 22s linear infinite}@keyframes scroll{to{transform:translateX(-100%)}}
.card:nth-child(2){transition-delay:.05s}.card:nth-child(3){transition-delay:.1s}
@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}.reveal{opacity:1;transform:none}}` : `.reveal{opacity:1}`}`;
}

/** elements the owner deleted (empty text) leave nothing behind: empty headings, paragraphs, labels and buttons are dropped */
const EMPTY_EL = /<(h[1-4]|p|small|em|b|a|span|div)\b([^>]*)>\s*<\/\1>/g;
const prune = (html) => { for (let i = 0; i < 3; i++) { const n = html.replace(EMPTY_EL, (m, tag, attrs) => (/\bid=|height|width/.test(attrs) || (/^(a|span|div)$/.test(tag) && !/class="[^"]*(badge|btn|eyebrow|lead|kicker|flag|tag|sticker|chip|link|note)/.test(attrs)) ? m : "")); if (n === html) break; html = n; } return html; };

function renderSite(tpl, site, opts = {}) {
  const t0 = typeof tpl === "string" ? byId[tpl] : tpl;
  const raw = cleanContent(site && site.content ? site.content : t0.content);
  const L = raw.layout;
  const t = { ...t0, hero: L.hero || t0.hero, menu: L.menu || t0.menu, header: L.header || t0.header, motion: L.motion || t0.motion };
  const c = wrapContent(raw, !!opts.preview && opts.edit !== false);
  const base = opts.base || "";
  const preview = !!opts.preview;
  const edit = preview && opts.edit !== false; // false = clean preview (template details page): no click-to-select layer
  const multi = true; // every template is the same four pages: Home · Menu · About · Contact
  const page = multi ? (PAGES_MULTI.some(([k]) => k === opts.page) ? opts.page : "home") : "all";
  const href = (p) => (multi ? (preview ? "#" : p === "home" ? base || "/" : `${base}/${p}`) : (p === "home" ? "#" : `#${p}`));
  const navAttr = (p) => (preview && multi && p ? ` data-page="${p}"` : "");
  const b = c.brand, anim = t.motion === "animated";
  // owner's global design choices (accent / background / text colour, heading + body font) over the template theme
  const dz = raw.design, th = { ...t.theme };
  if (L.radius) th.radius = RADIUS[L.radius];
  if (dz.accent) th.accent = dz.accent;
  if (dz.bg) { th.bg = dz.bg; th.surface = `color-mix(in srgb, ${dz.bg} 94%, ${dz.fg || th.fg} 6%)`; }
  if (dz.fg) { th.fg = dz.fg; th.muted = `color-mix(in srgb, ${dz.fg} 62%, ${dz.bg || th.bg})`; }
  if (dz.headingFont) th.heading = fontById[dz.headingFont].stack;
  if (dz.bodyFont) th.body = fontById[dz.bodyFont].stack;
  const googleFonts = [t.theme.fonts, ...[dz.headingFont, dz.bodyFont].filter(Boolean).map((k) => fontById[k].google).filter(Boolean)].join("&family=");
  const styleCss = Object.entries(raw.styles).map(([p, v]) => `[data-f="${p}"]{${v.color ? `color:${v.color};` : ""}${v.font ? `font-family:${fontById[v.font].stack};` : ""}}`).join("");
  const R = anim ? " reveal" : "";
  const ctaHref = (link) => (link && link !== "#" ? url(link) : multi ? href("menu") : "#menu");
  const stars = (n) => "★".repeat(Math.min(5, Math.max(0, parseInt(n, 10) || 5))) + "☆".repeat(5 - Math.min(5, Math.max(0, parseInt(n, 10) || 5)));
  const pic = (src, emoji, path) => (src ? `<img src="${url(src)}" alt="${esc((raw.alts && path && raw.alts[path]) || "")}" loading="lazy">` : path && preview && opts.edit !== false ? `<span class="cms-ph" data-img="${path}" title="Click to add a photo">${esc(emoji)}</span>` : esc(emoji));
  // logo: uploaded image, else letters / emoji in a coloured shape, else (in the editor) an "add logo" button
  const lgShape = L.logoShape || "circle", lgColor = cssColor(raw.brand.logoColor, "");
  const logoInner = raw.brand.logo ? `<img src="${url(b.logo)}" alt="">` : raw.brand.logoMark ? `<i class="lg-mark lg-${lgShape}"${lgColor ? ` style="background:${lgColor}"` : ""}>${esc(b.logoMark)}</i>` : preview && opts.edit !== false ? `<i class="lg-add" data-img="brand.logo" title="Click to add a logo">+ Logo</i>` : "";
  const hasLogo = !!(raw.brand.logo || raw.brand.logoMark);

  const hidden = L.hidden;
  const navSec = { menu: "menu", about: "about", contact: "contact", offers: "offers" };
  const CH_KEY = { home: "navHome", menu: "navMenu", about: "navAbout", offers: "navOffers", contact: "navContact" };
  const navItems = PAGES_MULTI.filter(([k]) => !hidden.includes(navSec[k] || "") && raw.chrome[CH_KEY[k]]).map(([k]) => ({ k, l: esc(c.chrome[CH_KEY[k]]), href: multi && preview ? "#" : href(k), attr: navAttr(multi ? k : ""), on: page === k }));
  const nav = navItems.map((n) => `<a href="${n.href}"${n.attr} class="${n.on ? "on" : ""}">${n.l}</a>`).join("");
  const skin = SKINS[t0.id] || {};
  const X = { c, raw, b, t, esc, nl, url, cssUrl, pic, R, logoInner, hasLogo, ctaHref, nav, navItems, logoHref: multi ? href("home") : "#", logoAttr: navAttr("home"), multi, page, preview, anim, stars };
  const sk = (part, layoutChoice) => (skin[part] && !layoutChoice ? skin[part] : null);
  const header = sk("header", L.header) ? sk("header", L.header)(X) : `<header class="top header-${t.header}"><div class="nav"><a class="logo${hasLogo ? " has-logo" : ""}" href="${multi ? href("home") : "#"}"${navAttr("home")}>${logoInner}<span>${esc(b.name)}</span></a><nav class="links">${nav}</nav></div></header>`;

  const hero = () => {
    if (sk("hero", L.hero)) return skin.hero(X);
    const h = c.hero, kind = t.hero;
    const art = kind === "split" ? `<div class="hero-art">${pic(h.image, t.emoji, "hero.image")}</div>` : "";
    const style = kind === "full" && h.image ? ` style="background-image:linear-gradient(120deg,rgba(0,0,0,.72),rgba(0,0,0,.25)),url('${cssUrl(h.image)}')"` : "";
    return `<section class="hero hero-${kind}"${style}><div class="wrap"><div>${h.badge ? `<span class="badge">${esc(h.badge)}</span>` : ""}<h1>${esc(h.title)}</h1><p>${nl(h.subtitle)}</p>${h.ctaText ? `<a class="btn" href="${ctaHref(h.ctaLink)}">${esc(h.ctaText)}</a>` : ""}</div>${art}</div></section>${anim ? `<div class="marquee"><div>${esc(b.tagline)} &nbsp;&nbsp; ${esc(b.name)} &nbsp;&nbsp; ${esc(b.tagline)} &nbsp;&nbsp; ${esc(b.name)} &nbsp;&nbsp; ${esc(b.tagline)}</div></div>` : ""}`;
  };
  const dishHtml = (d) => {
    if (t.menu === "list") return `<div class="row"><div class="grow"><span class="nm">${esc(d.name)}</span>${d.tag ? ` <span class="tag">· ${esc(d.tag)}</span>` : ""}<span class="dc">${nl(d.description)}</span></div><span class="price">${esc(d.price)}</span></div>`;
    if (t.menu === "grid") return `<div class="row"><span class="ic">${d.image ? `<img src="${url(d.image)}" alt="" style="width:54px;height:54px;border-radius:10px;object-fit:cover">` : esc(d.icon || "")}</span><div style="flex:1"><b>${esc(d.name)}</b>${d.tag ? ` <span class="tag">${esc(d.tag)}</span>` : ""}<div style="color:var(--muted);font-size:13.5px">${nl(d.description)}</div></div><span class="price">${esc(d.price)}</span></div>`;
    return `<div class="card"><div class="thumb">${pic(d.image, d.icon || "")}</div><div class="in">${d.tag ? `<span class="tag">${esc(d.tag)}</span>` : ""}<h4>${esc(d.name)}</h4><p>${nl(d.description)}</p><span class="price">${esc(d.price)}</span></div></div>`;
  };
  const menu = (alt) => sk("menu", L.menu) ? skin.menu(X, alt) : `<section class="sec${alt ? " alt" : ""}" id="menu"><div class="wrap"><div class="eyebrow">${esc(c.menu.title)}</div><h2>${esc(c.menu.title)}</h2>${c.menu.note ? `<p class="lead">${nl(c.menu.note)}</p>` : ""}${(c.menu.categories || []).map((cat) => `<div class="menu-cat${R}"><h3>${esc(cat.name)}</h3><div class="${t.menu === "list" ? "list" : t.menu === "grid" ? "grid-compact" : "cards"}">${(cat.items || []).map(dishHtml).join("")}</div></div>`).join("")}</div></section>`;
  const about = (alt) => `<section class="sec${alt ? " alt" : ""}" id="about"><div class="wrap two${R}"><div><div class="eyebrow">About</div><h2>${esc(c.about.title)}</h2><p style="color:var(--muted)">${nl(c.about.text)}</p></div><div class="pic">${pic(c.about.image, t.emoji, "about.image")}</div></div></section>`;
  const offers = (alt) => (c.offers.items || []).length ? `<section class="sec${alt ? " alt" : ""}" id="offers"><div class="wrap"><div class="eyebrow">Deals</div><h2>${esc(c.offers.title)}</h2><div class="cards" style="margin-top:20px">${c.offers.items.map((o) => `<div class="offer${R}"><h4>${esc(o.title)}</h4><div style="color:var(--muted)">${nl(o.text)}</div>${o.code ? `<span class="code">${esc(o.code)}</span>` : ""}</div>`).join("")}</div></div></section>` : "";
  const gallery = (alt) => (c.gallery.images || []).filter((g) => g.url).length ? `<section class="sec${alt ? " alt" : ""}" id="gallery"><div class="wrap"><div class="eyebrow">Gallery</div><h2>${esc(c.gallery.title)}</h2><div class="gal${R}" style="margin-top:20px">${c.gallery.images.filter((g) => g.url).map((g) => `<figure><img src="${url(g.url)}" alt="${esc(g.caption)}" loading="lazy">${g.caption ? `<figcaption>${esc(g.caption)}</figcaption>` : ""}</figure>`).join("")}</div></div></section>` : "";
  const reviews = (alt) => (c.testimonials.items || []).length ? `<section class="sec${alt ? " alt" : ""}" id="reviews"><div class="wrap"><div class="eyebrow">Reviews</div><h2>${esc(c.testimonials.title)}</h2><div class="quotes" style="margin-top:20px">${c.testimonials.items.map((q) => `<div class="quote${R}"><div class="stars">${stars(q.rating)}</div><p>“${nl(q.text)}”</p><b>${esc(q.name)}</b></div>`).join("")}</div></div></section>` : "";
  const form = c.contact.formTitle ? `<div class="enq"><h3>${esc(c.contact.formTitle)}</h3><form class="enq-form" data-enq="${preview ? "preview" : "live"}" novalidate><input name="name" placeholder="Your name" maxlength="80" autocomplete="name"><input name="phone" placeholder="Phone" maxlength="30" autocomplete="tel"><input name="email" type="email" placeholder="Email" maxlength="100" autocomplete="email"><textarea name="message" placeholder="How can we help? (party, catering, feedback…)" rows="4" maxlength="800"></textarea><input name="hp_extra" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true"><button class="btn" type="submit">${esc(c.contact.formButton || "Send message")}</button><p class="enq-msg" role="status"></p></form></div>` : "";
  const contact = (alt) => `<section class="sec${alt ? " alt" : ""}" id="contact"><div class="wrap"><div class="eyebrow">Contact</div><h2>${esc(c.contact.title)}</h2><p class="lead">${nl(c.contact.text)}</p><div class="info${R}"><dl><dt>Address</dt><dd>${nl(b.address)}${b.mapUrl ? ` · <a href="${url(b.mapUrl)}" target="_blank" rel="noopener">Get directions</a>` : ""}</dd>${b.phone ? `<dt>Phone</dt><dd><a href="tel:${esc(digits(b.phone))}">${esc(b.phone)}</a></dd>` : ""}${b.email ? `<dt>Email</dt><dd><a href="mailto:${esc(b.email)}">${esc(b.email)}</a></dd>` : ""}<a class="btn" href="${ctaHref(c.contact.buttonLink)}">${esc(c.contact.buttonText || "Call us")}</a></dl><table class="hours">${(c.contact.hours || []).map((h) => `<tr><td>${esc(h.day)}</td><td>${esc(h.time)}</td></tr>`).join("")}</table></div>${form}</div></section>`;
  const socials = [["Instagram", b.instagram], ["Facebook", b.facebook], ["YouTube", b.youtube], ["WhatsApp", b.whatsapp ? `https://wa.me/${(digits(b.whatsapp).length === 10 ? "91" : "") + digits(b.whatsapp).replace(/^\+/, "")}` : ""]].filter(([, u]) => u);
  const ftLinks = navItems.map((n) => `<a href="${n.href}"${n.attr}>${n.l}</a>`).join("");
  const phoneRow = b.phone ? `<a class="ft-phone" href="tel:${esc(digits(b.phone))}">${esc(b.phone)}</a>` : "";
  const footer = `<footer><div class="wrap"><div class="ft-grid"><div class="ft-brand"><a class="logo ft-logo${hasLogo ? " has-logo" : ""}" href="${href("home")}"${navAttr("home")}>${logoInner}<span>${esc(b.name)}</span></a>${b.tagline ? `<p class="ft-slogan">${esc(b.tagline)}</p>` : ""}${raw.chrome.footerAbout ? `<p class="ft-about">${nl(c.chrome.footerAbout)}</p>` : ""}</div>${ftLinks ? `<nav class="ft-col ft-links"><h5>Explore</h5>${ftLinks}</nav>` : ""}${phoneRow || b.email || b.address ? `<div class="ft-col ft-contact"><h5>Contact</h5>${phoneRow}${b.email ? `<a href="mailto:${esc(b.email)}">${esc(b.email)}</a>` : ""}${b.address ? `<span class="ft-addr">${nl(b.address)}</span>` : ""}</div>` : ""}</div>${socials.length ? `<div class="soc">${socials.map(([n, u]) => `<a href="${url(u)}" target="_blank" rel="noopener">${n}</a>`).join("")}</div>` : ""}<div class="ft-copy">© ${new Date().getFullYear()} ${esc(b.name)}${raw.chrome.copyright ? ` · ${esc(c.chrome.copyright)}` : ""}${raw.chrome.footerNote ? ` · ${esc(c.chrome.footerNote)}` : ""}</div></div></footer>`;
  const pageHead = (title, sub) => `<section class="pagehead"><div class="wrap"><h1>${esc(title)}</h1>${sub ? `<p class="lead">${nl(sub)}</p>` : ""}</div></section>`;

  // sections in the owner's order, hidden ones dropped; every other section gets the alternate background
  // "See more" under the dishes: opens the restaurant's full menu (browse-only — nothing can be ordered there)
  const menuWithMore = (alt) => {
    const h = menu(alt);
    if (!raw.chrome.seeMore || (!opts.menuUrl && !preview)) return h;
    const btn = `<div class="wrap see-more"><a class="btn see-more-btn" href="${opts.menuUrl ? url(opts.menuUrl) : "#"}" target="_blank" rel="noopener">${esc(c.chrome.seeMore)} →</a></div>`;
    const i = h.lastIndexOf("</section>");
    return i < 0 ? h : h.slice(0, i) + btn + h.slice(i);
  };
  const parts = { hero, menu: menuWithMore, about, offers, gallery, reviews, contact };
  const compose = (ids, start = 0) => {
    const shown = ids.filter((id) => !hidden.includes(id)).sort((a, b) => L.order.indexOf(a) - L.order.indexOf(b));
    let n = start;
    const tag = (id, h) => (edit ? h.replace(/^<section/, `<section data-sec="${id}" data-label="${SECTION_LABELS[id]}"`) : h);
    return shown.map((id) => tag(id, id === "hero" ? hero() : parts[id](n++ % 2 === 1))).join("");
  };
  let body;
  if (!multi) body = compose(["hero", "menu", "about", "offers", "gallery", "reviews", "contact"]);
  else if (page === "home") body = compose(["hero", "offers", "about", "reviews", "gallery"]);
  else if (page === "menu") body = pageHead(c.menu.title) + compose(["menu", "offers"]);
  else if (page === "about") body = pageHead(c.about.title) + compose(["about", "gallery", "reviews"]);
  else body = pageHead(c.contact.title) + compose(["contact"]);

  const shareImg = raw.seo.shareImage || raw.hero.image;
  const seoTitle = raw.seo.title || `${raw.brand.name} — ${raw.brand.tagline}`;
  const script = (anim ? `<script>(function(){var els=document.querySelectorAll('.reveal');if(!('IntersectionObserver' in window)){els.forEach(function(e){e.classList.add('in')});return}var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}})},{threshold:.12});els.forEach(function(e){io.observe(e)})})();</script>` : "")
    + (edit ? `<script>window.__CMS_LISTS=${LISTS_JSON}</script><script>${PREVIEW_JS}</script><script>${layersLib.LAYER_JS}</script>` : preview ? `<script>${PAGE_JS}</script>` : "")
    + (c.contact.formTitle ? `<script>var CMS_BASE=${JSON.stringify(base)};${FORM_JS}</script>` : "")
    + (!preview ? `<script>var CMS_BASE=${JSON.stringify(base)};${TRACK_JS}</script>` : "");
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(seoTitle)}</title><meta name="description" content="${esc(raw.seo.description || raw.hero.subtitle)}">
<meta property="og:title" content="${esc(seoTitle)}"><meta property="og:description" content="${esc(raw.seo.description || raw.hero.subtitle)}">${shareImg ? `<meta property="og:image" content="${url(shareImg)}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${url(shareImg)}">` : ""}<meta property="og:type" content="website"><meta property="og:site_name" content="${esc(raw.brand.name)}">${raw.seo.favicon ? `<link rel="icon" href="${url(raw.seo.favicon)}">` : ""}
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=${googleFonts}&display=swap">
<style>${css(t, th)}${skin.css || ""}${styleCss}${layersLib.LAYER_CSS}${edit ? PREVIEW_CSS + LIST_CSS + layersLib.LAYER_EDIT_CSS : preview ? ".reveal{opacity:1!important;transform:none!important}" : ""}</style></head><body class="sk-${esc(t0.id)}">${header}${body}${footer}${layersLib.layersHtml(raw.layers, { page, edit, url, esc })}${script}${opts.scroll ? `<script>document.documentElement.style.scrollBehavior="auto";window.scrollTo(0,${Number(opts.scroll) || 0});</script>` : ""}</body></html>`;
  return finalizeTokens(prune(html), raw.links || {}).replace(/\u0006[\w.]+/g, "");
}

module.exports = { SITE_LAYER_FIELDS: layersLib.SITE_LAYER_FIELDS, SITE_LAYER_DEFAULTS: layersLib.SITE_LAYER_DEFAULTS, SITE_LAYER_MAX: layersLib.SITE_LAYER_MAX, TEMPLATES, SECTION_HANDLES, byId, meta, SITE_SCHEMA, FONTS, SECTION_IDS, SECTION_LABELS, LAYOUT_OPTIONS, cleanContent, cleanStyles, renderSite };
