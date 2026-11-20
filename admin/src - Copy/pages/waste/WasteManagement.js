/**
 * WasteManagement.js — waste management (real time).
 * Same page style as Dishes / Ingredients: collapsible header + filter bar, table with infinite scroll, modal form.
 * Overview: cost of waste, trend, by reason / stage / type, top wasted items, month against budget.
 * Log: every wasted item with reason, stage, cost and photo.
 * Settings: monthly budget. Click a date to open the entry's details page (/waste/all/:id).
 * Every change made on any screen is pushed to all open screens (socket "data-change", resource "waste").
 */
import React, { useCallback, useEffect, useMemo, useState } from "react";
import PageLoader from "../../components/PageLoader";
import { useNavigate } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import api from "../../api";
import { useAuth } from "../../context/AuthContext";
import { useVenue } from "../../context/VenueContext";
import { useToast } from "../../useToast";
import { compressImage } from "../../utils/imageCompress";
import { EmptyRow, allowTextInput, sortArray } from "../../App";
import useInfiniteScroll from "../../components/useInfiniteScroll";
import InfiniteScrollLoader, { InfiniteScrollOverlay } from "../../components/InfiniteScrollLoader";
import Button3D from "../../components/Button3D";
import CollapseChevron from "../../components/CollapseChevron";
import CollapseSection from "../../components/CollapseSection";
import CustomDropdown from "../../components/CustomDropdown";
import { CustomDatePicker } from "../../components/CustomDatePicker";
import { CustomTimePicker } from "../../components/CustomTimePicker";
import { FilterBar } from "../../components/FilterBar";
import useAnimatedModal from "../../hooks/useAnimatedModal";
import deleteIcon from "../../icon/delete-icon.png";
import closeIcon from "../../icon/close-icon.png";
import { ItemPicker, LiveDot, OtherInput, addDays, costPerUnit, dateDMY, errText, localToday, money, nowTime, qty, r2, useItemOptions, useWasteLive, useWasteMeta, withOther } from "./wasteShared";
import "../ModalCSS.css";
import "./WasteManagement.css";

const COLORS = ["#ee5253", "#ff9f43", "#f6c945", "#1dd1a1", "#54a0ff", "#a78bfa", "#ec4899", "#06b6d4", "#84cc16", "#9ca3af"];
const PRESETS = [["today", "Today"], ["week", "This Week"], ["month", "This Month"], ["lastMonth", "Last Month"]];
export const blank = () => ({ id: "", date: localToday(), time: nowTime(), itemType: "ingredient", itemId: "", itemName: "", quantity: "", unit: "kg", unitCost: "", reason: "", reasonOther: "", stage: "preparation", stageOther: "", notes: "", photo: "" });

const Tip = ({ active, payload, label, fmt = money }) => (active && payload && payload.length ? (
  <div className="waste-tip"><b>{label ?? payload[0].payload.label ?? payload[0].name}</b>{payload.map((p) => <div key={p.dataKey || p.name}>{p.name}: {fmt(p.value)}</div>)}</div>
) : null);

