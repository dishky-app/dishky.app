/**
 * KdsSettings.js — Dishky Admin Panel · KDS settings dialog.
 * Venue-wide (saved on the server, shared by every kitchen screen): how dishes map to stations / courses / prep
 * times, how the flow behaves, and whether takeaway is handed over only when complete.
 */
import React, { useMemo, useState } from "react";
import { COURSES, COURSE_LABEL, catalogCategories, mergeSettings, resolveMeta } from "./kdsModel";

export default function KdsSettings({ settings, catalog, canEdit, onSave, onClose }) {
  const [draft, setDraft] = useState(() => mergeSettings(settings));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const cats = useMemo(() => catalogCategories(catalog), [catalog]);
  const set = (patch) => setDraft((d) => ({ ...d, ...patch }));

  const setMap = (field, id, value) => setDraft((d) => {
    const next = { ...d[field] };
    if (value === "" || value == null) delete next[id]; else next[id] = value;
    return { ...d, [field]: next };
  });
  const moveStation = (i, dir) => setDraft((d) => {
    const arr = [...d.stations]; const j = i + dir;
    if (j < 0 || j >= arr.length) return d;
    [arr[i], arr[j]] = [arr[j], arr[i]];
    return { ...d, stations: arr };
  });

  const save = async () => {
    setSaving(true); setError("");
    const stations = [...new Set(draft.stations.map((s) => String(s).trim()).filter(Boolean))];
    const clean = (map) => Object.fromEntries(Object.entries(map).filter(([, v]) => v !== "" && v != null));
    try {
      await onSave({
        manualFlow: !!draft.manualFlow,
        defaultTargetMin: Math.min(120, Math.max(1, Number(draft.defaultTargetMin) || 7)),
        stations: stations.length ? stations : ["General"],
        categoryStation: clean(draft.categoryStation),
        categoryCourse: clean(draft.categoryCourse),
        categoryPrep: clean(draft.categoryPrep),
        servePolicy: draft.servePolicy,
      });
      onClose();
    } catch { setError("Couldn't save the settings. Check your access and connection, then try again."); }
    finally { setSaving(false); }
  };

  const autoFor = (id) => resolveMeta({ categoryId: id, dishName: "" }, catalog, mergeSettings({ ...draft, categoryStation: {}, categoryCourse: {}, categoryPrep: {} }));

  return (
    <div className="kds-modal-overlay" role="dialog" aria-modal="true" aria-labelledby="kds-set-title" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="kds-modal">
        <header><h2 id="kds-set-title">Kitchen display settings</h2><button type="button" className="kds-icon-btn" onClick={onClose} aria-label="Close">✕</button></header>
        <div className="kds-modal-body">
          {!canEdit && <p className="kds-hint">You can view these settings but not change them.</p>}

          <fieldset disabled={!canEdit}>
            <legend>Flow</legend>
            <label className="kds-check">
              <input type="checkbox" checked={!!draft.manualFlow} onChange={(e) => set({ manualFlow: e.target.checked })} />
              <span><b>Chefs control the status</b><br /><small>A dish becomes Cooking when a chef starts it, and stays Ready until it is served. Turns off the Orders page's automatic "start after 1 minute" and "complete after 1 minute".</small></span>
            </label>
            <label className="kds-field">Default target time per dish (minutes)
              <input type="number" min="1" max="120" value={draft.defaultTargetMin} onChange={(e) => set({ defaultTargetMin: e.target.value })} />
            </label>
            <div className="kds-field-row">
              <label className="kds-field">Dine in — hand over
                <select value={draft.servePolicy.dineIn} onChange={(e) => set({ servePolicy: { ...draft.servePolicy, dineIn: e.target.value } })}>
                  <option value="as-ready">As each dish is ready</option><option value="hold">Only when the whole order is ready</option>
                </select>
              </label>
              <label className="kds-field">Take away — hand over
                <select value={draft.servePolicy.takeaway} onChange={(e) => set({ servePolicy: { ...draft.servePolicy, takeaway: e.target.value } })}>
                  <option value="hold">Only when the whole order is ready</option><option value="as-ready">As each dish is ready</option>
                </select>
              </label>
            </div>
          </fieldset>

          <fieldset disabled={!canEdit}>
            <legend>Stations (screen order)</legend>
            {draft.stations.map((s, i) => (
              <div className="kds-station-edit" key={i}>
                <input value={s} aria-label={`Station ${i + 1}`} maxLength={30} onChange={(e) => { const arr = [...draft.stations]; arr[i] = e.target.value; set({ stations: arr }); }} />
                <button type="button" className="kds-icon-btn" onClick={() => moveStation(i, -1)} aria-label="Move up">↑</button>
                <button type="button" className="kds-icon-btn" onClick={() => moveStation(i, 1)} aria-label="Move down">↓</button>
                <button type="button" className="kds-icon-btn" onClick={() => set({ stations: draft.stations.filter((_, k) => k !== i) })} aria-label="Remove station">✕</button>
              </div>
            ))}
            <button type="button" className="kds-btn kds-btn-sm" onClick={() => set({ stations: [...draft.stations, ""] })}>+ Add station</button>
          </fieldset>

          <fieldset disabled={!canEdit}>
            <legend>Categories → station, course and prep time</legend>
            <p className="kds-hint">"Auto" is a guess from the category name. A dish can also carry its own <code>station</code>, <code>course</code> or <code>prepMinutes</code>, which wins over this table.</p>
            <div className="kds-cat-table" role="table">
              <div className="kds-cat-row kds-cat-head" role="row"><span>Category</span><span>Station</span><span>Course</span><span>Prep (min)</span></div>
              {cats.map((c) => {
                const auto = autoFor(c.id);
                return (
                  <div className="kds-cat-row" role="row" key={c.id}>
                    <span>{c.parent ? `${c.parent} › ` : ""}{c.name}</span>
                    <select aria-label={`Station for ${c.name}`} value={draft.categoryStation[c.id] || ""} onChange={(e) => setMap("categoryStation", c.id, e.target.value)}>
                      <option value="">Auto: {auto.station}</option>
                      {draft.stations.filter(Boolean).map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                    <select aria-label={`Course for ${c.name}`} value={draft.categoryCourse[c.id] || ""} onChange={(e) => setMap("categoryCourse", c.id, e.target.value)}>
                      <option value="">Auto: {COURSE_LABEL[auto.course]}</option>
                      {COURSES.map((k) => <option key={k} value={k}>{COURSE_LABEL[k]}</option>)}
                    </select>
                    <input type="number" min="1" max="120" aria-label={`Prep minutes for ${c.name}`} placeholder={String(draft.defaultTargetMin)}
                      value={draft.categoryPrep[c.id] ?? ""} onChange={(e) => setMap("categoryPrep", c.id, e.target.value === "" ? "" : Math.min(120, Math.max(1, Number(e.target.value))))} />
                  </div>
                );
              })}
            </div>
          </fieldset>
          {error && <p className="kds-error" role="alert">{error}</p>}
        </div>
        <footer>
          <button type="button" className="kds-btn" onClick={onClose}>{canEdit ? "Cancel" : "Close"}</button>
          {canEdit && <button type="button" className="kds-btn kds-btn-start" disabled={saving} onClick={save}>{saving ? "Saving…" : "Save settings"}</button>}
        </footer>
      </div>
    </div>
  );
}
