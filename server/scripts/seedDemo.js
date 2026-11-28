#!/usr/bin/env node
/**
 * seedDemo.js — Dishky server, demo data for showing the admin panel to a manager
 * ----------------------------------------------------------------
 * Makes the admin panel look alive. Everything is dated RELATIVE TO NOW, so run it just before the demo:
 *
 *   TODAY (the topbar phone icon shows these with live countdowns)
 *     reservations at +12, +40 and +95 minutes and one later tonight, pre-bookings, a catering order, a
 *     celebration (birthday) and a public event — so the badge, the "Today's Reminders" list and the
 *     "Starting in N min" login toast all have something to say
 *   UPCOMING  the next 7 days of reservations, pre-bookings, catering, celebrations and events,
 *             several still "pending" (→ "waiting for confirmation" login toast)
 *   STOCK     ~12 ingredients: some out of stock, several below 30 % (→ low-stock toasts) and a few expiring soon
 *
 * Every row carries  isDemo: true  so  --reset  removes exactly what this script added and nothing else.
 *
 * USAGE
 *   cd server
 *   node scripts/seedDemo.js --restaurant <slug>                # add the demo data
 *   node scripts/seedDemo.js --restaurant <slug> --venue <id>   # a specific venue (default: main branch)
 *   node scripts/seedDemo.js --restaurant <slug> --reset        # delete the demo rows first, then add fresh ones
 *   node scripts/seedDemo.js --restaurant <slug> --clean        # only delete the demo rows
 *   node scripts/seedDemo.js --restaurant <slug> --utc-offset 330   # minutes ahead of UTC for "today" (default 330 = India)
 *   node scripts/seedDemo.js --restaurant <slug> --dry-run
 *
 * Tip: log out and back in after seeding — the reminder toasts appear a few seconds after login.
 * Requires the same .env (MONGO_URI) the main server uses.
 */
require("dotenv").config();
require("../src/core/tenancy");
const mongoose = require("mongoose");
const crypto = require("crypto");
const { runInTenant, runAsPlatform } = require("../src/core/tenancy");
const { getModel } = require("../src/core/genericModel");
const { Restaurant } = require("../src/modules/platform/models");
const { Venue } = require("../src/modules/venues/venues");

const args = process.argv.slice(2);
const opt = (n) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined; };
const flag = (n) => args.includes(`--${n}`);
const DRY = flag("dry-run");
const OFFSET = Number(opt("utc-offset") || 330);
const id = (p) => `${p}_${crypto.randomBytes(5).toString("hex")}`;