export default function WasteManagement() {
  const { isSuperAdmin, admin: authAdmin } = useAuth();
  const { venueId, venueParam } = useVenue();
  const { toast } = useToast();
  const navigate = useNavigate();
  const canManage = isSuperAdmin || authAdmin?.roleGroup === "Manager";
  const { meta, reasonLabel, stageLabel, typeLabel } = useWasteMeta();
  const formModal = useAnimatedModal("waste-addEdit");

  const [headerCollapsed, setHeaderCollapsed] = useState(false);
  const [tab, setTab] = useState("overview");
  const [from, setFrom] = useState(addDays(localToday(), -29));
  const [to, setTo] = useState(localToday());
  const [preset, setPreset] = useState("");
  const [summary, setSummary] = useState(null);
  const [rows, setRows] = useState([]);
  const [state, setState] = useState({ loading: true, error: "" });
  const [search, setSearch] = useState("");
  const [fReason, setFReason] = useState("");
  const [fType, setFType] = useState("");
  const [sortConfig, setSortConfig] = useState({ key: "date", direction: "desc" });
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const items = useItemOptions();

  const [q, setQ] = useState("");
  useEffect(() => { const t = setTimeout(() => setQ(search), 300); return () => clearTimeout(t); }, [search]);

  const params = useCallback(() => ({ ...venueParam(), from, to }), [venueParam, from, to]);
  const loadAll = useCallback(async (quiet = false) => {
    if (!quiet) setState({ loading: true, error: "" });
    try {
      const [s, l] = await Promise.all([
        api.get("/waste/summary", { params: params() }),
        api.get("/waste", { params: { ...params(), reason: fReason || undefined, type: fType || undefined, search: q || undefined } }),
      ]);
      setSummary(s.data); setRows(l.data); setState({ loading: false, error: "" });
    } catch (e) { setState({ loading: false, error: errText(e, "Could not load waste data") }); }
  }, [params, fReason, fType, q]);
  useEffect(() => { loadAll(); }, [loadAll, venueId]);
  const { live, pulse } = useWasteLive(() => loadAll(true));

  const handleSort = (key) => setSortConfig((p) => (p.key === key ? { key, direction: p.direction === "asc" ? "desc" : "asc" } : { key, direction: "asc" }));
  const sorted = useMemo(() => sortArray(rows, sortConfig), [rows, sortConfig]);
  const { displayLimit, sentinelRef, containerRef, hasMore, isLoadingMore } = useInfiniteScroll(sorted.length, 30);

  /* ── actions ── */
  const openAdd = () => { setForm(blank()); formModal.open(); };
  const closeForm = () => formModal.close(() => setForm(null));
  const save = async () => {
    const f = form; const err = {};
    if (!f.itemName.trim()) err.itemName = true;
    if (!(Number(f.quantity) > 0)) err.quantity = true;
    if (!f.reason) err.reason = true;
    if (f.reason === "other" && !f.reasonOther.trim()) err.reasonOther = true;
    if (f.stage === "other" && !f.stageOther.trim()) err.stageOther = true;
    if (f.unitCost !== "" && !(Number(f.unitCost) >= 0)) err.unitCost = true;
    if (Object.keys(err).length) { setForm({ ...f, errors: err }); return; }
    setBusy(true);
    try {
      const body = { ...f, ...(venueId ? { venueId } : {}), quantity: Number(f.quantity), unitCost: Number(f.unitCost) || 0 };
      delete body.errors;
      await api.post("/waste", body, { params: venueParam() });
      toast.success("Waste logged");
      closeForm(); loadAll(true);
    } catch (e) { toast.error(errText(e)); } finally { setBusy(false); }
  };
  const remove = (row) => toast.confirm(`Delete "${row.itemName}" entry?`, async () => {
    const prev = rows;
    setRows((r) => r.filter((x) => x.id !== row.id));
    try { await api.delete(`/waste/${row.id}`); toast.success("Entry deleted"); loadAll(true); }
    catch (e) { setRows(prev); toast.error(errText(e, "Failed to delete entry")); }
  });

  const pickPhoto = async (e) => {
    const file = e.target.files && e.target.files[0]; e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) { toast.error("The photo must be an image"); return; }
    try { const data = await compressImage(file, { maxSide: 1280, quality: 0.8 }); setForm((f) => ({ ...f, photo: data })); } catch (err) { toast.error(errText(err, "Could not read the photo")); }
  };

  const reasonOpts = meta.reasons.map((r) => ({ value: r.key, label: r.label }));
  const typeOpts = meta.types.map((r) => ({ value: r.key, label: r.label }));
  const filtersOn = !!(search || fReason || fType);
  const clearFilters = () => { setSearch(""); setFReason(""); setFType(""); };

  const th = (key, label, cls = "") => (
    <th onClick={() => handleSort(key)} className={`${cls}${sortConfig.key === key ? " sorted" : ""}`.trim()}>
      <span className="th-content sort-th"><span>{label}</span><span className="sort-arrow">{sortConfig.key === key ? (sortConfig.direction === "asc" ? "▲" : "▼") : ""}</span></span>
    </th>
  );

  return (
    <div className="inner-page waste-page waste-report-page">
      {/* HEADER */}
      <div className="header">
        <div className="header-title-row">
          <div className="header-collapse-col">
            <button type="button" className="header-collapse-btn" onClick={() => setHeaderCollapsed((p) => !p)}
              data-bs-toggle="tooltip" data-bs-placement="top" data-bs-title={headerCollapsed ? "Expand filters" : "Collapse filters"} aria-expanded={!headerCollapsed}>
              <CollapseChevron collapsed={headerCollapsed} />
            </button>
          </div>
          <div className="header-title-col">
            <div className="header-title-with-count">
              <h2 className="title">Waste Report</h2>
              <span className="result-count">{summary ? `${summary.entries} entr${summary.entries === 1 ? "y" : "ies"} · ${money(summary.total)}` : ""}</span>
              <LiveDot live={live} pulse={pulse} />
            </div>
          </div>
        </div>
        <Button3D onClick={openAdd}>+ Log Waste</Button3D>
      </div>

      {/* FILTER BAR */}
      <CollapseSection collapsed={headerCollapsed}>
        <FilterBar
          search={tab === "log" ? search : undefined}
          onSearchChange={tab === "log" ? setSearch : undefined}
          searchPlaceholder=" Search item, note, person…"
          dateRange={{ from, to, onChangeFrom: (v) => { setFrom(v); setPreset(""); if (v > to) setTo(v); }, onChangeTo: (v) => { setTo(v); setPreset(""); }, preset, onChangePreset: setPreset, presets: PRESETS, toggle: false }}
          groups={tab === "log" ? [
            { label: "Type", options: meta.types.map((t) => [t.key, t.label]), value: fType, onChange: setFType },
            { label: "Reason", options: meta.reasons.map((t) => [t.key, t.label]), value: fReason, onChange: setFReason },
          ] : []}
          onClear={clearFilters}
          active={tab === "log" && filtersOn}
          rightContent={
            <div className="filter-group">
              <span className="filter-group-label">View</span>
              {[["overview", "Overview"], ["log", "Waste Log"], ...(canManage ? [["settings", "Settings"]] : [])].map(([k, l]) => (
                <button key={k} type="button" className={`filter-pill${tab === k ? " active" : ""}`} onClick={() => setTab(k)}>{l}</button>
              ))}
            </div>
          }
        />
      </CollapseSection>

      {tab === "overview" && <Overview summary={summary} loading={state.loading} error={state.error} onRetry={() => loadAll()} />}

      {tab === "log" && (
        <div className="table-wrapper" ref={containerRef}>
          <table>
            <thead>
              <tr>
                {th("date", "Date")}
                {th("itemName", "Item")}
                <th>Type</th>
                {th("quantity", "Quantity")}
                {th("cost", "Cost")}
                <th>Reason</th>
                <th>Stage</th>
                <th>Logged By</th>
                {canManage && <th className="icon-width">Delete</th>}
              </tr>
            </thead>
            <tbody>
              {sorted.length === 0 ? (
                state.loading ? <tr><td colSpan={canManage ? 9 : 8}><PageLoader page label="Loading waste…" /></td></tr> : <EmptyRow colSpan={canManage ? 9 : 8} message={state.error || "No waste logged for these filters"} />
              ) : sorted.slice(0, displayLimit).map((r) => (
                <tr key={r.id}>
                  <td><span className="clickable" onClick={() => navigate(`/waste/all/${r.id}`)}>{dateDMY(r.date)}{r.time ? ` · ${r.time}` : ""}</span></td>
                  <td>{r.itemName}{r.hasPhoto && <span title="Has a photo"> 📷</span>}</td>
                  <td>{typeLabel[r.itemType] || r.itemType}</td>
                  <td>{qty(r.quantity)} {r.unit}</td>
                  <td>{money(r.cost)}</td>
                  <td>{withOther(reasonLabel[r.reason] || r.reason, r.reasonOther)}</td>
                  <td>{withOther(stageLabel[r.stage] || r.stage, r.stageOther)}</td>
                  <td>{r.recordedByName || "—"}</td>
                  {canManage && <td className="icon-width"><Button3D variant="cancel" iconOnly onClick={() => remove(r)}><img alt="" src={deleteIcon} /></Button3D></td>}
                </tr>
              ))}
              <InfiniteScrollLoader sentinelRef={sentinelRef} hasMore={hasMore} colSpan={canManage ? 9 : 8} />
            </tbody>
          </table>
          <InfiniteScrollOverlay isLoading={isLoadingMore} />
        </div>
      )}

      {tab === "settings" && canManage && <SettingsTab venueId={venueId} venueParam={venueParam} settings={summary && summary.settings} onSaved={() => loadAll(true)} />}

      {formModal.shouldRender && form && (
        <WasteForm modal={formModal} form={form} setForm={setForm} meta={meta} reasonOpts={reasonOpts} typeOpts={typeOpts} items={items} busy={busy} onSubmit={save} onClose={closeForm} onPhoto={pickPhoto} />
      )}
    </div>
  );
}

