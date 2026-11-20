/**
 * wasteShared.js — helpers shared by the Waste list page and the Waste details page.
 */
import React, { useEffect, useMemo, useRef, useState } from "react";
import api from "../../api";
import socket from "../../socket";
import { useVenue } from "../../context/VenueContext";
import CustomDropdown from "../../components/CustomDropdown";
import { allowTextInput } from "../../App";

export const r2 = (v) => Math.round((Number(v) + Number.EPSILON) * 100) / 100;
export const money = (v) => `₹${Number(v || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const qty = (v) => String(Number(Number(v || 0).toFixed(3)));
export const dateDMY = (d) => (d && /^\d{4}-\d{2}-\d{2}/.test(d) ? `${d.slice(8, 10)}-${d.slice(5, 7)}-${d.slice(0, 4)}` : d || "—");
export const pad = (n) => String(n).padStart(2, "0");
export const localToday = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
export const nowTime = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
export const addDays = (d, n) => { const x = new Date(`${d}T00:00:00`); x.setDate(x.getDate() + n); return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`; };
export const errText = (e, fallback = "Something went wrong") => (e && e.response && e.response.data && e.response.data.error) || (e && e.message) || fallback;

/** cost per unit for an ingredient priced "per 100 g" */
export const costPerUnit = (pricePer100g, unit) => {
  const p = Number(pricePer100g);
  if (!Number.isFinite(p) || p <= 0) return "";
  if (unit === "kg" || unit === "l") return String(r2(p * 10));
  if (unit === "g" || unit === "ml") return String(r2(p / 100));
  return "";
};

export function useWasteMeta() {
  const [meta, setMeta] = useState({ reasons: [], stages: [], types: [], units: ["kg", "g", "l", "ml", "pcs", "portion"] });
  useEffect(() => { api.get("/waste/meta").then((r) => setMeta(r.data)).catch(() => {}); }, []);
  const label = (list) => Object.fromEntries((list || []).map((x) => [x.key, x.label]));
  return { meta, reasonLabel: label(meta.reasons), stageLabel: label(meta.stages), typeLabel: label(meta.types) };
}

/** Real time: calls onChange(event) (debounced) for every waste change pushed by the server for this branch. */
export function useWasteLive(onChange) {
  const { venueId } = useVenue();
  const ref = useRef(onChange);
  const [live, setLive] = useState(socket.connected);
  const [pulse, setPulse] = useState(0);
  useEffect(() => { ref.current = onChange; }, [onChange]);
  useEffect(() => {
    let t = null;
    const onData = (e) => {
      if (!e || e.resource !== "waste") return;
      if (venueId && e.payload && e.payload.venueId && e.payload.venueId !== venueId) return;
      setPulse((p) => p + 1);
      clearTimeout(t);
      t = setTimeout(() => ref.current && ref.current(e), 350);
    };
    const up = () => setLive(true), down = () => setLive(false);
    socket.on("data-change", onData); socket.on("connect", up); socket.on("disconnect", down);
    return () => { clearTimeout(t); socket.off("data-change", onData); socket.off("connect", up); socket.off("disconnect", down); };
  }, [venueId]);
  return { live, pulse };
}

export const LiveDot = ({ live, pulse }) => (
  <span className={`waste-live${live ? " on" : ""}`} title={live ? "Updates appear here as they happen" : "Reconnecting…"}><i key={pulse} />{live ? "Live" : "Offline"}</span>
);

/** "Other – <what the person typed>" when the key is "other", else the plain label. */
export const withOther = (label, other) => (other ? `${label} – ${other}` : label);

/** The ingredients and dishes of this branch, as dropdown options (dishes sit on categories and sub-categories). */
export function useItemOptions() {
  const { venueId, venueParam } = useVenue();
  const [ingredients, setIngredients] = useState([]);
  const [dishes, setDishes] = useState([]);
  useEffect(() => {
    let live = true;
    api.get("/ingredients", { params: venueParam() }).then((r) => live && setIngredients((Array.isArray(r.data) ? r.data : []).filter((i) => i && i.name).map((i) => ({ value: i.id, label: i.name, pricePer100g: i.pricePer100g })))).catch(() => {});
    api.get("/categories", { params: venueParam() }).then((r) => {
      if (!live) return;
      const out = [];
      (Array.isArray(r.data) ? r.data : []).forEach((c) => {
        [...(c.dishes || []), ...(c.subCategories || []).flatMap((s) => s.dishes || [])].forEach((d) => { if (d && d.name) out.push({ value: d.id, label: d.name, basePrice: d.basePrice }); });
      });
      setDishes(out.sort((a, b) => a.label.localeCompare(b.label)));
    }).catch(() => {});
    return () => { live = false; };
  }, [venueId]); // eslint-disable-line react-hooks/exhaustive-deps
  return { ingredients, dishes };
}

/**
 * What was wasted: a dropdown of our own ingredients / dishes when the type is Ingredient / Prepared dish,
 * a free text box for packaging and other. onPick(patch) gets { itemName, itemId, unit?, unitCost? }.
 */
export function ItemPicker({ type, itemName, itemId, unit, items, error, onPick }) {
  const list = type === "ingredient" ? items.ingredients : type === "dish" ? items.dishes : null;
  const opts = useMemo(() => (list || []).map((o) => ({ value: o.value, label: o.label })), [list]);
  // a saved entry may name something that is no longer in the list: keep it selectable
  const withCurrent = useMemo(() => (list && itemName && !opts.some((o) => o.value === itemId) ? [{ value: itemId || `__${itemName}`, label: itemName }, ...opts] : opts), [list, opts, itemName, itemId]);
  if (list) {
    return (
      <CustomDropdown
        label={type === "ingredient" ? "Ingredient" : "Dish"} required hasError={!!error}
        value={itemId || (itemName ? `__${itemName}` : "")} options={withCurrent}
        placeholder={type === "ingredient" ? "Select ingredient" : "Select dish"}
        onChange={(v) => {
          const o = list.find((x) => x.value === v);
          if (!o) { onPick({ itemName: "", itemId: "" }); return; }
          if (type === "ingredient") onPick({ itemName: o.label, itemId: o.value, ...(costPerUnit(o.pricePer100g, unit) ? { unitCost: costPerUnit(o.pricePer100g, unit) } : {}) });
          else onPick({ itemName: o.label, itemId: o.value, unit: "portion", ...(Number(o.basePrice) > 0 ? { unitCost: String(o.basePrice) } : {}) });
        }}
      />
    );
  }
  return (
    <div className="mat">
      <input className={`mat-input${error ? " mat-error" : ""}`} placeholder=" " value={itemName} onChange={(e) => onPick({ itemName: allowTextInput(itemName, e.target.value, 120, 1), itemId: "" })} />
      <label className={`mat-label${error ? " mat-label-error" : ""}`}>What was wasted<span className="rf-req">*</span></label>
      <span className={`mat-bar${error ? " mat-bar-error" : ""}`} />
    </div>
  );
}

/** The extra text box shown under a dropdown whose value is "other". */
export const OtherInput = ({ label, value, error, onChange }) => (
  <div className="mat">
    <input className={`mat-input${error ? " mat-error" : ""}`} placeholder=" " maxLength={80} value={value || ""} onChange={(e) => onChange(allowTextInput(value || "", e.target.value, 80, 1))} />
    <label className={`mat-label${error ? " mat-label-error" : ""}`}>{label}<span className="rf-req">*</span></label>
    <span className={`mat-bar${error ? " mat-bar-error" : ""}`} />
  </div>
);
