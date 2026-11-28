/**
 * loginReminders.js — the reminder toasts an admin sees right after logging in.
 * buildLoginReminders(adminData) returns an ordered list of { type, message, route, duration }.
 * Nothing is returned for a topic with nothing to report, so a quiet day shows no toasts.
 *
 *   1. Today's bookings   reservations, pre-bookings, catering, celebrations, events — with the next one and its time
 *   2. Starting soon      anything today that starts within the next 2 hours
 *   3. Out of stock       ingredients with nothing left
 *   4. Low stock          ingredients below 30 % of their maximum
 *   5. Expiring soon      ingredients that expire within 15 days
 *   6. Waiting for you    bookings (next 7 days) still "pending" confirmation
 *   7. Open orders        orders that are not completed yet
 * (Compliance-document reminders are handled separately in App.js.)
 */
const iso = (d) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };
const dateOf = (r) => String(r.date || r.eventDate || "").slice(0, 10);
const minutesOf = (t) => { const m = /^(\d{1,2}):(\d{2})/.exec(String(t || "")); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
const fmtTime = (t) => { const m = minutesOf(t); if (m == null) return ""; const h = Math.floor(m / 60), mm = String(m % 60).padStart(2, "0"); return `${h % 12 || 12}:${mm} ${h < 12 ? "AM" : "PM"}`; };
const plural = (n, one, many) => `${n} ${n === 1 ? one : many || `${one}s`}`;
const names = (list, n = 3) => list.slice(0, n).join(", ") + (list.length > n ? ` +${list.length - n} more` : "");

const KINDS = [
  ["reservations", "reservation", "reservations", "/reservations"],
  ["preBookings", "pre-booking", "pre-bookings", "/prebookings"],
  ["cateringOrders", "catering order", "catering orders", "/catering"],
  ["celebrations", "celebration", "celebrations", "/celebrations"],
  ["events", "event", "events", "/events"],
];

export function buildLoginReminders(data = {}, now = new Date()) {
  const out = [], today = iso(now), nowMin = now.getHours() * 60 + now.getMinutes();
  const live = (r) => r.status !== "cancelled" && r.status !== "completed";

  // 1 + 2 — today's bookings and what starts soon
  const todays = [];
  KINDS.forEach(([key, one, many, route]) => (data[key] || []).filter((r) => dateOf(r) === today && live(r)).forEach((r) => todays.push({ one, many, route, r, min: minutesOf(r.time), who: r.name || r.customerName || r.title || "Guest" })));
  if (todays.length) {
    const parts = KINDS.map(([, one, many]) => [one, many, todays.filter((t) => t.one === one).length]).filter((x) => x[2]).map(([one, many, n]) => plural(n, one, many));
    const next = todays.filter((t) => t.min != null && t.min >= nowMin).sort((a, b) => a.min - b.min)[0];
    out.push({ type: "info", route: next ? next.route : todays[0].route, duration: "long",
      message: `Today you have ${parts.join(", ")}.${next ? ` Next: ${next.who} at ${fmtTime(next.r.time)}.` : ""}` });
    todays.filter((t) => t.min != null && t.min >= nowMin && t.min - nowMin <= 120).sort((a, b) => a.min - b.min).slice(0, 2).forEach((t) =>
      out.push({ type: "warning", route: t.route, duration: "long", message: `Starting in ${t.min - nowMin <= 1 ? "a minute" : `${t.min - nowMin} min`}: ${t.who} (${t.one}) at ${fmtTime(t.r.time)}.` }));
  }

  // 3 / 4 / 5 — stock
  const ings = data.ingredients || [];
  const out0 = ings.filter((i) => Number(i.stockMax || 0) > 0 && Number(i.stockRemaining || 0) <= 0);
  const low = ings.filter((i) => Number(i.stockMax || 0) > 0 && Number(i.stockRemaining || 0) > 0 && (Number(i.stockRemaining) / Number(i.stockMax)) * 100 < 30);
  if (out0.length) out.push({ type: "error", route: "/inventory/alerts", duration: "permanent", message: `Out of stock: ${names(out0.map((i) => i.name))}.` });
  if (low.length) out.push({ type: "warning", route: "/inventory/alerts", duration: "permanent", message: `Low stock: ${names(low.map((i) => i.name))} ${low.length === 1 ? "is" : "are"} below 30% — time to reorder.` });
  const exp = ings.map((i) => ({ i, d: i.expiryDate ? Math.ceil((new Date(`${String(i.expiryDate).slice(0, 10)}T00:00:00`) - new Date(`${today}T00:00:00`)) / 864e5) : null })).filter((x) => x.d != null && x.d >= 0 && x.d <= 15).sort((a, b) => a.d - b.d);
  if (exp.length) out.push({ type: "warning", route: "/inventory/alerts", duration: "long", message: `Expiring soon: ${names(exp.map((x) => `${x.i.name} (${x.d === 0 ? "today" : `${x.d}d`})`))}.` });

  // 6 — waiting for confirmation (next 7 days)
  const horizon = iso(new Date(now.getTime() + 7 * 864e5));
  let pending = 0, pendRoute = "/reservations";
  KINDS.forEach(([key, , , route]) => { const n = (data[key] || []).filter((r) => r.status === "pending" && dateOf(r) >= today && dateOf(r) <= horizon).length; if (n) { if (!pending) pendRoute = route; pending += n; } });
  if (pending) out.push({ type: "warning", route: pendRoute, duration: "long", message: `${plural(pending, "booking")} in the next 7 days ${pending === 1 ? "is" : "are"} still waiting for confirmation.` });

  // 7 — open orders
  const open = (data.orders || []).filter((o) => o.status && String(o.status).toLowerCase() !== "completed" && String(o.status).toLowerCase() !== "cancelled").length;
  if (open) out.push({ type: "info", route: "/orders", duration: "long", message: `${plural(open, "order")} ${open === 1 ? "is" : "are"} still open.` });
  return out;
}