/* ── overview ─────────────────────────────────────────────────── */
function Overview({ summary: s, loading, error, onRetry }) {
  if (error) return <div className="waste-banner">{error} <Button3D onClick={onRetry}>Retry</Button3D></div>;
  if (!s) return <PageLoader page label="Loading overview…" />;
  const up = s.changePct != null && s.changePct > 0;
  const m = s.month;
  const pieData = (list) => list.map((x, i) => ({ name: x.label, label: x.label, value: x.cost, color: COLORS[i % COLORS.length] }));
  const reasons = s.byReason.map((x, i) => ({ ...x, color: COLORS[i % COLORS.length] }));
  return (
    <div className={`waste-overview${loading ? " is-loading" : ""}`}>
      <div className="waste-kpis">
        <div className="waste-card waste-kpi"><span>Waste cost</span><b>{money(s.total)}</b><small className={s.changePct == null ? "" : up ? "waste-bad" : "waste-good"}>{s.changePct == null ? "No earlier period to compare" : `${up ? "▲" : "▼"} ${Math.abs(s.changePct)}% vs previous ${s.days} day${s.days === 1 ? "" : "s"}`}</small></div>
        <div className="waste-card waste-kpi"><span>Entries</span><b>{s.entries}</b><small>{s.days} day{s.days === 1 ? "" : "s"}</small></div>
        <div className="waste-card waste-kpi"><span>Average per day</span><b>{money(s.avgPerDay)}</b></div>
        <div className="waste-card waste-kpi">
          <span>This month vs budget</span><b>{money(m.spend)}</b>
          {m.budget ? <><div className="waste-meter"><i className={m.usedPct > 100 ? "over" : m.usedPct > 80 ? "warn" : ""} style={{ width: `${Math.min(100, m.usedPct)}%` }} /></div><small className={m.usedPct > 100 ? "waste-bad" : ""}>{m.usedPct}% of {money(m.budget)}</small></> : <small>No monthly budget set</small>}
        </div>
      </div>

      {!s.entries ? <div className="waste-card waste-empty">No waste logged in this period. Use “Log waste” to add the first entry.</div> : (
        <>
          <div className="waste-grid">
            <div className="waste-card waste-chart wide">
              <h4>Waste cost per day</h4>
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={s.byDay} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="#f0f1f3" />
                  <XAxis dataKey="date" tickFormatter={(d) => `${d.slice(8, 10)}-${d.slice(5, 7)}`} tick={{ fontSize: 11 }} interval="preserveStartEnd" minTickGap={18} />
                  <YAxis tick={{ fontSize: 11 }} width={48} tickFormatter={(v) => (v >= 1000 ? `${v / 1000}k` : v)} />
                  <Tooltip content={<Tip fmt={money} />} cursor={{ fill: "rgba(0,0,0,0.04)" }} labelFormatter={(d) => dateDMY(d)} />
                  <Bar dataKey="cost" name="Cost" fill="#ee5253" radius={[4, 4, 0, 0]} isAnimationActive animationDuration={500} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="waste-card waste-chart">
              <h4>By reason</h4>
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={reasons} layout="vertical" margin={{ top: 4, right: 36, left: 0, bottom: 0 }}>
                  <XAxis type="number" hide />
                  <YAxis dataKey="label" type="category" width={120} tick={{ fontSize: 11 }} axisLine={false} tickLine={false} interval={0} />
                  <Tooltip content={<Tip fmt={money} />} cursor={{ fill: "rgba(0,0,0,0.04)" }} />
                  <Bar dataKey="cost" name="Cost" radius={[0, 5, 5, 0]} barSize={14} isAnimationActive animationDuration={500}>{reasons.map((r) => <Cell key={r.key} fill={r.color} />)}</Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="waste-grid three">
            {[["By stage", s.byStage], ["By type", s.byType]].map(([title, list]) => (
              <div key={title} className="waste-card waste-chart">
                <h4>{title}</h4>
                <ResponsiveContainer width="100%" height={200}>
                  <PieChart><Pie data={pieData(list)} dataKey="value" nameKey="name" innerRadius={48} outerRadius={80} paddingAngle={2} isAnimationActive animationDuration={500}>{pieData(list).map((d) => <Cell key={d.name} fill={d.color} />)}</Pie><Tooltip content={<Tip fmt={money} />} /></PieChart>
                </ResponsiveContainer>
                <ul className="waste-legend">{pieData(list).map((d) => <li key={d.name}><i style={{ background: d.color }} />{d.name}<b>{money(d.value)}</b></li>)}</ul>
              </div>
            ))}
            <div className="waste-card waste-chart">
              <h4>Most wasted items</h4>
              <table className="waste-top"><thead><tr><th>Item</th><th className="num">Qty</th><th className="num">Cost</th></tr></thead>
                <tbody>{s.topItems.map((t) => <tr key={`${t.itemType}-${t.itemName}`}><td>{t.itemName}<small>{t.entries}×</small></td><td className="num">{t.mixedUnits ? "—" : `${qty(t.quantity)} ${t.unit}`}</td><td className="num">{money(t.cost)}</td></tr>)}</tbody></table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

/* ── log form ─────────────────────────────────────────────────── */
export function WasteForm({ modal, form, setForm, meta, reasonOpts, typeOpts, items, busy, onSubmit, onClose, onPhoto }) {
  const e = form.errors || {};
  const upd = (k, v) => setForm((f) => ({ ...f, [k]: v, errors: { ...(f.errors || {}), [k]: false } }));
  const patch = (p) => setForm((f) => ({ ...f, ...p, errors: { ...(f.errors || {}), itemName: false } }));
  const cost = r2((Number(form.quantity) || 0) * (Number(form.unitCost) || 0));
  const pickUnit = (unit) => {
    const ing = form.itemType === "ingredient" && form.itemId ? items.ingredients.find((i) => i.value === form.itemId) : null;
    setForm((f) => ({ ...f, unit, unitCost: ing && costPerUnit(ing.pricePer100g, unit) ? costPerUnit(ing.pricePer100g, unit) : f.unitCost }));
  };
  const num = (k) => (ev) => upd(k, ev.target.value.replace(/[^\d.]/g, ""));
  return (
    <div className={`modal-overlay ${modal.overlayClass}`}>
      <form className={`admin-modal ${modal.modalClass}`} onSubmit={(ev) => { ev.preventDefault(); onSubmit(); }}>
        <div className="admin-modal-header">
          <h3>Log Waste</h3>
          <Button3D variant="cancel" iconOnly aria-label="Close" onClick={onClose}><img alt="" src={closeIcon} /></Button3D>
        </div>
        <div className="admin-modal-body">
          <div className="horizontal-form-group">
            <div className="admin-form-group"><CustomDatePicker label="Date" value={form.date} max={localToday()} onChange={(v) => upd("date", v)} /></div>
            <div className="admin-form-group"><CustomTimePicker label="Time" value={form.time} onChange={(v) => upd("time", v)} /></div>
          </div>
          <div className="admin-form-group">
            <CustomDropdown label="Type" value={form.itemType} onChange={(v) => setForm((f) => ({ ...f, itemType: v || "ingredient", itemId: "", itemName: "" }))} options={typeOpts} placeholder={null} />
          </div>
          <div className="admin-form-group">
            <ItemPicker type={form.itemType} itemName={form.itemName} itemId={form.itemId} unit={form.unit} items={items} error={e.itemName} onPick={patch} />
          </div>
          <div className="horizontal-form-group">
            <div className="admin-form-group">
              <div className="mat">
                <input className={`mat-input${e.quantity ? " mat-error" : ""}`} placeholder=" " inputMode="decimal" value={form.quantity} onChange={num("quantity")} />
                <label className={`mat-label${e.quantity ? " mat-label-error" : ""}`}>Quantity<span className="rf-req">*</span></label>
                <span className={`mat-bar${e.quantity ? " mat-bar-error" : ""}`} />
              </div>
            </div>
            <div className="admin-form-group"><CustomDropdown label="Unit" value={form.unit} onChange={(v) => pickUnit(v || "kg")} options={meta.units} placeholder={null} /></div>
          </div>
          <div className="horizontal-form-group">
            <div className="admin-form-group">
              <div className="mat">
                <input className={`mat-input${e.unitCost ? " mat-error" : ""}`} placeholder=" " inputMode="decimal" value={form.unitCost} onChange={num("unitCost")} />
                <label className={`mat-label${e.unitCost ? " mat-label-error" : ""}`}>Cost per unit (₹)</label>
                <span className={`mat-bar${e.unitCost ? " mat-bar-error" : ""}`} />
              </div>
            </div>
            <div className="admin-form-group"><label>Total cost</label><div className="waste-total">{money(cost)}</div></div>
          </div>
          <div className="horizontal-form-group">
            <div className="admin-form-group"><CustomDropdown label="Reason" required value={form.reason} onChange={(v) => setForm((f) => ({ ...f, reason: v, reasonOther: v === "other" ? f.reasonOther : "", errors: { ...(f.errors || {}), reason: false } }))} options={reasonOpts} placeholder="Select reason" hasError={!!e.reason} /></div>
            <div className="admin-form-group"><CustomDropdown label="Where did it happen" value={form.stage} onChange={(v) => setForm((f) => ({ ...f, stage: v || "preparation", stageOther: v === "other" ? f.stageOther : "" }))} options={meta.stages.map((s) => ({ value: s.key, label: s.label }))} placeholder={null} /></div>
          </div>
          {(form.reason === "other" || form.stage === "other") && (
            <div className="horizontal-form-group">
              <div className="admin-form-group">{form.reason === "other" && <OtherInput label="Other reason" value={form.reasonOther} error={e.reasonOther} onChange={(v) => upd("reasonOther", v)} />}</div>
              <div className="admin-form-group">{form.stage === "other" && <OtherInput label="Other place" value={form.stageOther} error={e.stageOther} onChange={(v) => upd("stageOther", v)} />}</div>
            </div>
          )}
          <div className="admin-form-group">
            <div className="mat">
              <textarea className="mat-input mat-textarea" placeholder=" " maxLength={500} value={form.notes} onChange={(ev) => upd("notes", allowTextInput(form.notes, ev.target.value, 500, 100000))} />
              <label className="mat-label">Notes</label>
              <span className="mat-bar" />
            </div>
          </div>
          <div className="admin-form-group">
            <div className="file-wrap">
              <input type="file" accept="image/*" className="file-input" aria-label="Choose a photo" onChange={onPhoto} />
              <div className="file-label">{form.photo ? "✔ Photo selected" : "Choose Photo (optional)"}</div>
            </div>
            {form.photo && <img src={form.photo} alt="Waste preview" className="staff-image-preview" />}
          </div>
        </div>
        <div className="admin-modal-footer">
          <Button3D variant="cancel" onClick={onClose}>Cancel</Button3D>
          <Button3D type="submit" disabled={busy}>{busy ? "Saving…" : "Log Waste"}</Button3D>
        </div>
      </form>
    </div>
  );
}

/* ── settings ─────────────────────────────────────────────────── */
function SettingsTab({ venueId, venueParam, settings, onSaved }) {
  const { toast } = useToast();
  const [f, setF] = useState({ monthlyBudget: "" });
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (settings) setF({ monthlyBudget: String(settings.monthlyBudget || "") }); }, [settings]);
  const save = async (ev) => {
    ev.preventDefault(); setBusy(true);
    try { await api.put("/waste/settings", { ...(venueId ? { venueId } : {}), monthlyBudget: Number(f.monthlyBudget) || 0 }, { params: venueParam() }); toast.success("Settings saved"); onSaved(); }
    catch (e) { toast.error(errText(e)); } finally { setBusy(false); }
  };
  const num = (k) => (ev) => setF((p) => ({ ...p, [k]: ev.target.value.replace(/[^\d.]/g, "") }));
  return (
    <form className="waste-card waste-settings" onSubmit={save}>
      <div className="admin-form-group">
        <div className="mat">
          <input className="mat-input" placeholder=" " inputMode="decimal" value={f.monthlyBudget} onChange={num("monthlyBudget")} />
          <label className="mat-label">Monthly waste budget (₹)</label><span className="mat-bar" />
        </div>
        <small className="waste-hint">The Overview shows this month's waste against it. Leave 0 for no budget.</small>
      </div>
      <div><Button3D type="submit" disabled={busy}>{busy ? "Saving…" : "Save Settings"}</Button3D></div>
    </form>
  );
}
