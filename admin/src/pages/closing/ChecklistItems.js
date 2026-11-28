/**
 * ChecklistItems.js — shared pieces for the opening / closing tick lists.
 *   <ChecksList/>       the tick list of a checklist: every item with its priority; an unticked item asks for the reason
 *   <ChecklistManager/> add / edit / delete the items (and set each item's priority) — Super Admin / Manager
 *   unfinished(checks)  the items that are not ticked
 *   needsReason(checks) the unticked items that have no reason yet (a checklist cannot be submitted while any exist)
 */
import React, { useCallback, useEffect, useState } from "react";
import api from "../../api";
import { useVenue } from "../../context/VenueContext";
import { useToast } from "../../useToast";
import { Btn, Modal, Select, errText } from "../pi-shared/InvUi";

export const PRIORITIES = [["high", "High"], ["medium", "Medium"], ["low", "Low"]];
export const unfinished = (checks) => (checks || []).filter((c) => !c.done);
export const needsReason = (checks) => unfinished(checks).filter((c) => !(c.reason && String(c.reason).trim()));
export const REASON_MESSAGE = "Enter the reason for every unchecked item.";

export const PriorityBadge = ({ priority }) => <span className={`chk-pri chk-pri-${priority || "medium"}`}>{priority || "medium"}</span>;

/** Ticked first-class list. `onChange(index, patch)`; `locked` = read-only; `showErr` outlines the missing reasons. */
export function ChecksList({ checks, locked, showErr, onChange }) {
  const rows = checks || [];
  const done = rows.filter((c) => c.done).length;
  if (!rows.length) return <div className="dc-empty">No checklist items yet.{!locked ? " Use “Manage checklist” to add some." : ""}</div>;
  return (
    <div className="chk-list">
      <div className="chk-progress"><b>{done}</b> of {rows.length} done{done < rows.length ? <span> · {rows.length - done} not done — give the reason below</span> : <span> · all done</span>}</div>
      {rows.map((x, i) => {
        const bad = showErr && !x.done && !(x.reason && x.reason.trim());
        return (
          <div key={x.itemId || i} className={`chk-item${x.done ? " is-done" : " is-open"}`}>
            <div className="chk-item-main">
              <button type="button" disabled={locked} className={`chk-tick${x.done ? " on" : ""}`} aria-pressed={!!x.done} aria-label={`${x.done ? "Untick" : "Tick"} ${x.label}`} onClick={() => onChange(i, { done: !x.done })}>{x.done ? "✓" : ""}</button>
              <span className="chk-label">{x.label}</span>
              <PriorityBadge priority={x.priority} />
            </div>
            {!x.done && (
              <div className="chk-reason">
                <input className={`inv-input${bad ? " dc-invalid" : ""}`} disabled={locked} maxLength={300} placeholder="Why was this not done? (required)" value={x.reason || ""} onChange={(e) => onChange(i, { reason: e.target.value })} />
                {bad && <small className="chk-reason-err">Reason required</small>}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** Add / edit / delete the checklist items of one kind. `onChanged()` lets the page reload its template. */
export function ChecklistManager({ kind, onClose, onChanged }) {
  const { venueParam, venueId } = useVenue();
  const { toast } = useToast();
  const [items, setItems] = useState(null);
  const [draft, setDraft] = useState({ label: "", priority: "medium" });
  const [edit, setEdit] = useState(null); // { id, label, priority }
  const [busy, setBusy] = useState(false);
  const word = kind === "closing" ? "closing" : "opening";

  const load = useCallback(async () => {
    try { setItems((await api.get("/checklist-items", { params: { ...venueParam(), kind } })).data.items); }
    catch (e) { setItems([]); toast.error(errText(e, "Could not load the checklist items")); }
  }, [kind, venueParam, toast]);
  useEffect(() => { load(); }, [load, venueId]);

  const run = async (fn, msg) => {
    setBusy(true);
    try { await fn(); toast.success(msg); await load(); onChanged && onChanged(); return true; }
    catch (e) { toast.error(errText(e)); return false; }
    finally { setBusy(false); }
  };
  const add = async (ev) => {
    ev.preventDefault();
    if (!draft.label.trim()) { toast.warning("Type the checklist item first"); return; }
    const ok = await run(() => api.post("/checklist-items", { kind, label: draft.label, priority: draft.priority }, { params: venueParam() }), "Checklist item added");
    if (ok) setDraft({ label: "", priority: draft.priority });
  };
  const saveEdit = async () => {
    if (!edit.label.trim()) { toast.warning("The checklist item cannot be empty"); return; }
    const ok = await run(() => api.put(`/checklist-items/${edit.id}`, { label: edit.label, priority: edit.priority }, { params: venueParam() }), "Checklist item updated");
    if (ok) setEdit(null);
  };
  const remove = (it) => run(() => api.delete(`/checklist-items/${it.id}`, { params: venueParam() }), "Checklist item deleted");

  return (
    <Modal title={`Manage ${word} checklist`} onClose={onClose} footer={<Btn type="button" kind="primary" onClick={onClose}>Done</Btn>}>
      <p className="dc-sec-hint">Changes apply to new {word} checklists. Checklists already filled in keep their original items.</p>
      <form className="chk-add" onSubmit={add}>
        <input className="inv-input" maxLength={120} placeholder={`New ${word} check, e.g. “Walk-in freezer door closed”`} value={draft.label} onChange={(e) => setDraft({ ...draft, label: e.target.value })} />
        <Select aria-label="Priority" value={draft.priority} onChange={(e) => setDraft({ ...draft, priority: e.target.value })}>{PRIORITIES.map(([k, l]) => <option key={k} value={k}>{l} priority</option>)}</Select>
        <Btn type="submit" kind="primary" disabled={busy}>+ Add</Btn>
      </form>
      {items === null ? <div className="inv-muted">Loading…</div> : !items.length ? <div className="dc-empty">No items yet — add the first one above.</div> : (
        <div className="chk-manage">
          {items.map((it) => (edit && edit.id === it.id ? (
            <div key={it.id} className="chk-manage-row editing">
              <input className="inv-input" maxLength={120} autoFocus value={edit.label} onChange={(e) => setEdit({ ...edit, label: e.target.value })} />
              <Select aria-label="Priority" value={edit.priority} onChange={(e) => setEdit({ ...edit, priority: e.target.value })}>{PRIORITIES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select>
              <Btn type="button" kind="primary" sm disabled={busy} onClick={saveEdit}>Save</Btn>
              <Btn type="button" kind="plain" sm onClick={() => setEdit(null)}>Cancel</Btn>
            </div>
          ) : (
            <div key={it.id} className="chk-manage-row">
              <span className="chk-label">{it.label}</span>
              <PriorityBadge priority={it.priority} />
              <Btn type="button" kind="plain" sm onClick={() => setEdit({ id: it.id, label: it.label, priority: it.priority })}>Edit</Btn>
              <Btn type="button" kind="danger" sm disabled={busy} onClick={() => remove(it)}>Delete</Btn>
            </div>
          )))}
        </div>
      )}
    </Modal>
  );
}
