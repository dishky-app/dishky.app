/**
 * ChecklistDetails.js — details page of ONE daily closing or daily opening checklist (same layout as IngredientDetails /
 * DishDetails: back button, header actions, sections, edit in place with Save / Cancel).
 *   /daily-closing/:id  → kind "closing"        /daily-opening/:id → kind "opening"
 * A draft can be edited and submitted; a submitted one is locked until a Super Admin / Manager reopens it.
 * Refreshes live when the checklist changes on another screen.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../../api";
import socket from "../../socket";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../useToast";
import { allowTextInput } from "../../App";
import Button3D from "../../components/Button3D";
import PageLoader from "../../components/PageLoader";
import CustomDropdown from "../../components/CustomDropdown";
import { CustomTimePicker } from "../../components/CustomTimePicker";
import { missingFields, REQUIRED_MESSAGE } from "./checklistRules";
import { ChecksList, needsReason, REASON_MESSAGE } from "./ChecklistItems";
import editIcon from "../../icon/edit-icon.png";
import deleteIcon from "../../icon/delete-icon.png";
import "../IngredientDetails.css";
import "../ModalCSS.css";
import "../waste/WasteManagement.css";
import "./DailyClosing.css";
import { goBack } from "../../utils/goBack";

const CYL_TYPES = ["LPG 19 kg", "LPG 14.2 kg", "LPG 5 kg", "Other"];
const n = (v) => (v === "" || v == null || Number.isNaN(Number(v)) ? 0 : Number(v));
const r2 = (v) => Math.round((v + Number.EPSILON) * 100) / 100;
const money = (v) => `₹${Number(v || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const pad = (x) => String(x).padStart(2, "0");
const dmy = (d) => (d && /^\d{4}-\d{2}-\d{2}/.test(d) ? `${d.slice(8, 10)}-${d.slice(5, 7)}-${d.slice(0, 4)}` : d || "—");
const stamp = (iso) => { const d = iso ? new Date(iso) : null; return d && !Number.isNaN(d.getTime()) ? `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}` : "—"; };
const errText = (e, f = "Something went wrong") => (e && e.response && e.response.data && e.response.data.error) || (e && e.message) || f;
const tone = (v) => (v ? "#c0392b" : "#2e7d32");

const toLocal = (kind, d) => (kind === "closing"
  ? { ...d, tally: { systemSales: d.tally.systemSales, cash: d.tally.cash, upi: d.tally.upi, card: d.tally.card, other: d.tally.other }, cash: { openingFloat: d.cash.openingFloat, cashExpenses: d.cash.cashExpenses, cashInHand: d.cash.countedAny ? d.cash.cashInHand : "" }, notes: d.notes || "" }
  : { ...d, expectedFloat: d.cash?.expectedFloat ?? null, cash: { openingFloat: d.cash?.countedAny ? d.cash.openingFloat : "" }, notes: d.notes || "" });

const payloadOf = (kind, f) => (kind === "closing"
  ? { date: f.date, closedAt: f.closedAt, cylinders: f.cylinders.filter((c) => c.label || c.remainingKg !== ""), electricity: f.electricity.filter((m) => m.label || m.reading !== ""), tally: f.tally, cash: f.cash, checks: f.checks, notes: f.notes }
  : { date: f.date, openedAt: f.openedAt, cylinders: f.cylinders.filter((c) => c.label || c.remainingKg !== ""), electricity: f.electricity.filter((m) => m.label || m.reading !== ""), cash: f.cash, checks: f.checks, notes: f.notes });

const Row = ({ label, children }) => <div className="waste-detail-row"><span>{label}</span><div>{children}</div></div>;
const Sec = ({ title, children }) => <div className="section"><div className="section-title"><span>{title}</span></div>{children}</div>;
const Mat = ({ label, value, onChange, numeric, required, placeholder, invalid }) => (
  <div className="mat">
    <input className={`mat-input${invalid ? " mat-error" : ""}`} placeholder={placeholder || " "} inputMode={numeric ? "decimal" : undefined} value={value ?? ""} onChange={(e) => onChange(numeric ? e.target.value.replace(/[^\d.]/g, "") : allowTextInput(value || "", e.target.value, 60, 1))} />
    <label className="mat-label">{label}{required && <span className="rf-req">*</span>}</label><span className="mat-bar" />
  </div>
);
const Chip = ({ on, onClick, children }) => <button type="button" className={`filter-pill dc-chip${on ? " active" : ""}`} aria-pressed={!!on} onClick={onClick}>{children}</button>;

export default function ChecklistDetails({ kind }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { isSuperAdmin, admin: authAdmin } = useAuth();
  const canManage = isSuperAdmin || authAdmin?.roleGroup === "Manager";
  const closing = kind === "closing";
  const base = closing ? "/daily-closing" : "/daily-opening";
  const resource = closing ? "closingChecklists" : "openingChecklists";
  const word = closing ? "Closing" : "Opening";

  const [entry, setEntry] = useState(null);
  const [local, setLocal] = useState(null);
  const [missing, setMissing] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [showErr, setShowErr] = useState(false);
  const editingRef = useRef(false);
  useEffect(() => { editingRef.current = isEditing; }, [isEditing]);

  const load = useCallback(async () => {
    try {
      const d = (await api.get(`/${kind}/${id}`)).data;
      setEntry(d);
      if (!editingRef.current) setLocal(toLocal(kind, d));
    } catch (e) {
      if (e && e.response && e.response.status === 404) setMissing(true); else toast.error(errText(e, "Could not load this checklist"));
    }
  }, [kind, id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    let t = null;
    const onData = (e) => {
      if (!e || e.resource !== resource) return;
      if (e.payload && e.payload.id && e.payload.id !== id) return;
      clearTimeout(t); t = setTimeout(load, 350);
    };
    socket.on("data-change", onData);
    return () => { clearTimeout(t); socket.off("data-change", onData); };
  }, [resource, id, load]);

  const t = local && local.tally, c = local && local.cash;
  const calc = useMemo(() => {
    if (!local || !closing) return null;
    const collected = r2(n(t.cash) + n(t.upi) + n(t.card) + n(t.other));
    const expected = r2(n(c.openingFloat) + n(t.cash) - n(c.cashExpenses));
    return { collected, difference: r2(collected - n(t.systemSales)), expected, variance: r2(n(c.cashInHand) - expected) };
  }, [local, closing, t, c]);

  if (missing) {
    return (
      <div className="details-container">
        <div className="details-header"><button className="back-btn" onClick={() => goBack(navigate, base)} /><h2>{word} checklist not found</h2></div>
        <div className="details-body"><p>This checklist no longer exists. It may have been deleted.</p></div>
      </div>
    );
  }
  if (!entry || !local) return <PageLoader fill label={`Loading ${kind} checklist…`} />;

  const locked = entry.status === "submitted";
  const set = (patch) => setLocal((p) => ({ ...p, ...patch }));
  const setRow = (key, i, patch) => set({ [key]: local[key].map((x, j) => (j === i ? { ...x, ...patch } : x)) });
  const addRow = (key, row) => set({ [key]: [...local[key], row] });
  const delRow = (key, i) => set({ [key]: local[key].filter((_, j) => j !== i) });
  const cancelEdit = () => { setIsEditing(false); setShowErr(false); setLocal(toLocal(kind, entry)); };
  const miss = missingFields(kind, local);
  const bad = (p) => showErr && miss.has(p);
  const blocked = () => { if (miss.size) { setShowErr(true); toast.error(REQUIRED_MESSAGE); return true; } return false; };

  const save = async () => {
    if (blocked()) return;
    setBusy(true);
    try {
      const d = (await api.put(`/${kind}/${entry.id}`, payloadOf(kind, local))).data;
      setEntry(d); setLocal(toLocal(kind, d)); setIsEditing(false); toast.success("Checklist updated");
    } catch (e) { toast.error(errText(e)); } finally { setBusy(false); }
  };
  const submit = async () => {
    if (isEditing && blocked()) return;
    if (needsReason(local.checks).length) { setShowErr(true); setIsEditing(true); toast.error(REASON_MESSAGE); return; }
    setBusy(true);
    try {
      if (isEditing) await api.put(`/${kind}/${entry.id}`, payloadOf(kind, local));
      const d = (await api.post(`/${kind}/${entry.id}/submit`, {})).data;
      setEntry(d); setLocal(toLocal(kind, d)); setIsEditing(false); toast.success(`${word} checklist submitted`);
    } catch (e) { toast.error(errText(e)); } finally { setBusy(false); }
  };
  const reopen = () => toast.confirm("Reopen this checklist? It becomes a draft again so it can be corrected, then submitted once more.", async () => {
    try { await api.post(`/${kind}/${entry.id}/reopen`, {}); toast.success("Reopened"); load(); } catch (e) { toast.error(errText(e)); }
  });
  const remove = () => toast.confirm("Delete this draft? This cannot be undone.", async () => {
    try { await api.delete(`/${kind}/${entry.id}`); toast.success("Deleted"); navigate(base); } catch (e) { toast.error(errText(e)); }
  });

  const ed = isEditing;
  const cylLabel = closing ? "Balance left (kg)" : "Balance now (kg)";
  const readLabel = closing ? "Closing reading" : "Opening reading";
  const variance = !closing && local.expectedFloat != null && c.openingFloat !== "" ? r2(n(c.openingFloat) - n(local.expectedFloat)) : null;

  return (
    <div className="details-container">
      <div className="details-header">
        <button className="back-btn" onClick={() => { cancelEdit(); goBack(navigate, base); }} />
        <h2>{word} — {dmy(entry.date)}</h2>
        <span className={`chk-badge ${locked ? "done" : "draft"}`}>{locked ? "Submitted" : "Draft"}</span>
        {!ed && (
          <div className="waste-header-actions">
            {!locked && <Button3D onClick={submit} disabled={busy}>Submit</Button3D>}
            {!locked && <Button3D variant="cancel" onClick={() => setIsEditing(true)}><img src={editIcon} alt="edit" />Edit</Button3D>}
            {locked && canManage && <Button3D variant="cancel" onClick={reopen}>Reopen</Button3D>}
            {!locked && canManage && <Button3D variant="cancel" iconOnly onClick={remove}><img alt="Delete" src={deleteIcon} /></Button3D>}
          </div>
        )}
      </div>

      <div className="details-body">
        {closing && (
          <Sec title="Closing">
            {ed ? <div className="waste-edit-grid"><div className="admin-form-group"><CustomTimePicker label="Closed at *" hasError={bad("closedAt")} value={local.closedAt || ""} onChange={(v) => set({ closedAt: v })} /></div></div>
              : <Row label="Closed at">{entry.closedAt || "—"}</Row>}
          </Sec>
        )}

        {!closing && (
          <Sec title="Opening">
            {ed ? <div className="waste-edit-grid"><div className="admin-form-group"><CustomTimePicker label="Opened at *" hasError={bad("openedAt")} value={local.openedAt || ""} onChange={(v) => set({ openedAt: v })} /></div></div>
              : <Row label="Opened at">{entry.openedAt || "—"}</Row>}
          </Sec>
        )}

        {!closing && (
          <Sec title="Cash Float">
            {ed ? (
              <div className="waste-edit-grid"><div className="admin-form-group"><Mat label="Cash float counted (₹)" required invalid={bad("cash.openingFloat")} numeric value={c.openingFloat} onChange={(v) => set({ cash: { ...c, openingFloat: v } })} /></div></div>
            ) : (
              <Row label="Float counted"><b>{money(entry.cash?.openingFloat)}</b></Row>
            )}
            <Row label="Left at last closing">{local.expectedFloat == null ? "—" : money(local.expectedFloat)}</Row>
            <Row label="Difference"><b style={{ color: tone(ed ? variance : entry.cash?.variance) }}>{(ed ? variance : entry.cash?.variance) == null ? "—" : money(ed ? variance : entry.cash.variance)}</b></Row>
          </Sec>
        )}

        <Sec title="Gas Cylinders">
          {ed ? (
            <>
              {local.cylinders.map((x, i) => (
                <div key={i} className="dc-row dc-row-cyl">
                  <div className="admin-form-group"><Mat label="Cylinder" required invalid={bad(`cyl.${i}.label`)} value={x.label} onChange={(v) => setRow("cylinders", i, { label: v })} placeholder={`Cylinder ${i + 1}`} /></div>
                  <div className="admin-form-group"><CustomDropdown label="Type" value={x.type} onChange={(v) => setRow("cylinders", i, { type: v || "LPG 19 kg" })} options={CYL_TYPES} placeholder={null} /></div>
                  <div className="admin-form-group"><Mat label={cylLabel} required invalid={bad(`cyl.${i}.remainingKg`)} numeric value={x.remainingKg} onChange={(v) => setRow("cylinders", i, { remainingKg: v })} /></div>
                  <div className="dc-row-tools"><Chip on={x.inUse} onClick={() => setRow("cylinders", i, { inUse: !x.inUse })}>In use</Chip><Button3D variant="cancel" onClick={() => delRow("cylinders", i)}>Remove</Button3D></div>
                </div>
              ))}
              {bad("cyl") && <p style={{ color: "#dc2626", fontWeight: 600 }}>Add at least one cylinder.</p>}
              <Button3D variant="cancel" onClick={() => addRow("cylinders", { label: "", type: "LPG 19 kg", remainingKg: "", previousKg: null, inUse: false, notes: "" })}>+ Add cylinder</Button3D>
            </>
          ) : entry.cylinders.length ? (
            <div className="table-wrapper"><table><thead><tr><th>Cylinder</th><th>Type</th><th>Balance (kg)</th>{!closing && <th>At closing (kg)</th>}<th>In use</th></tr></thead>
              <tbody>{entry.cylinders.map((x, i) => <tr key={i}><td>{x.label}</td><td>{x.type}</td><td>{x.remainingKg}</td>{!closing && <td>{x.previousKg ?? "—"}</td>}<td>{x.inUse ? "Yes" : "No"}</td></tr>)}</tbody></table></div>
          ) : <p>No cylinders recorded.</p>}
        </Sec>

        <Sec title="Electricity (EB)">
          {ed ? (
            <>
              {local.electricity.map((x, i) => {
                const used = x.previousReading != null && x.reading !== "" && !x.meterReset ? r2(n(x.reading) - n(x.previousReading)) : null;
                return (
                  <div key={i} className="dc-row dc-row-eb">
                    <div className="admin-form-group"><Mat label="Connection" required invalid={bad(`eb.${i}.label`)} value={x.label} onChange={(v) => setRow("electricity", i, { label: v })} placeholder={`EB connection ${i + 1}`} /></div>
                    <div className="admin-form-group"><Mat label="Service no." required invalid={bad(`eb.${i}.serviceNo`)} value={x.serviceNo || ""} onChange={(v) => setRow("electricity", i, { serviceNo: v })} /></div>
                    <div className="admin-form-group"><Mat label={readLabel} required invalid={bad(`eb.${i}.reading`)} numeric value={x.reading} onChange={(v) => setRow("electricity", i, { reading: v })} /></div>
                    <div className="dc-eb-last">{x.previousReading != null ? <><span>{closing ? "Last" : "Closing"}: {x.previousReading}</span>{used != null && <b style={{ color: used < 0 ? "#c0392b" : undefined }}>{closing ? "Used" : "Overnight"}: {used}</b>}</> : <span>First reading</span>}</div>
                    <div className="dc-row-tools"><Chip on={x.meterReset} onClick={() => setRow("electricity", i, { meterReset: !x.meterReset })}>Meter replaced</Chip><Button3D variant="cancel" onClick={() => delRow("electricity", i)}>Remove</Button3D></div>
                  </div>
                );
              })}
              {bad("eb") && <p style={{ color: "#dc2626", fontWeight: 600 }}>Add at least one EB connection.</p>}
              <Button3D variant="cancel" onClick={() => addRow("electricity", { label: "", serviceNo: "", reading: "", previousReading: null, meterReset: false })}>+ Add EB connection</Button3D>
            </>
          ) : entry.electricity.length ? (
            <div className="table-wrapper"><table><thead><tr><th>Connection</th><th>Service no.</th><th>{readLabel}</th><th>{closing ? "Last reading" : "At closing"}</th><th>{closing ? "Used (units)" : "Overnight (units)"}</th></tr></thead>
              <tbody>{entry.electricity.map((x, i) => <tr key={i}><td>{x.label}</td><td>{x.serviceNo || "—"}</td><td>{x.reading}</td><td>{x.previousReading ?? "—"}</td><td>{(closing ? x.consumption : x.overnightUse) ?? (x.meterReset ? "Meter replaced" : "—")}</td></tr>)}</tbody></table></div>
          ) : <p>No EB connections recorded.</p>}
        </Sec>

        {closing && (
          <Sec title="Tally">
            {ed ? (
              <div className="waste-edit-grid">
                {[["systemSales", "Sales per POS (₹)"], ["cash", "Cash collected (₹)"], ["upi", "UPI collected (₹)"], ["card", "Card collected (₹)"], ["other", "Other (₹)"]].map(([k, l]) => (
                  <div key={k} className="admin-form-group"><Mat label={l} required invalid={bad(`tally.${k}`)} numeric value={t[k]} onChange={(v) => set({ tally: { ...t, [k]: v } })} /></div>
                ))}
              </div>
            ) : (
              <>
                <Row label="Sales per POS">{money(entry.tally.systemSales)}</Row>
                <Row label="Cash">{money(entry.tally.cash)}</Row>
                <Row label="UPI">{money(entry.tally.upi)}</Row>
                <Row label="Card">{money(entry.tally.card)}</Row>
                <Row label="Other">{money(entry.tally.other)}</Row>
              </>
            )}
            <Row label="Collected"><b>{money(ed ? calc.collected : entry.tally.collected)}</b></Row>
            <Row label="Difference"><b style={{ color: tone(ed ? calc.difference : entry.tally.difference) }}>{money(ed ? calc.difference : entry.tally.difference)}</b></Row>
          </Sec>
        )}

        {closing && (
          <Sec title="Cash in Hand">
            {ed ? (
              <div className="waste-edit-grid">
                <div className="admin-form-group"><Mat label="Opening float (₹)" required invalid={bad("cash.openingFloat")} numeric value={c.openingFloat} onChange={(v) => set({ cash: { ...c, openingFloat: v } })} /></div>
                <div className="admin-form-group"><Mat label="Cash paid out (₹)" required invalid={bad("cash.cashExpenses")} numeric value={c.cashExpenses} onChange={(v) => set({ cash: { ...c, cashExpenses: v } })} /></div>
                <div className="admin-form-group"><Mat label="Cash in hand now (₹)" required invalid={bad("cash.cashInHand")} numeric value={c.cashInHand} onChange={(v) => set({ cash: { ...c, cashInHand: v } })} /></div>
              </div>
            ) : (
              <>
                <Row label="Opening float">{money(entry.cash.openingFloat)}</Row>
                <Row label="Cash paid out">{money(entry.cash.cashExpenses)}</Row>
                <Row label="Cash in hand"><b>{money(entry.cash.cashInHand)}</b></Row>
              </>
            )}
            <Row label="Expected cash">{money(ed ? calc.expected : entry.cash.expectedCash)}</Row>
            <Row label="Variance"><b style={{ color: tone(ed ? calc.variance : entry.cash.variance) }}>{money(ed ? calc.variance : entry.cash.variance)}</b></Row>
          </Sec>
        )}

        <Sec title={`${word} Checks`}>
          <ChecksList checks={ed ? local.checks : entry.checks} locked={!ed} showErr={showErr} onChange={(i, patch) => setRow("checks", i, patch)} />
        </Sec>

        <Sec title="Notes">
          {ed ? (
            <div className="mat"><textarea className="mat-input mat-textarea" placeholder=" " maxLength={2000} value={local.notes} onChange={(e) => set({ notes: e.target.value })} /><label className="mat-label">Notes</label><span className="mat-bar" /></div>
          ) : <p>{entry.notes || "—"}</p>}
        </Sec>

        <Sec title="Record">
          <Row label="Status">{locked ? "Submitted" : "Draft"}</Row>
          <Row label="Created by">{entry.createdByName || "—"} · {stamp(entry.createdAt)}</Row>
          {entry.submittedByName && <Row label="Submitted by">{entry.submittedByName} · {stamp(entry.submittedAt)}</Row>}
          {entry.reopenedByName && <Row label="Reopened by">{entry.reopenedByName} · {stamp(entry.reopenedAt)}</Row>}
          {entry.updatedByName && <Row label="Last edited by">{entry.updatedByName} · {stamp(entry.updatedAt)}</Row>}
        </Sec>
      </div>

      {ed && (
        <div className="details-footer">
          <Button3D variant="cancel" onClick={cancelEdit}>Cancel</Button3D>
          <Button3D variant="cancel" onClick={save} disabled={busy}>{busy ? "Saving…" : "Save draft"}</Button3D>
          <Button3D onClick={submit} disabled={busy}>Save & Submit</Button3D>
        </div>
      )}
    </div>
  );
}
