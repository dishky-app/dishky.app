/**
 * DailyOpening.js — the start-of-day opening checklist (twin of DailyClosing).
 * Opening time, cash float counted, gas cylinder balances, EB opening readings and a tick list. A new day is pre-filled
 * from the previous closing (cylinders, meters with their last reading, the cash left in hand) so differences show live.
 */
import { useNavigate } from "react-router-dom";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import api from "../../api";
import { useAuth } from "../../context/AuthContext";
import { useVenue } from "../../context/VenueContext";
import { useToast } from "../../useToast";
import { Badge, Btn, DataTable, DateInput, ExportBtn, Field, Modal, PageHead, Select, dateShort, errText, money } from "../pi-shared/InvUi";
import { missingFields, REQUIRED_MESSAGE } from "./checklistRules";
import { ChecksList, ChecklistManager, needsReason, REASON_MESSAGE } from "./ChecklistItems";
import "./DailyClosing.css";
import { CustomTimePicker } from "../../components/CustomTimePicker";
import ConfirmDialog from "../../components/ConfirmDialog";

import { usePageState } from "../../utils/pageState";
const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const nowTime = () => { const d = new Date(); return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
const n = (v) => (v === "" || v == null || Number.isNaN(Number(v)) ? 0 : Number(v));
const r2 = (v) => Math.round((v + Number.EPSILON) * 100) / 100;
const CYL_TYPES = ["LPG 19 kg", "LPG 14.2 kg", "LPG 5 kg", "Other"];
const emptyCyl = () => ({ label: "", type: "LPG 19 kg", remainingKg: "", previousKg: null, inUse: false, notes: "" });
const emptyMeter = () => ({ label: "", serviceNo: "", reading: "", previousReading: null, meterReset: false });

export default function DailyOpening() {
  const { isSuperAdmin, admin: authAdmin } = useAuth();
  const { venueId, venueParam, currentVenue } = useVenue();
  const { toast } = useToast();
  const navigate = useNavigate();
  const canManage = isSuperAdmin || ["Manager"].includes(authAdmin?.roleGroup);
  const [rows, setRows] = useState([]);
  const [state, setState] = useState({ loading: true, error: "" });
  const [from, setFrom] = usePageState("from", "");
  const [to, setTo] = usePageState("to", "");
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [ask, setAsk] = useState(null);
  const [showErr, setShowErr] = useState(false);
  const [managePage, setManagePage] = useState(false);

  const load = useCallback(async () => {
    setState({ loading: true, error: "" });
    try { setRows((await api.get("/opening", { params: { ...venueParam(), from: from || undefined, to: to || undefined } })).data); setState({ loading: false, error: "" }); }
    catch (e) { setState({ loading: false, error: errText(e, "Could not load opening checklists") }); }
  }, [venueParam, from, to]);
  useEffect(() => { load(); }, [load, venueId]);

  const startNew = async () => {
    const date = todayStr();
    try {
      const p = (await api.get("/opening/prefill", { params: { ...venueParam(), date } })).data;
      setForm({ id: "", status: "draft", date, openedAt: (currentVenue && currentVenue.openTime) || nowTime(), expectedFloat: p.expectedFloat, cylinders: p.cylinders.length ? p.cylinders : [emptyCyl()], electricity: p.electricity.length ? p.electricity : [emptyMeter()], cash: { openingFloat: "" }, checks: p.checks, notes: "" });
    } catch (e) { toast.error(errText(e, "Choose a branch first")); }
  };
  // after the checklist items were edited: refresh the ticks of a NEW checklist from the template (keeps what was already ticked)
  const reloadChecks = async () => {
    if (!form || form.id) return;
    try {
      const p = (await api.get("/opening/prefill", { params: { ...venueParam(), date: form.date } })).data;
      setForm((f) => (f && !f.id ? { ...f, checks: p.checks.map((c) => { const old = (f.checks || []).find((x) => x.itemId === c.itemId); return old ? { ...c, done: old.done, reason: old.reason } : c; }) } : f));
    } catch { /* the form keeps its current list */ }
  };
  const payload = (f) => ({ date: f.date, ...(venueId ? { venueId } : {}), openedAt: f.openedAt, cylinders: f.cylinders.filter((c) => c.label || c.remainingKg !== ""), electricity: f.electricity.filter((m) => m.label || m.reading !== ""), cash: f.cash, checks: f.checks, notes: f.notes });
  const persist = async (f) => (f.id ? await api.put(`/opening/${f.id}`, payload(f)) : await api.post("/opening", payload(f), { params: venueParam() })).data;
  const save = async (andSubmit) => {
    if (missingFields("opening", form).size) { setShowErr(true); toast.error(REQUIRED_MESSAGE); return; }
    if (andSubmit && needsReason(form.checks).length) { setShowErr(true); toast.error(REASON_MESSAGE); return; }
    setBusy(true);
    try {
      const saved = await persist(form);
      if (andSubmit) await api.post(`/opening/${saved.id}/submit`, {});
      toast.success(andSubmit ? "Opening checklist submitted" : "Draft saved");
      setForm(null); setShowErr(false); load();
    } catch (e) { toast.error(errText(e)); } finally { setBusy(false); }
  };
  const reopen = async () => { try { await api.post(`/opening/${ask.id}/reopen`, {}); toast.success("Reopened"); setAsk(null); setForm(null); load(); } catch (e) { toast.error(errText(e)); } };
  const remove = async () => { try { await api.delete(`/opening/${ask.id}`); toast.success("Deleted"); setAsk(null); setForm(null); load(); } catch (e) { toast.error(errText(e)); } };

  const sum = (arr, k) => r2((arr || []).reduce((t, x) => t + n(x[k]), 0));
  const columns = [
    { key: "date", label: "Date", render: (r) => <span className="clickable" onClick={() => navigate(`/daily-opening/${r.id}`)}>{dateShort(r.date)}</span>, exp: (r) => r.date },
    { key: "status", label: "Status", render: (r) => <Badge tone={r.status === "submitted" ? "green" : "amber"}>{r.status === "submitted" ? "Submitted" : "Draft"}</Badge>, exp: (r) => r.status },
    { key: "openedAt", label: "Opened at", render: (r) => r.openedAt || "—", exp: (r) => r.openedAt || "" },
    { key: "gas", label: "Gas (kg)", num: true, sortValue: (r) => sum(r.cylinders, "remainingKg"), render: (r) => `${sum(r.cylinders, "remainingKg")} (${(r.cylinders || []).length} cyl.)`, exp: (r) => sum(r.cylinders, "remainingKg") },
    { key: "eb", label: "EB overnight (units)", num: true, sortValue: (r) => sum(r.electricity, "overnightUse"), render: (r) => sum(r.electricity, "overnightUse"), exp: (r) => sum(r.electricity, "overnightUse") },
    { key: "float", label: "Cash float", num: true, sortValue: (r) => r.cash?.openingFloat || 0, render: (r) => money(r.cash?.openingFloat || 0), exp: (r) => r.cash?.openingFloat || 0 },
    { key: "variance", label: "Float variance", num: true, sortValue: (r) => r.cash?.variance || 0, render: (r) => <span style={{ color: r.cash?.variance ? "#c0392b" : undefined }}>{r.cash?.variance == null ? "—" : money(r.cash.variance)}</span>, exp: (r) => r.cash?.variance ?? "" },
    { key: "by", label: "By", render: (r) => r.submittedByName || r.createdByName || "—", exp: (r) => r.submittedByName || r.createdByName || "" },
  ];

  return (
    <div className="inner-page inv-page">
      <PageHead title="Daily opening" count={`${rows.length} checklist(s)`}>
        <ExportBtn rows={rows} columns={columns} name="daily_opening" sheet="Daily opening" />
        {canManage && <Btn type="button" kind="plain" onClick={() => setManagePage(true)}>Manage checklist</Btn>}
        <Btn type="button" kind="primary" onClick={startNew}>+ Today's opening</Btn>
      </PageHead>
      <div className="inv-toolbar dc-filters">
        <DateInput label="From" value={from} max={to || todayStr()} onChange={(e) => { const v = e.target.value; setFrom(v); if (v && to && v > to) setTo(v); }} />
        <DateInput label="To" value={to} min={from || undefined} max={todayStr()} onChange={(e) => setTo(e.target.value)} />
        {(from || to) && <Btn type="button" kind="plain" sm onClick={() => { setFrom(""); setTo(""); }}>Clear dates</Btn>}
      </div>
      <DataTable columns={columns} rows={rows} loading={state.loading} error={state.error} onRetry={load} empty="No opening checklists yet." rowKey={(r) => r.id} />
      {form && <OpeningForm form={form} setForm={(v) => { setForm(v); if (v === null) setShowErr(false); }} showErr={showErr} busy={busy} canManage={canManage} onSave={save} onAsk={setAsk} onTemplateChanged={reloadChecks} />}
      {managePage && <ChecklistManager kind="opening" onClose={() => setManagePage(false)} onChanged={reloadChecks} />}
      {ask && <ConfirmDialog open title={ask.kind === "reopen" ? "Reopen this checklist?" : "Delete this draft?"} message={ask.kind === "reopen" ? "It becomes a draft again so it can be corrected, then submitted once more." : "This cannot be undone."} confirmLabel={ask.kind === "reopen" ? "Reopen" : "Delete"} danger={ask.kind !== "reopen"} onConfirm={ask.kind === "reopen" ? reopen : remove} onCancel={() => setAsk(null)} />}
    </div>
  );
}

const Sec = ({ title, hint, onAdd, addLabel, locked, children }) => (
  <section className="dc-sec">
    <div className="dc-sec-head">
      <div><h4 className="dc-sec-title">{title}</h4>{hint && <p className="dc-sec-hint">{hint}</p>}</div>
      {!locked && onAdd && <Btn type="button" kind="plain" sm onClick={onAdd}>{addLabel}</Btn>}
    </div>
    <div className="dc-sec-body">{children}</div>
  </section>
);
const Chip = ({ on, onClick, locked, children }) => (
  <button type="button" disabled={locked} className={`filter-pill dc-chip${on ? " active" : ""}`} aria-pressed={!!on} onClick={onClick}>{children}</button>
);

function OpeningForm({ form, setForm, showErr, busy, canManage, onSave, onAsk, onTemplateChanged }) {
  const [manage, setManage] = useState(false);
  const locked = form.status === "submitted";
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const setRow = (key, i, patch) => set({ [key]: form[key].map((x, j) => (j === i ? { ...x, ...patch } : x)) });
  const addRow = (key, row) => set({ [key]: [...form[key], row] });
  const delRow = (key, i) => set({ [key]: form[key].filter((_, j) => j !== i) });
  const c = form.cash;
  const miss = useMemo(() => missingFields("opening", form), [form]);
  const variance = useMemo(() => (form.expectedFloat == null || c.openingFloat === "" ? null : r2(n(c.openingFloat) - n(form.expectedFloat))), [form.expectedFloat, c.openingFloat]);
  const err = (p) => (showErr && miss.has(p) ? " dc-invalid" : "");
  const num = (v, fn, p) => <input className={`inv-input${err(p)}`} inputMode="decimal" disabled={locked} value={v} onChange={(e) => fn(e.target.value.replace(/[^\d.]/g, ""))} />;
  const txt = (v, fn, ph, p) => <input className={`inv-input${err(p)}`} disabled={locked} placeholder={ph} value={v} onChange={(e) => fn(e.target.value)} />;
  return (
    <Modal wide title={`Opening — ${dateShort(form.date)}${locked ? " (submitted)" : ""}`} onClose={() => setForm(null)}
      footer={<>
        {form.id && canManage && locked && <Btn type="button" kind="plain" onClick={() => onAsk({ kind: "reopen", id: form.id })}>Reopen</Btn>}
        {form.id && canManage && !locked && <Btn type="button" kind="plain" onClick={() => onAsk({ kind: "delete", id: form.id })}>Delete draft</Btn>}
        <Btn type="button" kind="plain" onClick={() => setForm(null)}>{locked ? "Close" : "Cancel"}</Btn>
        {!locked && <Btn type="button" kind="plain" disabled={busy} onClick={() => onSave(false)}>Save draft</Btn>}
        {!locked && <Btn type="button" kind="primary" disabled={busy} onClick={() => onSave(true)}>Submit opening</Btn>}
      </>}>
      <div className="dc-grid dc-grid-3">
        {!form.id && <Field label="Opening date" required><DateInput value={form.date} max={todayStr()} onChange={(e) => set({ date: e.target.value })} /></Field>}
        <Field label="Opened at" required><CustomTimePicker value={form.openedAt || ""} disabled={locked} hasError={showErr && miss.has("openedAt")} onChange={(v) => set({ openedAt: v })} /></Field>
      </div>

      <Sec locked={locked} title="Cash float" hint="Count the drawer before the first sale.">
        <div className="dc-grid dc-grid-1"><Field label="Cash float counted (₹)" required>{num(c.openingFloat, (v) => set({ cash: { ...c, openingFloat: v } }), "cash.openingFloat")}</Field></div>
        <div className="dc-summary">Left at last closing <b>{form.expectedFloat == null ? "—" : money(form.expectedFloat)}</b><i /> Difference <b style={{ color: variance ? "#c0392b" : "#2e7d32" }}>{variance == null ? "—" : money(variance)}</b>{variance != null && <span>{variance === 0 ? "— matches" : variance < 0 ? "— float is short" : "— float is extra"}</span>}</div>
      </Sec>

      <Sec locked={locked} title="Gas cylinders" hint="Balance in each cylinder now." onAdd={() => addRow("cylinders", emptyCyl())} addLabel="+ Add cylinder">
        {form.cylinders.map((x, i) => (
          <div key={i} className="dc-row dc-row-cyl">
            <Field label="Cylinder" required>{txt(x.label, (v) => setRow("cylinders", i, { label: v }), `Cylinder ${i + 1}`, `cyl.${i}.label`)}</Field>
            <Field label="Type"><Select value={x.type} disabled={locked} onChange={(e) => setRow("cylinders", i, { type: e.target.value })}>{CYL_TYPES.map((o) => <option key={o}>{o}</option>)}</Select></Field>
            <Field label="Balance now (kg)" required hint={x.previousKg != null ? `Closing: ${x.previousKg} kg` : undefined}>{num(x.remainingKg, (v) => setRow("cylinders", i, { remainingKg: v }), `cyl.${i}.remainingKg`)}</Field>
            <div className="dc-row-tools">
              <Chip locked={locked} on={x.inUse} onClick={() => setRow("cylinders", i, { inUse: !x.inUse })}>In use</Chip>
              {!locked && <Btn type="button" kind="plain" sm onClick={() => delRow("cylinders", i)}>Remove</Btn>}
            </div>
          </div>
        ))}
        {!form.cylinders.length && <div className={`dc-empty${showErr && miss.has("cyl") ? " dc-invalid-note" : ""}`}>Add at least one cylinder.</div>}
      </Sec>

      <Sec locked={locked} title="Electricity (EB) readings" hint="Opening meter reading for each connection." onAdd={() => addRow("electricity", emptyMeter())} addLabel="+ Add EB connection">
        {form.electricity.map((x, i) => {
          const used = x.previousReading != null && x.reading !== "" && !x.meterReset ? r2(n(x.reading) - n(x.previousReading)) : null;
          return (
            <div key={i} className="dc-row dc-row-eb">
              <Field label="Connection" required>{txt(x.label, (v) => setRow("electricity", i, { label: v }), `EB connection ${i + 1}`, `eb.${i}.label`)}</Field>
              <Field label="Service no." required>{txt(x.serviceNo || "", (v) => setRow("electricity", i, { serviceNo: v }), undefined, `eb.${i}.serviceNo`)}</Field>
              <Field label="Opening reading" required>{num(x.reading, (v) => setRow("electricity", i, { reading: v }), `eb.${i}.reading`)}</Field>
              <div className="dc-eb-last">{x.previousReading != null ? <><span>Closing: {x.previousReading}</span>{used != null && <b style={{ color: used < 0 ? "#c0392b" : undefined }}>Overnight: {used}</b>}</> : <span>First reading</span>}</div>
              <div className="dc-row-tools">
                <Chip locked={locked} on={x.meterReset} onClick={() => setRow("electricity", i, { meterReset: !x.meterReset })}>Meter replaced</Chip>
                {!locked && <Btn type="button" kind="plain" sm onClick={() => delRow("electricity", i)}>Remove</Btn>}
              </div>
            </div>
          );
        })}
        {!form.electricity.length && <div className={`dc-empty${showErr && miss.has("eb") ? " dc-invalid-note" : ""}`}>Add at least one EB connection.</div>}
      </Sec>

      <Sec locked={locked} title="Opening checks" hint="Tick each item once it is done. If an item is not done, write the reason." onAdd={canManage && !form.id ? () => setManage(true) : undefined} addLabel="Manage checklist">
        <ChecksList checks={form.checks} locked={locked} showErr={showErr} onChange={(i, patch) => setRow("checks", i, patch)} />
      </Sec>
      {manage && <ChecklistManager kind="opening" onClose={() => setManage(false)} onChanged={onTemplateChanged} />}

      <Sec locked={locked} title="Notes">
        <textarea className="mat-input mat-textarea dc-notes" maxLength={2000} disabled={locked} placeholder="Anything the shift or the owner should know" value={form.notes || ""} onChange={(e) => set({ notes: e.target.value })} />
      </Sec>
      {locked && <div className="dc-summary">Submitted by <b>{form.submittedByName}</b> on {dateShort(form.submittedAt)}.</div>}
    </Modal>
  );
}
