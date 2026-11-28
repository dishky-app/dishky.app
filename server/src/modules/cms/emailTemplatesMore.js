/**
 * emailTemplatesMore.js — 15 more ready-made e-mail templates (6 … 20), each with its own layout, structure and colours.
 *
 *   reservation-confirmed  Transactional   booking confirmation with a details card
 *   welcome-subscriber     Engagement      welcome + what to expect
 *   birthday-treat         Engagement      birthday wish with a gift voucher
 *   loyalty-rewards        Engagement      membership card with points and rewards
 *   we-miss-you            Engagement      win-back offer for lapsed guests
 *   order-receipt          Transactional   itemised receipt
 *   chefs-special          Food            one hero dish of the week
 *   newsletter             Newsletter      monthly roundup of stories
 *   festival-greeting      Seasonal        festival wishes with a festive offer
 *   catering-packages      Promotion       catering / party packages with per-plate prices
 *   happy-hour             Promotion       drinks & snacks deals with the hours
 *   feedback-survey        Engagement      one-click 1-5 rating
 *   gift-card              Promotion       sell / share a restaurant gift card
 *   grand-opening          Announcement    new restaurant / new branch
 *   holiday-hours          Announcement    changed opening hours / closure notice
 *
 * Exported as a factory so it can use the helpers of emailTemplates.js without a circular require.
 */
