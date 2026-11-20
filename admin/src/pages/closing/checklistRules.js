/**
 * checklistRules.js — which fields of the daily opening / closing forms are mandatory.
 * Everything is mandatory except the Notes box (and the "In use" / "Meter replaced" / tick-list toggles, which are
 * yes/no switches). `missingFields` returns the paths of the empty ones, e.g. "openedAt", "cyl.0.remainingKg",
 * "eb.1.serviceNo", "tally.upi", "cash.cashInHand" — the forms use them to outline the empty inputs in red.
 * The server enforces the same rules (modules/closing, modules/opening).
 */
const blank = (v) => v === "" || v == null || (typeof v === "string" && !v.trim());

export function missingFields(kind, f) {
  const miss = new Set();
  const need = (path, v) => { if (blank(v)) miss.add(path); };
  if (kind === "closing") need("closedAt", f.closedAt); else need("openedAt", f.openedAt);
  if (!(f.cylinders || []).length) miss.add("cyl");
  (f.cylinders || []).forEach((c, i) => { need(`cyl.${i}.label`, c.label); need(`cyl.${i}.type`, c.type); need(`cyl.${i}.remainingKg`, c.remainingKg); });
  if (!(f.electricity || []).length) miss.add("eb");
  (f.electricity || []).forEach((m, i) => { need(`eb.${i}.label`, m.label); need(`eb.${i}.serviceNo`, m.serviceNo); need(`eb.${i}.reading`, m.reading); });
  if (kind === "closing") {
    ["systemSales", "cash", "upi", "card", "other"].forEach((k) => need(`tally.${k}`, f.tally && f.tally[k]));
    ["openingFloat", "cashExpenses", "cashInHand"].forEach((k) => need(`cash.${k}`, f.cash && f.cash[k]));
  } else {
    need("cash.openingFloat", f.cash && f.cash.openingFloat);
  }
  return miss;
}

export const REQUIRED_MESSAGE = "Fill in every highlighted field — all fields are required except Notes.";
