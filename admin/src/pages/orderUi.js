/**
 * orderUi.js — Dishky Admin Panel
 * Shared look of the Orders page and the Order Details page: one set of status names, icons, colours and the
 * badges built from them, so a status reads the same everywhere. Display only — the stored status values
 * ("placed", "preparing", "service pickup", "completed", "cancelled") are unchanged.
 */
import React from "react";
import "./orderUi.css";

export const normStatus = (s = "") => String(s || "").toLowerCase().trim();
export const statusSlug = (s) => normStatus(s).replace(/\s+/g, "-");

/** Colour is never the only signal: every status has an icon and a word as well. */
export const STATUS_META = {
  placed: { label: "Placed", icon: "●", hint: "Order received, not started yet" },
  preparing: { label: "Preparing", icon: "◔", hint: "Being prepared in the kitchen" },
  "service pickup": { label: "Ready for pickup", icon: "✔", hint: "Ready — waiting to be served or collected" },
  completed: { label: "Completed", icon: "✔✔", hint: "Served / collected" },
  cancelled: { label: "Cancelled", icon: "✕", hint: "Cancelled" },
};

export const statusLabel = (s) => STATUS_META[normStatus(s)]?.label || String(s || "—");

export const StatusBadge = ({ status, className = "" }) => {
  const meta = STATUS_META[normStatus(status)];
  return (
    <span className={`ord-pill ord-pill--${statusSlug(status) || "unknown"} ${className}`.trim()} title={meta?.hint}>
      <i aria-hidden="true">{meta?.icon || "•"}</i>
      {meta?.label || String(status || "—")}
    </span>
  );
};

export const isPaid = (order) => String(order?.paymentStatus || "pending").toLowerCase().trim() === "completed";

export const PaymentBadge = ({ order, className = "" }) => {
  if (normStatus(order?.status) === "cancelled") return <span className="ord-muted" aria-label="No payment — order cancelled">—</span>;
  return isPaid(order)
    ? <span className={`ord-pill ord-pill--paid ${className}`.trim()}><i aria-hidden="true">✔</i>Paid</span>
    : <span className={`ord-pill ord-pill--unpaid ${className}`.trim()}><i aria-hidden="true">◔</i>Payment pending</span>;
};

/** Indian-style grouping for rupee amounts: 12,345 */
export const rupees = (n) => `₹${Math.round(Number(n) || 0).toLocaleString("en-IN")}`;

/** "order_123" → "123": the number people actually say out loud. */
export const shortOrderId = (id) => String(id ?? "").replace(/^order_/i, "");

export const isDineInOrder = (o) => String(o?.mode || "take away").toLowerCase().includes("dine");
export const modeLabel = (o) => (isDineInOrder(o) ? "Dine in" : "Take away");

/** Dish progress of an order: cancelled dishes don't count; a dish is "done" once it is ready or served. */
export function dishProgress(items = []) {
  const live = items.filter((i) => normStatus(i.status) !== "cancelled");
  const count = (s) => live.filter((i) => normStatus(i.status) === s).length;
  const placed = count("placed"), preparing = count("preparing"), ready = count("service pickup"), completed = count("completed");
  return { total: live.length, placed, preparing, ready, completed, done: ready + completed, cancelled: items.length - live.length };
}