module.exports = function more(H) {
  const { F, esc, nl, color, safeUrl, tint, LAYOUTS, button, img, commonFields, commonDefaults } = H;
  const lab = (t, a, extra = "") => `<div style="font:700 12px Arial,Helvetica,sans-serif;letter-spacing:3px;text-transform:uppercase;color:${a};${extra}">${esc(t)}</div>`;
  const para = (t, col = "#555", size = 15) => `<p style="margin:0;font-size:${size}px;line-height:1.7;color:${col}">${nl(t)}</p>`;
  const band = (inner, bg, pad = "28px 32px", align = "center") => `<tr><td style="background:${bg};padding:${pad};text-align:${align}">${inner}</td></tr>`;
  const cell = (inner, pad = "28px 32px", align = "center", extra = "") => `<tr><td style="padding:${pad};text-align:${align};${extra}">${inner}</td></tr>`;
  const head = (t, col = "#1f1f1f", size = 28, font = "Georgia,serif", weight = 700) => `<h1 style="margin:0 0 10px;font:${weight} ${size}px/1.25 ${font};color:${col}">${esc(t)}</h1>`;
  const code = (t, a, col = a) => `<table role="presentation" align="center" cellpadding="0" cellspacing="0" style="margin:20px auto 0"><tr><td style="border:2px dashed ${a};border-radius:12px;padding:10px 18px;font:700 20px 'Courier New',monospace;letter-spacing:3px;color:${col}">${esc(t)}</td></tr></table>`;
  const btn = (text, link, bg, fg = "#ffffff", radius = 999) => text ? `<table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:22px auto 4px"><tr><td style="background:${bg};border-radius:${radius}px"><a href="${safeUrl(link)}" style="display:inline-block;padding:14px 32px;color:${fg};font:700 15px Arial,sans-serif;text-decoration:none">${esc(text)}</a></td></tr></table>` : "";
  const out = [];

  /* ── 6. RESERVATION CONFIRMED ─────────────────────────────── */
  LAYOUTS.booking = (a) => ({ page: "#eef2f7", font: "Arial,Helvetica,sans-serif", card: `background:#ffffff;border-top:6px solid ${a};border-radius:16px`,
    head: `<tr><td style="padding:26px 32px 4px;text-align:left">@@HEAD@@</td></tr>`, headColor: "#1f1f1f", foot: { bg: "#f6f8fb", text: "#7b8794", strong: "#334155", link: a, align: "left" } });
  out.push({
    id: "reservation-confirmed", name: "Reservation Confirmed", category: "Booking", icon: "✅", description: "Confirm a table booking with all the details and a way to change or cancel.",
    schema: [...commonFields, F.text("headline", "Headline", { max: 80 }), F.area("message", "Message", { max: 400 }), F.text("guestName", "Guest name"), F.text("date", "Date"), F.text("time", "Time"), F.text("guests", "Guests"), F.text("table", "Table / area"), F.text("reference", "Booking reference"), F.area("note", "Good to know", { max: 300 }), F.text("ctaText", "Button text"), F.url("ctaLink", "Manage booking link")],
    defaults: { ...commonDefaults, accent: "#2563eb", subject: "Your table is confirmed ✔", preheader: "We look forward to seeing you.", headline: "You're all set, see you soon!", message: "Your reservation is confirmed. Here are the details — please arrive 10 minutes early so we can seat you right away.", guestName: "Aarav Mehta", date: "Saturday, 14 December", time: "8:00 PM", guests: "4 guests", table: "Window table · Indoor", reference: "#RS-20481", note: "We hold tables for 15 minutes. Need to change something? Use the button below or call us.", ctaText: "Change or cancel booking", ctaLink: "https://example.com/booking" },
    render(c) {
      const a = color(c.accent, "#2563eb"), r = (k, v) => v ? `<tr><td style="padding:11px 0;border-bottom:1px solid #e5eaf0;font-size:12px;letter-spacing:1.5px;text-transform:uppercase;color:#94a3b8;width:110px">${k}</td><td style="padding:11px 0;border-bottom:1px solid #e5eaf0;font-size:15px;font-weight:700;color:#1e293b">${esc(v)}</td></tr>` : "";
      return H.shell(c, cell(`<div style="display:inline-block;width:54px;height:54px;line-height:54px;border-radius:50%;background:${tint(a, 0.86)};color:${a};font-size:28px;text-align:center">✓</div><div style="height:12px"></div>${head(c.headline, "#0f172a", 26, "Arial,sans-serif")}${para(c.message, "#475569")}`, "26px 32px 8px", "left")
        + cell(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;border:1px solid #e5eaf0;border-radius:12px"><tr><td style="padding:8px 20px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${r("Name", c.guestName)}${r("Date", c.date)}${r("Time", c.time)}${r("Party", c.guests)}${r("Seating", c.table)}${r("Reference", c.reference)}</table></td></tr></table>`, "10px 32px", "left")
        + cell(`${para(c.note, "#64748b", 13.5)}${btn(c.ctaText, c.ctaLink, a, "#ffffff", 10)}`, "6px 32px 30px", "left"), "booking");
    },
  });

  /* ── 7. WELCOME ───────────────────────────────────────────── */
  LAYOUTS.bright = (a) => ({ page: a, font: "'Trebuchet MS',Arial,sans-serif", card: "background:#ffffff;border-radius:22px", head: `<tr><td align="center" style="background:${tint(a, 0.9)};padding:24px">@@HEAD@@</td></tr>`, headColor: a, foot: { bg: "#ffffff", text: "#8a8a8a", strong: "#444444", link: a, align: "center", rule: true } });
  out.push({
    id: "welcome-subscriber", name: "Welcome Email", category: "Engagement", icon: "👋", description: "Greet new subscribers, tell them what to expect and give a first-visit treat.",
    schema: [...commonFields, F.image("heroImage", "Banner image"), F.text("headline", "Headline", { max: 80 }), F.area("intro", "Intro message", { max: 400 }),
      F.list("perks", "What to expect", [F.text("emoji", "Emoji"), F.text("title", "Title"), F.text("text", "Short text")], { max: 4, itemLabel: "title" }), F.text("offerText", "Welcome offer"), F.text("code", "Coupon code"), F.text("ctaText", "Button text"), F.url("ctaLink", "Button link")],
    defaults: { ...commonDefaults, accent: "#f97316", subject: "Welcome to the family 🍽️", preheader: "A little treat for your first visit inside.", headline: "Welcome — we're so glad you're here!", intro: "Thanks for joining our list. Expect honest food, warm service and the occasional surprise.",
      perks: [{ emoji: "🍴", title: "New dishes first", text: "Be the first to try seasonal menus." }, { emoji: "🎁", title: "Members' treats", text: "Birthday surprises and private offers." }, { emoji: "📅", title: "Easy booking", text: "Reserve a table in seconds." }], offerText: "Enjoy a free starter on your first visit", code: "WELCOME10", ctaText: "Book your first table", ctaLink: "https://example.com/reserve", heroImage: "" },
    render(c) {
      const a = color(c.accent, "#f97316"), perks = (c.perks || []).map((p) => `<td width="33%" valign="top" style="padding:0 3px;text-align:center"><div style="font-size:30px">${esc(p.emoji)}</div><div style="font:700 14px Arial;color:#222;margin:6px 0 4px">${esc(p.title)}</div><div style="font-size:12.5px;line-height:1.5;color:#777">${esc(p.text)}</div></td>`).join("");
      return H.shell(c, img(c.heroImage, c.headline, 220) + cell(`${head(c.headline, a, 30, "'Trebuchet MS',Arial,sans-serif", 800)}${para(c.intro)}`, "30px 32px 12px")
        + (perks ? cell(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${perks}</tr></table>`, "14px 10px") : "")
        + band(`<div style="font:700 17px Arial;color:#222">${esc(c.offerText)}</div>${code(c.code, a)}${btn(c.ctaText, c.ctaLink, a)}`, tint(a, 0.92), "26px 32px 30px"), "bright");
    },
  });

  /* ── 8. BIRTHDAY ──────────────────────────────────────────── */
  LAYOUTS.party = (a) => ({ page: tint(a, 0.9), font: "'Trebuchet MS',Arial,sans-serif", card: `background:#ffffff;border-radius:18px;border:3px solid ${a}`,
    head: `<tr><td align="center" style="background:${a};padding:10px;font-size:22px;letter-spacing:10px;color:#ffffff">🎈 🎉 🎂 🎉 🎈</td></tr><tr><td align="center" style="padding:20px 24px 0">@@HEAD@@</td></tr>`, headColor: a, foot: { bg: a, text: "#ffffff", strong: "#ffffff", link: "#ffffff", align: "center" } });
  out.push({
    id: "birthday-treat", name: "Birthday Treat", category: "Engagement", icon: "🎂", description: "Wish a guest happy birthday and send a gift voucher to use this month.",
    schema: [...commonFields, F.text("headline", "Headline", { max: 80 }), F.area("message", "Message", { max: 400 }), F.text("giftTitle", "Gift"), F.text("giftText", "Gift details"), F.text("code", "Voucher code"), F.text("validity", "Valid until"), F.text("ctaText", "Button text"), F.url("ctaLink", "Button link"), F.text("signoff", "Sign-off")],
    defaults: { ...commonDefaults, accent: "#ec4899", subject: "Happy birthday {{name}}! 🎂 A gift from us", preheader: "Your birthday dessert is on the house.", headline: "Happy Birthday!", message: "Another year, another reason to celebrate — and we'd love to be part of it. Come in this month and let us spoil you.", giftTitle: "Free birthday dessert", giftText: "Plus a complimentary soft drink for the birthday star.", code: "BDAY-FREE", validity: "Valid for 30 days from your birthday", ctaText: "Reserve your table", ctaLink: "https://example.com/reserve", signoff: "With love, everyone at the restaurant" },
    render(c) {
      const a = color(c.accent, "#ec4899");
      return H.shell(c, cell(`<div style="font-size:56px;line-height:1.1">🎂</div>${head(c.headline, a, 36, "'Trebuchet MS',Arial,sans-serif", 800)}${para(c.message)}`, "14px 32px 6px")
        + cell(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${tint(a, 0.9)};border-radius:16px"><tr><td style="padding:22px;text-align:center"><div style="font-size:30px">🎁</div><div style="font:800 21px Arial;color:#222;margin-top:4px">${esc(c.giftTitle)}</div><div style="font-size:14px;color:#666;margin-top:4px">${esc(c.giftText)}</div>${code(c.code, a)}<div style="margin-top:10px;font-size:12.5px;color:#888">${esc(c.validity)}</div></td></tr></table>`, "14px 32px")
        + cell(`${btn(c.ctaText, c.ctaLink, a)}<div style="margin-top:14px;font:italic 15px Georgia,serif;color:#777">${esc(c.signoff)}</div>`, "4px 32px 30px"), "party");
    },
  });

  /* ── 9. LOYALTY ───────────────────────────────────────────── */
  LAYOUTS.dark = (a) => ({ page: "#0f0f12", font: "Arial,Helvetica,sans-serif", card: "background:#17171c;border-radius:20px;border:1px solid #2a2a33", head: `<tr><td style="padding:26px 32px 0;text-align:left">@@HEAD@@</td></tr>`, headColor: "#ffffff", foot: { bg: "#101014", text: "#7d7d88", strong: "#d4d4dc", link: a, align: "left" } });
  out.push({
    id: "loyalty-rewards", name: "Loyalty Rewards Update", category: "Engagement", icon: "⭐", description: "Show a member their points, tier and the rewards they can claim.",
    schema: [...commonFields, F.text("headline", "Headline", { max: 80 }), F.area("message", "Message", { max: 300 }), F.text("memberName", "Member name"), F.text("tier", "Tier (e.g. Gold)"), F.text("points", "Points balance"), F.text("toNext", "Progress note"), F.text("progress", "Progress % (0-100)", { max: 3 }),
      F.list("rewards", "Rewards", [F.text("title", "Reward"), F.text("cost", "Points needed")], { max: 5, itemLabel: "title" }), F.text("ctaText", "Button text"), F.url("ctaLink", "Button link")],
    defaults: { ...commonDefaults, accent: "#f5b82e", subject: "You have 1,250 points to spend ⭐", preheader: "Your next reward is only 250 points away.", headline: "Your rewards are growing", message: "Thank you for being one of our regulars. Here's where you stand.", memberName: "Aarav Mehta", tier: "GOLD MEMBER", points: "1,250", toNext: "250 points to Platinum", progress: "80",
      rewards: [{ title: "Free dessert", cost: "400 pts" }, { title: "Free main course", cost: "900 pts" }, { title: "Dinner for two", cost: "1,800 pts" }], ctaText: "Redeem rewards", ctaLink: "https://example.com/rewards" },
    render(c) {
      const a = color(c.accent, "#f5b82e"), pct = Math.max(0, Math.min(100, parseInt(String(c.progress).replace(/\D/g, ""), 10) || 0)), rw = (c.rewards || []).map((r) => `<tr><td style="padding:12px 0;border-bottom:1px solid #2a2a33;font-size:15px;color:#e8e8ee">${esc(r.title)}</td><td align="right" style="padding:12px 0;border-bottom:1px solid #2a2a33;font:700 14px Arial;color:${a}">${esc(r.cost)}</td></tr>`).join("");
      return H.shell(c, cell(`${head(c.headline, "#ffffff", 26, "Arial,sans-serif")}${para(c.message, "#a1a1ad")}`, "18px 32px 10px", "left")
        + cell(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${a};border-radius:16px"><tr><td style="padding:22px 24px;text-align:left"><div style="font:700 11px Arial;letter-spacing:3px;color:#3a2a00">${esc(c.tier)}</div><div style="font:800 46px/1.1 Arial;color:#1a1200;margin:6px 0">${esc(c.points)} <span style="font-size:16px;font-weight:700">points</span></div><div style="font-size:14px;color:#3a2a00">${esc(c.memberName)}</div><div style="height:8px;background:rgba(0,0,0,.18);border-radius:8px;margin:14px 0 6px"><div style="width:${pct}%;height:8px;background:#1a1200;border-radius:8px"></div></div><div style="font-size:12px;color:#3a2a00">${esc(c.toNext)}</div></td></tr></table>`, "10px 32px", "left")
        + cell(`<div style="font:700 12px Arial;letter-spacing:3px;color:#7d7d88;text-transform:uppercase;margin-bottom:4px">Rewards you can claim</div><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rw}</table>${btn(c.ctaText, c.ctaLink, a, "#1a1200")}`, "12px 32px 30px", "left"), "dark");
    },
  });

  /* ── 10. WE MISS YOU ──────────────────────────────────────── */
  LAYOUTS.soft = (a) => ({ page: "#fff7ed", font: "Georgia,'Times New Roman',serif", card: "background:#ffffff;border-radius:26px;box-shadow:0 6px 24px rgba(0,0,0,.06)", head: `<tr><td align="center" style="padding:30px 24px 0">@@HEAD@@</td></tr>`, headColor: a, foot: { bg: "#ffffff", text: "#a08f7d", strong: "#7a6a58", link: a, align: "center", rule: true } });
  out.push({
    id: "we-miss-you", name: "We Miss You", category: "Engagement", icon: "💛", description: "Win back guests who haven't visited for a while with a friendly offer.",
    schema: [...commonFields, F.text("headline", "Headline", { max: 80 }), F.area("message", "Message", { max: 500 }), F.text("offer", "Offer"), F.text("code", "Coupon code"), F.text("validity", "Valid until"), F.text("ctaText", "Button text"), F.url("ctaLink", "Button link"), F.text("signoff", "Sign-off")],
    defaults: { ...commonDefaults, accent: "#d97706", subject: "It's been a while, {{name}} 💛", preheader: "Come back and enjoy 20% off.", headline: "We miss you!", message: "Your usual table has been looking a little lonely. We've been cooking up new dishes and we'd love for you to try them — so here's something to make coming back easy.", offer: "20% off your next visit", code: "COMEBACK20", validity: "Valid for the next 14 days", ctaText: "Book a table", ctaLink: "https://example.com/reserve", signoff: "Hope to see you soon — the team" },
    render(c) {
      const a = color(c.accent, "#d97706");
      return H.shell(c, cell(`<div style="font-size:60px;line-height:1.1">🥺</div>${head(c.headline, "#3b2f23", 34, "Georgia,serif")}${para(c.message, "#6b5d4d", 16)}`, "20px 20px 6px")
        + cell(`<div style="background:${tint(a, 0.92)};border-radius:18px;padding:22px"><div style="font:700 24px Georgia,serif;color:${a}">${esc(c.offer)}</div>${code(c.code, a)}<div style="margin-top:10px;font:13px Arial;color:#9a8a76">${esc(c.validity)}</div></div>${btn(c.ctaText, c.ctaLink, a)}<div style="margin-top:14px;font:italic 15px Georgia,serif;color:#8b7b66">${esc(c.signoff)}</div>`, "14px 20px 32px"), "soft");
    },
  });

  /* ── 11. ORDER RECEIPT ────────────────────────────────────── */
  LAYOUTS.receipt = () => ({ page: "#e4e4e4", font: "'Courier New',Courier,monospace", width: 440, card: "background:#fffdf8;border-radius:0", head: `<tr><td align="center" style="padding:28px 24px 8px;border-bottom:2px dashed #999">@@HEAD@@</td></tr>`, headColor: "#222222", foot: { bg: "#fffdf8", text: "#777777", strong: "#222222", link: "#222222", align: "center", rule: true } });
  out.push({
    id: "order-receipt", name: "Order Receipt", category: "Booking", icon: "🧾", description: "An itemised thank-you receipt for online or takeaway orders.",
    schema: [...commonFields, F.text("headline", "Headline", { max: 60 }), F.text("orderNo", "Order number"), F.text("date", "Date & time"), F.text("customer", "Customer"),
      F.list("items", "Items", [F.text("name", "Item"), F.text("qty", "Qty"), F.text("price", "Price")], { max: 12, itemLabel: "name" }), F.text("subtotal", "Subtotal"), F.text("tax", "Tax"), F.text("total", "Total"), F.text("payment", "Payment method"), F.text("message", "Closing message"), F.text("ctaText", "Button text"), F.url("ctaLink", "Button link")],
    defaults: { ...commonDefaults, accent: "#111111", subject: "Your order receipt #4821", preheader: "Thank you for your order.", headline: "Thanks for your order!", orderNo: "Order #4821", date: "28 Nov 2026 · 8:14 PM", customer: "Aarav Mehta",
      items: [{ name: "Double Smash Burger", qty: "2", price: "₹498" }, { name: "Loaded Fries", qty: "1", price: "₹149" }, { name: "Oreo Shake", qty: "2", price: "₹338" }], subtotal: "₹985", tax: "₹49", total: "₹1,034", payment: "Paid by UPI", message: "Enjoy your meal! See you again soon.", ctaText: "Order again", ctaLink: "https://example.com/order" },
    render(c) {
      const it = (c.items || []).map((i) => `<tr><td style="padding:6px 0;font-size:14px;color:#222">${esc(i.name)} <span style="color:#888">× ${esc(i.qty)}</span></td><td align="right" style="padding:6px 0;font-size:14px;color:#222">${esc(i.price)}</td></tr>`).join(""), tr = (k, v, b) => v ? `<tr><td style="padding:4px 0;font-size:${b ? 17 : 13}px;font-weight:${b ? 700 : 400};color:#222">${k}</td><td align="right" style="padding:4px 0;font-size:${b ? 17 : 13}px;font-weight:${b ? 700 : 400};color:#222">${esc(v)}</td></tr>` : "";
      return H.shell(c, cell(`<div style="font-size:18px;font-weight:700;color:#222;margin-bottom:6px">${esc(c.headline)}</div><div style="font-size:12.5px;color:#777;line-height:1.7">${esc(c.orderNo)}<br>${esc(c.date)}<br>${esc(c.customer)}</div>`, "18px 28px 8px", "left")
        + cell(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px dashed #999;border-bottom:1px dashed #999;margin:6px 0"><tr><td><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0">${it}</table></td></tr></table><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${tr("Subtotal", c.subtotal)}${tr("Tax", c.tax)}${tr("TOTAL", c.total, true)}</table><div style="margin-top:10px;font-size:12.5px;color:#777">${esc(c.payment)}</div>`, "4px 28px", "left")
        + cell(`<div style="font-size:13px;color:#555">${esc(c.message)}</div>${btn(c.ctaText, c.ctaLink, "#111111", "#ffffff", 4)}`, "10px 28px 28px"), "receipt");
    },
  });

  /* ── 12. CHEF'S SPECIAL ───────────────────────────────────── */
  LAYOUTS.noir = (a) => ({ page: "#000000", font: "Georgia,'Times New Roman',serif", card: "background:#111111;border-radius:0", head: `<tr><td align="center" style="padding:26px 24px 14px;border-bottom:1px solid #2b2b2b">@@HEAD@@</td></tr>`, headColor: a, foot: { bg: "#0a0a0a", text: "#777777", strong: "#cfcfcf", link: a, align: "center" } });
  out.push({
    id: "chefs-special", name: "Chef's Special of the Week", category: "Food", icon: "👨‍🍳", description: "Put one hero dish in the spotlight with a big photo and a short story.",
    schema: [...commonFields, F.image("heroImage", "Dish photo"), F.text("kicker", "Small heading"), F.text("dish", "Dish name", { max: 60 }), F.area("story", "Story", { max: 400 }), F.text("price", "Price"), F.text("available", "Available"),
      F.list("notes", "Tasting notes", [F.text("text", "Note")], { max: 5, itemLabel: "text" }), F.text("ctaText", "Button text"), F.url("ctaLink", "Button link")],
    defaults: { ...commonDefaults, accent: "#d4a853", subject: "This week's chef's special: Lobster Thermidor", preheader: "Only available until Sunday.", heroImage: "", kicker: "Chef's special", dish: "Lobster Thermidor", story: "Fresh lobster, cognac cream and a golden gruyère crust. Our chef has been perfecting this classic all season — and now it's yours to try.", price: "₹1,299", available: "Thursday to Sunday · while stocks last",
      notes: [{ text: "Buttery" }, { text: "Rich" }, { text: "Smoky finish" }], ctaText: "Reserve your portion", ctaLink: "https://example.com/reserve" },
    render(c) {
      const a = color(c.accent, "#d4a853"), notes = (c.notes || []).filter((n) => n.text).map((n) => `<span style="display:inline-block;border:1px solid ${a};border-radius:999px;padding:5px 14px;margin:3px;font:12px Arial;color:${a}">${esc(n.text)}</span>`).join("");
      return H.shell(c, img(c.heroImage, c.dish, 300) + cell(`${lab(c.kicker, a)}<div style="font:400 38px/1.15 Georgia,serif;color:#ffffff;margin:10px 0 12px">${esc(c.dish)}</div><div style="font:700 26px Georgia,serif;color:${a}">${esc(c.price)}</div><div style="height:16px"></div>${para(c.story, "#b9b9b9", 15.5)}<div style="margin-top:14px">${notes}</div><div style="margin-top:14px;font:12.5px Arial;color:#888;letter-spacing:1px">${esc(c.available)}</div>${btn(c.ctaText, c.ctaLink, a, "#111111", 2)}`, "30px 36px 34px"), "noir");
    },
  });

  /* ── 13. NEWSLETTER ───────────────────────────────────────── */
  LAYOUTS.paper = (a) => ({ page: "#f5f5f2", font: "Georgia,'Times New Roman',serif", card: "background:#ffffff;border-top:5px double #222222", head: `<tr><td style="padding:26px 32px 14px;text-align:left;border-bottom:1px solid #222">@@HEAD@@</td></tr>`, headColor: "#111111", foot: { bg: "#ffffff", text: "#8a8a8a", strong: "#222222", link: "#222222", align: "left", rule: true } });
  out.push({
    id: "newsletter", name: "Monthly Newsletter", category: "Newsletter", icon: "📰", description: "A tidy roundup: a headline story, a few short pieces and an upcoming event.",
    schema: [...commonFields, F.text("issue", "Issue line (e.g. December 2026 · Issue 12)"), F.image("heroImage", "Top story image"), F.text("headline", "Top story headline", { max: 90 }), F.area("intro", "Top story text", { max: 500 }), F.text("readMore", "Read-more text"), F.url("readLink", "Read-more link"),
      F.list("stories", "More stories", [F.image("image", "Photo"), F.text("title", "Title"), F.area("text", "Short text"), F.url("link", "Link")], { max: 4, itemLabel: "title" }), F.text("sign", "Sign-off")],
    defaults: { ...commonDefaults, accent: "#b91c1c", subject: "The Kitchen Table — December", preheader: "New menu, a chef interview and a festive special.", issue: "December 2026 · Issue 12", heroImage: "", headline: "Inside our winter menu", intro: "Cold evenings call for warm plates. This month our kitchen team rebuilt the menu around slow-cooked comfort — here's what changed and why.", readMore: "Read the full story →", readLink: "https://example.com/blog",
      stories: [{ image: "", title: "Meet the chef: Priya Nair", text: "Fifteen years, three cities and one very strong opinion on tadka.", link: "https://example.com/chef" }, { image: "", title: "Our neighbourhood suppliers", text: "Where your vegetables come from and who grows them.", link: "https://example.com/suppliers" }, { image: "", title: "Festive bookings are open", text: "Group tables for December are filling up — reserve early.", link: "https://example.com/reserve" }], sign: "— The Kitchen Table team" },
    render(c) {
      const a = color(c.accent, "#b91c1c"), st = (c.stories || []).map((s) => `<tr><td style="padding:16px 0;border-top:1px solid #e5e5e0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${s.image ? `<td width="120" valign="top" style="padding-right:16px"><img src="${safeUrl(s.image)}" alt="${esc(s.title)}" width="120" style="display:block;width:120px;border:0"></td>` : ""}<td valign="top" style="text-align:left"><a href="${safeUrl(s.link)}" style="font:700 17px Georgia,serif;color:#111;text-decoration:none">${esc(s.title)}</a><div style="font:14px/1.6 Georgia,serif;color:#555;margin-top:4px">${esc(s.text)}</div></td></tr></table></td></tr>`).join("");
      return H.shell(c, cell(`<div style="font:12px Arial;letter-spacing:2px;text-transform:uppercase;color:#888">${esc(c.issue)}</div>`, "10px 32px 0", "left") + img(c.heroImage, c.headline, 260)
        + cell(`<h1 style="margin:0 0 10px;font:700 30px/1.2 Georgia,serif;color:#111">${esc(c.headline)}</h1>${para(c.intro, "#444", 16)}<div style="margin-top:12px"><a href="${safeUrl(c.readLink)}" style="font:700 14px Arial;color:${a};text-decoration:none">${esc(c.readMore)}</a></div>`, "20px 32px 8px", "left")
        + `<tr><td style="padding:0 32px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${st}</table></td></tr>` + cell(`<div style="font:italic 15px Georgia,serif;color:#777">${esc(c.sign)}</div>`, "14px 32px 26px", "left"), "paper");
    },
  });

  /* ── 14. FESTIVAL GREETING ────────────────────────────────── */
  LAYOUTS.festive = (a) => ({ page: "#3b0a14", font: "Georgia,'Times New Roman',serif", card: `background:#5a1122;border:2px solid ${a};border-radius:6px`, head: `<tr><td align="center" style="padding:26px 24px 6px;font-size:22px;letter-spacing:12px;color:${a}">✦ ✦ ✦<div style="height:8px"></div>@@HEAD@@</td></tr>`, headColor: a, foot: { bg: "#3b0a14", text: "#d9b8bd", strong: "#ffffff", link: a, align: "center" } });
  out.push({
    id: "festival-greeting", name: "Festival Greeting", category: "Seasonal", icon: "🪔", description: "Send warm festival wishes along with a special festive offer or menu.",
    schema: [...commonFields, F.image("heroImage", "Banner image"), F.text("greeting", "Greeting", { max: 60 }), F.text("headline", "Headline", { max: 80 }), F.area("message", "Message", { max: 500 }), F.text("offerTitle", "Festive offer"), F.text("offerText", "Offer details"), F.text("ctaText", "Button text"), F.url("ctaLink", "Button link"), F.text("signoff", "Sign-off")],
    defaults: { ...commonDefaults, accent: "#f2c14e", subject: "Wishing you a joyous Diwali 🪔", preheader: "Light, love and a festive feast.", heroImage: "", greeting: "Happy Diwali", headline: "May your table always be full", message: "From our kitchen to your home — we wish you light, laughter and plenty of sweets. Thank you for celebrating with us all year.", offerTitle: "Festive feast for the family", offerText: "A special 5-course thali with sweets, available all festival week.", ctaText: "Book the festive table", ctaLink: "https://example.com/reserve", signoff: "Warm wishes, your restaurant family" },
    render(c) {
      const a = color(c.accent, "#f2c14e");
      return H.shell(c, img(c.heroImage, c.headline, 240) + cell(`${lab(c.greeting, a, "letter-spacing:5px")}<div style="font:400 34px/1.25 Georgia,serif;color:#ffffff;margin:12px 0">${esc(c.headline)}</div>${para(c.message, "#ecd2d6", 16)}`, "30px 36px 10px")
        + cell(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid ${a};border-radius:6px"><tr><td style="padding:20px;text-align:center"><div style="font:700 20px Georgia,serif;color:${a}">${esc(c.offerTitle)}</div><div style="font-size:14px;color:#ecd2d6;margin-top:6px;line-height:1.6">${esc(c.offerText)}</div></td></tr></table>${btn(c.ctaText, c.ctaLink, a, "#3b0a14", 4)}<div style="margin-top:16px;font:italic 15px Georgia,serif;color:#d9b8bd">${esc(c.signoff)}</div>`, "10px 36px 34px"), "festive");
    },
  });

  /* ── 15. CATERING PACKAGES ────────────────────────────────── */
  LAYOUTS.corporate = (a) => ({ page: "#e8edf3", font: "Arial,Helvetica,sans-serif", card: "background:#ffffff;border-radius:2px", head: `<tr><td style="background:#14213d;padding:22px 32px;text-align:left"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td>@@HEAD@@</td><td align="right" style="width:60px"><div style="height:4px;width:60px;background:${a}"></div></td></tr></table></td></tr>`, headColor: "#ffffff", foot: { bg: "#14213d", text: "#aeb8cc", strong: "#ffffff", link: "#ffffff", align: "left" } });
  out.push({
    id: "catering-packages", name: "Catering & Party Packages", category: "Promotion", icon: "🥂", description: "Present your party and corporate catering packages with per-plate pricing.",
    schema: [...commonFields, F.image("heroImage", "Banner image"), F.text("headline", "Headline", { max: 80 }), F.area("intro", "Intro message", { max: 400 }),
      F.list("packages", "Packages", [F.text("name", "Package name"), F.text("price", "Price per plate"), F.area("includes", "What's included (one per line)"), F.text("min", "Minimum guests")], { max: 4, itemLabel: "name" }), F.text("note", "Note"), F.text("ctaText", "Button text"), F.url("ctaLink", "Button link")],
    defaults: { ...commonDefaults, accent: "#e0a100", subject: "Catering for your next event — packages from ₹399", preheader: "Birthdays, offices and weddings, done right.", heroImage: "", headline: "We bring the feast to you", intro: "From intimate gatherings to large celebrations, our team handles the menu, the setup and the service.",
      packages: [{ name: "Classic", price: "₹399 / plate", includes: "3 starters\n2 mains + rice\nBreads & dessert", min: "Min. 25 guests" }, { name: "Premium", price: "₹649 / plate", includes: "5 starters\n3 mains + biryani\nLive counter & 2 desserts", min: "Min. 50 guests" }, { name: "Grand", price: "₹999 / plate", includes: "Full multi-cuisine buffet\nDecor & service staff\nWelcome drinks", min: "Min. 100 guests" }], note: "Free tasting for bookings above 50 guests.", ctaText: "Request a quote", ctaLink: "https://example.com/catering" },
    render(c) {
      const a = color(c.accent, "#e0a100"), pk = (c.packages || []).map((p) => `<tr><td style="padding:0 0 12px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #dde3ec;border-left:5px solid ${a}"><tr><td style="padding:16px 18px;text-align:left"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="font:800 18px Arial;color:#14213d">${esc(p.name)}</td><td align="right" style="font:800 17px Arial;color:#14213d">${esc(p.price)}</td></tr></table><div style="font-size:13.5px;line-height:1.7;color:#55627a;margin-top:6px">${(String(p.includes || "").split("\n").map((l) => `✓ ${esc(l)}`).join("<br>"))}</div><div style="font:700 11px Arial;letter-spacing:1px;text-transform:uppercase;color:#8a96ab;margin-top:6px">${esc(p.min)}</div></td></tr></table></td></tr>`).join("");
      return H.shell(c, img(c.heroImage, c.headline, 220) + cell(`<h1 style="margin:0 0 8px;font:800 28px/1.2 Arial;color:#14213d">${esc(c.headline)}</h1>${para(c.intro, "#55627a")}`, "28px 32px 14px", "left")
        + `<tr><td style="padding:4px 32px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${pk}</table></td></tr>` + cell(`<div style="font-size:13px;color:#8a96ab">${esc(c.note)}</div>${btn(c.ctaText, c.ctaLink, "#14213d", "#ffffff", 2)}`, "4px 32px 32px", "left"), "corporate");
    },
  });

  /* ── 16. HAPPY HOUR ───────────────────────────────────────── */
  LAYOUTS.neon = (a) => ({ page: "#07071a", font: "Arial,Helvetica,sans-serif", card: `background:#12122b;border:2px solid ${a};border-radius:18px`, head: `<tr><td align="center" style="padding:24px 24px 0">@@HEAD@@</td></tr>`, headColor: a, foot: { bg: "#0d0d22", text: "#7c7ca3", strong: "#dcdcf5", link: a, align: "center" } });
  out.push({
    id: "happy-hour", name: "Happy Hour", category: "Promotion", icon: "🍹", description: "Announce happy-hour timings with drink and snack deals.",
    schema: [...commonFields, F.text("kicker", "Small heading"), F.text("headline", "Headline", { max: 40 }), F.text("hours", "Hours (big)"), F.text("days", "Days"), F.list("deals", "Deals", [F.text("name", "Deal"), F.text("price", "Price")], { max: 6, itemLabel: "name" }), F.text("note", "Note"), F.text("ctaText", "Button text"), F.url("ctaLink", "Button link")],
    defaults: { ...commonDefaults, accent: "#22d3ee", subject: "Happy hour is on: 5–8 PM 🍹", preheader: "Buy one, get one on all cocktails.", kicker: "Every weekday", headline: "HAPPY HOUR", hours: "5 – 8 PM", days: "Monday to Friday", deals: [{ name: "Buy 1 Get 1 · all cocktails", price: "" }, { name: "Craft beer pints", price: "₹149" }, { name: "Loaded nachos", price: "₹199" }, { name: "Wings basket", price: "₹229" }], note: "Dine-in only. Valid ID required for alcohol.", ctaText: "Reserve a table", ctaLink: "https://example.com/reserve" },
    render(c) {
      const a = color(c.accent, "#22d3ee"), d = (c.deals || []).map((x) => `<tr><td style="padding:13px 0;border-bottom:1px solid #26264d;font-size:16px;color:#ececff;text-align:left">${esc(x.name)}</td><td align="right" style="padding:13px 0;border-bottom:1px solid #26264d;font:800 17px Arial;color:${a}">${esc(x.price)}</td></tr>`).join("");
      return H.shell(c, cell(`${lab(c.kicker, "#a78bfa", "letter-spacing:5px")}<div style="font:900 44px/1.1 Arial;color:${a};letter-spacing:3px;margin:10px 0;text-shadow:0 0 18px ${a}">${esc(c.headline)}</div><div style="font:800 34px Arial;color:#ffffff">${esc(c.hours)}</div><div style="font-size:13px;color:#9a9ac7;margin-top:4px;letter-spacing:2px;text-transform:uppercase">${esc(c.days)}</div>`, "24px 32px 10px")
        + cell(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${d}</table>`, "8px 32px 4px") + cell(`<div style="font-size:12.5px;color:#7c7ca3">${esc(c.note)}</div>${btn(c.ctaText, c.ctaLink, a, "#07071a")}`, "6px 32px 30px"), "neon");
    },
  });

  /* ── 17. FEEDBACK SURVEY ──────────────────────────────────── */
  LAYOUTS.clean = (a) => ({ page: "#f4f4f5", font: "Arial,Helvetica,sans-serif", card: "background:#ffffff;border-radius:12px;border:1px solid #e4e4e7", head: `<tr><td align="center" style="padding:24px 24px 0">@@HEAD@@</td></tr>`, headColor: "#18181b", foot: { bg: "#ffffff", text: "#a1a1aa", strong: "#52525b", link: "#52525b", align: "center", rule: true } });
  out.push({
    id: "feedback-survey", name: "Feedback Survey", category: "Engagement", icon: "📝", description: "Ask for a one-click 1–5 rating straight from the email.",
    schema: [...commonFields, F.text("headline", "Headline", { max: 80 }), F.area("message", "Message", { max: 300 }), F.url("surveyLink", "Survey link (the rating is added as ?rating=1…5)"), F.text("low", "Low label"), F.text("high", "High label"), F.text("note", "Footnote"), F.text("ctaText", "Optional button text"), F.url("ctaLink", "Optional button link")],
    defaults: { ...commonDefaults, accent: "#10b981", subject: "How was your meal, {{name}}?", preheader: "One tap — it takes five seconds.", headline: "How was your visit?", message: "Your opinion helps us get better. Tap a number to tell us how we did.", surveyLink: "https://example.com/feedback", low: "Not great", high: "Loved it", note: "It takes five seconds and goes straight to our manager.", ctaText: "Leave a detailed review", ctaLink: "https://example.com/review" },
    render(c) {
      const a = color(c.accent, "#10b981"), sep = String(c.surveyLink || "").includes("?") ? "&" : "?", cols = ["#ef4444", "#f97316", "#eab308", "#84cc16", a];
      const nums = [1, 2, 3, 4, 5].map((n, i) => `<td style="padding:0 3px"><a href="${safeUrl(c.surveyLink)}${sep}rating=${n}" style="display:block;width:44px;height:44px;border-radius:50%;background:${cols[i]};color:#ffffff;font:800 20px/44px Arial;text-align:center;text-decoration:none">${n}</a></td>`).join("");
      return H.shell(c, cell(`<div style="font-size:44px">💬</div>${head(c.headline, "#18181b", 28, "Arial,sans-serif", 800)}${para(c.message, "#52525b")}`, "20px 32px 8px")
        + cell(`<table role="presentation" align="center" cellpadding="0" cellspacing="0"><tr>${nums}</tr></table><table role="presentation" align="center" width="260" cellpadding="0" cellspacing="0" style="margin-top:8px"><tr><td style="font-size:12px;color:#a1a1aa;text-align:left">${esc(c.low)}</td><td style="font-size:12px;color:#a1a1aa;text-align:right">${esc(c.high)}</td></tr></table>`, "14px 8px")
        + cell(`<div style="font-size:12.5px;color:#a1a1aa">${esc(c.note)}</div>${c.ctaText ? `<div style="margin-top:12px"><a href="${safeUrl(c.ctaLink)}" style="font:700 14px Arial;color:${a};text-decoration:underline">${esc(c.ctaText)}</a></div>` : ""}`, "6px 32px 28px"), "clean");
    },
  });

  /* ── 18. GIFT CARD ────────────────────────────────────────── */
  LAYOUTS.ribbon = (a) => ({ page: tint(a, 0.88), font: "Georgia,'Times New Roman',serif", card: "background:#ffffff;border-radius:10px", head: `<tr><td style="height:12px;background:${a};line-height:12px;font-size:1px">&nbsp;</td></tr><tr><td align="center" style="padding:24px 24px 0">@@HEAD@@</td></tr>`, headColor: a, foot: { bg: tint(a, 0.94), text: "#7d7d7d", strong: "#444444", link: a, align: "center" } });
  out.push({
    id: "gift-card", name: "Gift Card", category: "Promotion", icon: "🎁", description: "Sell or share a restaurant gift card with a clear amount and redeem code.",
    schema: [...commonFields, F.text("headline", "Headline", { max: 80 }), F.area("message", "Message", { max: 300 }), F.text("amount", "Card value"), F.text("cardLabel", "Card label"), F.text("to", "To"), F.text("from", "From"), F.text("code", "Redeem code"), F.text("validity", "Validity"), F.text("ctaText", "Button text"), F.url("ctaLink", "Button link")],
    defaults: { ...commonDefaults, accent: "#b45309", subject: "A gift for you 🎁", preheader: "Redeem it any time this year.", headline: "A little something, just for you", message: "Someone special thought of you. Use this gift card on any visit — food, drinks and desserts included.", amount: "₹1,500", cardLabel: "GIFT CARD", to: "To: Meera", from: "From: Aarav", code: "GIFT-4F9K-22XZ", validity: "Valid for 12 months", ctaText: "Book a table", ctaLink: "https://example.com/reserve" },
    render(c) {
      const a = color(c.accent, "#b45309");
      return H.shell(c, cell(`${head(c.headline, "#2b2118", 27)}${para(c.message, "#6b5d4d")}`, "22px 34px 6px")
        + cell(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${a};border-radius:18px"><tr><td style="padding:26px 26px 22px;text-align:left"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="font:700 12px Arial;letter-spacing:4px;color:rgba(255,255,255,.85)">${esc(c.cardLabel)}</td><td align="right" style="font-size:26px">🎁</td></tr></table><div style="font:800 54px/1.1 Georgia,serif;color:#ffffff;margin:16px 0 14px">${esc(c.amount)}</div><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="font:14px Arial;color:#ffffff">${esc(c.to)}<br>${esc(c.from)}</td><td align="right" style="font:700 13px 'Courier New',monospace;color:#ffffff;letter-spacing:2px">${esc(c.code)}</td></tr></table></td></tr></table><div style="margin-top:10px;font:12.5px Arial;color:#9a8a76">${esc(c.validity)}</div>${btn(c.ctaText, c.ctaLink, a)}`, "14px 34px 32px"), "ribbon");
    },
  });

  /* ── 19. GRAND OPENING ────────────────────────────────────── */
  LAYOUTS.banner = (a) => ({ page: "#fffbea", font: "Arial,Helvetica,sans-serif", card: `background:#ffffff;border:4px solid #111111;border-radius:0`, head: `<tr><td align="center" style="background:#111111;padding:6px;font-size:18px;letter-spacing:6px;color:${a}">★ ★ ★ ★ ★</td></tr><tr><td align="center" style="padding:20px 24px 0">@@HEAD@@</td></tr>`, headColor: "#111111", foot: { bg: "#111111", text: "#bbbbbb", strong: "#ffffff", link: a, align: "center" } });
  out.push({
    id: "grand-opening", name: "Grand Opening", category: "Announcement", icon: "🎊", description: "Announce a new restaurant or a new branch with the date, address and opening offers.",
    schema: [...commonFields, F.image("heroImage", "Banner image"), F.text("kicker", "Small heading"), F.text("headline", "Headline", { max: 40 }), F.text("date", "Opening date & time"), F.text("place", "Where"), F.area("message", "Message", { max: 400 }),
      F.list("offers", "Opening-week treats", [F.text("text", "Treat")], { max: 5, itemLabel: "text" }), F.text("ctaText", "Button text"), F.url("ctaLink", "Button link")],
    defaults: { ...commonDefaults, accent: "#f59e0b", subject: "We're open! Join us for our grand opening", preheader: "Free dessert for the first 100 guests.", heroImage: "", kicker: "Something new is cooking", headline: "NOW OPEN", date: "Saturday, 7 December · 12 noon", place: "24 Garden Road, Your City", message: "After months of planning, our doors are finally open. Come celebrate with us — meet the team, taste the menu and be part of our very first week.",
      offers: [{ text: "Free dessert for the first 100 guests" }, { text: "20% off the whole opening week" }, { text: "Live music on opening night" }], ctaText: "Reserve your table", ctaLink: "https://example.com/reserve" },
    render(c) {
      const a = color(c.accent, "#f59e0b"), o = (c.offers || []).filter((x) => x.text).map((x) => `<tr><td style="padding:8px 0;font-size:15px;color:#222;text-align:left">🎉&nbsp; ${esc(x.text)}</td></tr>`).join("");
      return H.shell(c, cell(`${lab(c.kicker, "#555", "letter-spacing:5px")}<div style="font:900 56px/1.05 Arial;color:#111;margin:8px 0">${esc(c.headline)}</div><div style="display:inline-block;background:${a};color:#111;font:800 15px Arial;padding:8px 18px">${esc(c.date)}</div><div style="font-size:14px;color:#555;margin-top:10px">📍 ${esc(c.place)}</div>`, "0 32px 18px") + img(c.heroImage, c.headline, 230)
        + cell(para(c.message, "#444"), "22px 36px 8px") + (o ? `<tr><td style="padding:6px 44px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${tint(a, 0.9)}"><tr><td style="padding:10px 20px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${o}</table></td></tr></table></td></tr>` : "") + cell(btn(c.ctaText, c.ctaLink, "#111111", "#ffffff", 0), "8px 32px 30px"), "banner");
    },
  });

  /* ── 20. HOLIDAY HOURS ────────────────────────────────────── */
  LAYOUTS.notice = (a) => ({ page: "#f8fafc", font: "Arial,Helvetica,sans-serif", card: `background:#ffffff;border-radius:8px;border:1px solid #e2e8f0;border-top:6px solid ${a}`, head: `<tr><td style="padding:22px 32px 0;text-align:left">@@HEAD@@</td></tr>`, headColor: "#0f172a", foot: { bg: "#ffffff", text: "#94a3b8", strong: "#475569", link: "#475569", align: "left", rule: true } });
  out.push({
    id: "holiday-hours", name: "Holiday Hours Notice", category: "Announcement", icon: "📢", description: "Let guests know about changed opening hours or a short closure.",
    schema: [...commonFields, F.text("badge", "Notice label"), F.text("headline", "Headline", { max: 80 }), F.area("message", "Message", { max: 500 }), F.list("hours", "Opening hours", [F.text("day", "Day / date"), F.text("time", "Hours")], { max: 8, itemLabel: "day" }), F.area("note", "Extra note", { max: 300 }), F.text("ctaText", "Button text"), F.url("ctaLink", "Button link")],
    defaults: { ...commonDefaults, accent: "#f59e0b", subject: "Our holiday opening hours", preheader: "Please note the changes below.", badge: "Important notice", headline: "Holiday opening hours", message: "We'll be celebrating with our families over the holidays. Please check the timings below before you plan your visit — and book early, as tables are limited.",
      hours: [{ day: "Wed, 24 Dec", time: "12 noon – 6 PM" }, { day: "Thu, 25 Dec", time: "Closed" }, { day: "Fri, 26 Dec", time: "5 PM – 11 PM" }, { day: "Sat, 27 Dec onwards", time: "Normal hours" }], note: "Online ordering stays open until 8 PM on Wednesday.", ctaText: "Book a table", ctaLink: "https://example.com/reserve" },
    render(c) {
      const a = color(c.accent, "#f59e0b"), h = (c.hours || []).map((x, i) => `<tr><td style="padding:12px 16px;border-top:${i ? "1px solid #e2e8f0" : "0"};font:700 14px Arial;color:#0f172a;text-align:left">${esc(x.day)}</td><td align="right" style="padding:12px 16px;border-top:${i ? "1px solid #e2e8f0" : "0"};font-size:14px;color:${/closed/i.test(String(x.time)) ? "#dc2626" : "#334155"};font-weight:${/closed/i.test(String(x.time)) ? 700 : 400}">${esc(x.time)}</td></tr>`).join("");
      return H.shell(c, cell(`<span style="display:inline-block;background:${tint(a, 0.8)};color:#7c4a03;font:800 11px Arial;letter-spacing:2px;text-transform:uppercase;padding:5px 12px;border-radius:999px">${esc(c.badge)}</span><div style="height:12px"></div>${head(c.headline, "#0f172a", 26, "Arial,sans-serif", 800)}${para(c.message, "#475569")}`, "14px 32px 8px", "left")
        + cell(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px">${h}</table>`, "10px 32px", "left")
        + cell(`<div style="font-size:13px;color:#64748b">${esc(c.note)}</div>${btn(c.ctaText, c.ctaLink, "#0f172a", "#ffffff", 6)}`, "4px 32px 30px", "left"), "notice");
    },
  });

  return out;
};