/** the restaurant's wall clock, whatever timezone this server runs in */
const nowLocal = () => new Date(Date.now() + OFFSET * 60000);
const dateStr = (dayOffset = 0) => new Date(nowLocal().getTime() + dayOffset * 864e5).toISOString().slice(0, 10);
const timeIn = (minutes) => { const d = new Date(nowLocal().getTime() + minutes * 60000); return `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`; };
const fixed = (h, m = 0) => `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;

const NAMES = ["Aarav Mehta", "Diya Nair", "Rohan Iyer", "Meera Kapoor", "Kabir Singh", "Ananya Rao", "Vikram Shah", "Isha Verma", "Arjun Pillai", "Sneha Reddy", "Farhan Qureshi", "Priya Menon"];
const phone = (i) => `+91 98${String(40000000 + i * 137919).slice(0, 8)}`;
const person = (i) => ({ name: NAMES[i % NAMES.length], mobile: phone(i), email: `${NAMES[i % NAMES.length].split(" ")[0].toLowerCase()}@example.com` });
const DISHES = [["Paneer Tikka", 289], ["Butter Chicken", 349], ["Veg Biryani", 249], ["Garlic Naan", 59], ["Gulab Jamun", 99], ["Masala Dosa", 149], ["Mango Lassi", 89]];
const items = (n, base = 0) => Array.from({ length: n }, (_, k) => { const [name, price] = DISHES[(base + k) % DISHES.length]; const qty = 1 + ((base + k) % 4); return { id: `dish_${(base + k) % DISHES.length}`, name, price, qty, total: price * qty }; });
const sum = (l) => l.reduce((s, x) => s + x.total, 0);

function build(venue) {
  const v = { venueId: venue.id, isDemo: true };
  const created = () => new Date().toISOString();
  const reservations = [
    // today — the topbar countdowns
    [12, "confirmed", 2, "Window"], [40, "confirmed", 4, "Garden"], [95, "pending", 6, "Private"], ["20:30", "confirmed", 3, "Any"], ["21:15", "pending", 2, "Any"],
    // coming days
    [{ d: 1, t: "13:00" }, "pending", 4], [{ d: 1, t: "19:30" }, "confirmed", 5], [{ d: 2, t: "20:00" }, "pending", 8], [{ d: 3, t: "12:45" }, "confirmed", 2], [{ d: 5, t: "19:00" }, "pending", 6],
  ].map(([when, status, guests, pref], i) => {
    const t = typeof when === "number" ? { d: 0, t: timeIn(when) } : typeof when === "string" ? { d: 0, t: when } : when;
    return { id: id("res"), ...person(i), guests, date: dateStr(t.d), time: t.t, slotGroup: Number(t.t.slice(0, 2)) < 16 ? "Lunch" : "Dinner", tableNo: String(1 + i), tablePref: pref || "Any", source: i % 2 ? "Phone" : "Website", inchargePerson: "Manager", notes: i === 2 ? "Anniversary — please keep a quiet table." : "", status, bookedDate: dateStr(-1), reservedDate: dateStr(t.d), createdAt: created(), ...v };
  });
  const preBookings = [[25, "confirmed", 2], [{ d: 0, t: "19:45" }, "pending", 3], [{ d: 1, t: "13:30" }, "pending", 4], [{ d: 2, t: "20:15" }, "confirmed", 5], [{ d: 4, t: "12:30" }, "pending", 3]].map(([when, status, n], i) => {
    const t = typeof when === "number" ? { d: 0, t: timeIn(when) } : when; const list = items(n, i), sub = sum(list), disc = i % 2 ? 0 : Math.round(sub * 0.05);
    return { id: id("pre"), ...person(i + 3), guests: 2 + i, date: dateStr(t.d), time: t.t, slotGroup: Number(t.t.slice(0, 2)) < 16 ? "Lunch" : "Dinner", notes: "Pre-ordered so the food is ready on arrival.", source: "Website", items: list, subtotal: sub, discount: disc, totalAmount: sub - disc, status, createdAt: created(), ...v };
  });
  const catering = [[{ d: 0, t: "18:00" }, "confirmed", 60, "Corporate dinner"], [{ d: 2, t: "12:00" }, "pending", 120, "Housewarming"], [{ d: 6, t: "19:30" }, "pending", 200, "Wedding reception"]].map(([when, status, guests, label], i) => {
    const list = items(4 + i, i + 1), dishTotal = sum(list) * Math.ceil(guests / 20), extras = 2500 * (i + 1), decor = i ? 6000 : 0;
    return { id: id("cat"), ...person(i + 6), guests, eventDate: dateStr(when.d), date: dateStr(when.d), time: when.t, slotGroup: "Dinner", addrDoorNo: `${12 + i}`, addrStreet: "Lake View Road", addrArea: "Adyar", addrCity: "Chennai", addrState: "Tamil Nadu", addrPincode: "600020", location: `${label} · Adyar, Chennai`, notes: label, cake: i === 1, decoration: i ? "Floral" : null, mic: i === 2, projector: i === 0, music: i === 2, specialNote: label, source: "Phone", items: list, dishTotal, extrasTotal: extras, decorTotal: decor, totalAmount: dishTotal + extras + decor, status, createdAt: created(), ...v };
  });
  const celebrations = [[{ d: 0, t: "19:00" }, "confirmed", "birthday", "Riya", 8], [{ d: 3, t: "20:00" }, "pending", "anniversary", "", 2], [{ d: 5, t: "18:30" }, "pending", "birthday", "Kabir", 25]].map(([when, status, type, who, age], i) => ({
    id: id("cel"), type, ...person(i + 9), date: dateStr(when.d), time: when.t, slotGroup: "Dinner", guests: type === "birthday" ? 12 + i * 6 : 2, birthdayPersonName: who, birthdayPersonAge: type === "birthday" ? String(age) : "", cake: true, specialMention: true, specialMentionText: who ? `Happy birthday ${who}!` : "Happy anniversary!", candleLight: type !== "birthday", liveMusic: i === 2, surpriseGift: i === 0, decoration: "Balloons", specialNote: "Please dim the lights for the cake.", source: "Phone", totalAmount: 4500 + i * 3500, status, createdAt: created(), ...v }));
  const events = [
    { title: "Live Acoustic Night (Demo)", eventType: "concert", day: 0, time: "20:00", price: 299, maxCapacity: 80, description: "Tonight: an unplugged evening with a local duo. Limited seating." },
    { title: "Sunday Brunch & Jazz (Demo)", eventType: "cultural", day: 3, time: "11:30", price: 449, maxCapacity: 60, description: "A relaxed brunch buffet with live jazz." },
    { title: "Kids Pizza Workshop (Demo)", eventType: "workshop", day: 6, time: "16:00", price: 199, maxCapacity: 30, description: "Little chefs roll, top and bake their own pizza." },
  ].map((e) => ({ id: id("evt"), ...e, date: dateStr(e.day), bookingCloseDate: dateStr(Math.max(0, e.day - 1)), venueMode: "restaurant", venue: venue.name, images: [], image: "", dishes: [], dishQty: {}, highlights: ["Limited seats", "Family friendly"], tags: ["demo"], status: "upcoming", isPublished: true, ...v }));
  // [name, unit, max, remaining, expiry in days or null]
  const stock = [["Tomatoes", "kg", 40, 0, 4], ["Paneer", "kg", 25, 3, 6], ["Basmati Rice", "kg", 100, 18, null], ["Cooking Oil", "L", 60, 11, null], ["Chicken", "kg", 50, 9, 3], ["Butter", "kg", 20, 4, 12], ["Onions", "kg", 80, 55, null], ["Cream", "L", 15, 12, 5], ["Garam Masala", "kg", 6, 4.5, null], ["Mint Leaves", "kg", 3, 0.6, 2], ["Wheat Flour", "kg", 120, 90, null], ["Mango Pulp", "L", 20, 14, 30]]
    .map(([name, unit, max, left, exp]) => ({ id: id("ing"), name, unit, stockMax: max, stockRemaining: left, expiryDate: exp == null ? "" : dateStr(exp), category: "Demo", ...v }));
  return { reservations, preBookings, cateringOrders: catering, celebrations, events, ingredients: stock };
}

async function main() {
  const slug = String(opt("restaurant") || "").trim().toLowerCase();
  if (!slug) throw new Error("Pass --restaurant <slug>");
  if (!process.env.MONGO_URI) throw new Error("MONGO_URI is not set");
  await mongoose.connect(process.env.MONGO_URI);
  const restaurant = await runAsPlatform(() => Restaurant.findOne({ slug }).lean());
  if (!restaurant) throw new Error(`No restaurant with slug "${slug}"`);
  await runInTenant(restaurant.id, async () => {
    const venue = opt("venue") ? await Venue.findOne({ id: opt("venue") }).lean() : (await Venue.findOne({ isMainBranch: true }).lean()) || (await Venue.findOne({}).lean());
    if (!venue) throw new Error("No venue found for this restaurant (pass --venue <id>)");
    const data = build(venue);
    if (flag("reset") || flag("clean")) for (const k of Object.keys(data)) { if (DRY) console.log(`[dry-run] would delete demo ${k}`); else { const r = await getModel(k).deleteMany({ venueId: venue.id, isDemo: true }); console.log(`removed ${r.deletedCount} demo ${k}`); } }
    if (flag("clean")) return;
    for (const [k, rows] of Object.entries(data)) {
      if (DRY) { console.log(`[dry-run] ${k}: ${rows.length} rows`); continue; }
      await getModel(k).insertMany(rows); console.log(`added ${rows.length} ${k}`);
    }
    console.log(DRY ? "Dry run complete." : `Done — demo data added to ${venue.name}. Log out and back in to see the reminder toasts.`);
  });
}
main().catch((e) => { console.error(e.message); process.exitCode = 1; }).finally(() => mongoose.disconnect());
