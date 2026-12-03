/**
 * AllWaste.js — every waste entry, in the same page style as Dishes / Ingredients.
 * Search + filters, sortable table with infinite scroll, "Log Waste" form and delete.
 * Click a date to open the entry's details page (/waste/all/:id). Updates live (socket "data-change", resource "waste").
 */
import React, { useCallback, useEffect, useMemo, useState } from "react";
import PageLoader from "../../components/PageLoader";
import { useNavigate } from "react-router-dom";
import api from "../../api";
import { useAuth } from "../../context/AuthContext";
import { useVenue } from "../../context/VenueContext";
import { useToast } from "../../useToast";
import { compressImage } from "../../utils/imageCompress";
import { EmptyRow, sortArray } from "../../App";
import useInfiniteScroll from "../../components/useInfiniteScroll";
import InfiniteScrollLoader, { InfiniteScrollOverlay } from "../../components/InfiniteScrollLoader";
import Button3D from "../../components/Button3D";
import CollapseChevron from "../../components/CollapseChevron";
import CollapseSection from "../../components/CollapseSection";
import { FilterBar } from "../../components/FilterBar";
import useAnimatedModal from "../../hooks/useAnimatedModal";
import deleteIcon from "../../icon/delete-icon.png";
import { WasteForm, blank } from "./WasteManagement";
import { LiveDot, dateDMY, errText, money, qty, useItemOptions, useWasteLive, useWasteMeta, withOther } from "./wasteShared";
import "../ModalCSS.css";
import "./WasteManagement.css";

import { usePageState } from "../../utils/pageState";
import PageBack from "../../components/PageBack";
const PRESETS = [["all", "All"], ["today", "Today"], ["week", "This Week"], ["month", "This Month"], ["lastMonth", "Last Month"]];

export default function AllWaste() {
  const { isSuperAdmin, admin: authAdmin } = useAuth();
  const { venueId, venueParam } = useVenue();
  const { toast } = useToast();
  const navigate = useNavigate();
  const canManage = isSuperAdmin || authAdmin?.roleGroup === "Manager";
  const { meta, reasonLabel, stageLabel, typeLabel } = useWasteMeta();
  const formModal = useAnimatedModal("waste-addEdit");

  const [headerCollapsed, setHeaderCollapsed] = usePageState("headerCollapsed", false);
  const [rows, setRows] = useState([]);
  const [state, setState] = useState({ loading: true, error: "" });
  const [search, setSearch] = usePageState("search", "");
  const [q, setQ] = usePageState("q", "");
  const [from, setFrom] = usePageState("from", "");
  const [to, setTo] = usePageState("to", "");
  const [preset, setPreset] = usePageState("preset", "all");
  const [fReason, setFReason] = usePageState("fReason", "");
  const [fType, setFType] = usePageState("fType", "");
  const [sortConfig, setSortConfig] = usePageState("sortConfig", { key: "date", direction: "desc" });
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const items = useItemOptions();

  useEffect(() => { const t = setTimeout(() => setQ(search), 300); return () => clearTimeout(t); }, [search, setQ]);

  const load = useCallback(async (quiet = false) => {
    if (!quiet) setState({ loading: true, error: "" });
    try {
      const r = await api.get("/waste", { params: { ...venueParam(), from: from || undefined, to: to || undefined, reason: fReason || undefined, type: fType || undefined, search: q || undefined } });
      setRows(r.data); setState({ loading: false, error: "" });
    } catch (e) { setState({ loading: false, error: errText(e, "Could not load waste entries") }); }
  }, [venueParam, from, to, fReason, fType, q]);
  useEffect(() => { load(); }, [load, venueId]);
  const { live, pulse } = useWasteLive(() => load(true));

  const handleSort = (key) => setSortConfig((p) => (p.key === key ? { key, direction: p.direction === "asc" ? "desc" : "asc" } : { key, direction: "asc" }));
  const sorted = useMemo(() => sortArray(rows, sortConfig), [rows, sortConfig]);
  const { displayLimit, sentinelRef, containerRef, hasMore, isLoadingMore } = useInfiniteScroll(sorted.length, 30);
  const total = useMemo(() => rows.reduce((a, r) => a + (Number(r.cost) || 0), 0), [rows]);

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
      closeForm(); load(true);
    } catch (e) { toast.error(errText(e)); } finally { setBusy(false); }
  };
  const remove = (row) => toast.confirm(`Delete "${row.itemName}" entry?`, async () => {
    const prev = rows;
    setRows((r) => r.filter((x) => x.id !== row.id));
    try { await api.delete(`/waste/${row.id}`); toast.success("Entry deleted"); load(true); }
    catch (e) { setRows(prev); toast.error(errText(e, "Failed to delete entry")); }
  });
  const pickPhoto = async (e) => {
    const file = e.target.files && e.target.files[0]; e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) { toast.error("The photo must be an image"); return; }
    try { const data = await compressImage(file, { maxSide: 1280, quality: 0.8 }); setForm((f) => ({ ...f, photo: data })); } catch (err) { toast.error(errText(err, "Could not read the photo")); }
  };

  const filtersOn = !!(search || fReason || fType || from || to);
  const clearFilters = () => { setSearch(""); setFReason(""); setFType(""); setFrom(""); setTo(""); setPreset("all"); };
  const th = (key, label) => (
    <th onClick={() => handleSort(key)} className={sortConfig.key === key ? "sorted" : ""}>
      <span className="th-content sort-th"><span>{label}</span><span className="sort-arrow">{sortConfig.key === key ? (sortConfig.direction === "asc" ? "▲" : "▼") : ""}</span></span>
    </th>
  );
  const cols = canManage ? 9 : 8;

  return (
    <div className="inner-page waste-page">
      <div className="header">
        <div className="header-title-row">
          <PageBack />
          <div className="header-collapse-col">
            <button type="button" className="header-collapse-btn" onClick={() => setHeaderCollapsed((p) => !p)}
              data-bs-toggle="tooltip" data-bs-placement="top" data-bs-title={headerCollapsed ? "Expand filters" : "Collapse filters"} aria-expanded={!headerCollapsed}>
              <CollapseChevron collapsed={headerCollapsed} />
            </button>
          </div>
          <div className="header-title-col">
            <div className="header-title-with-count">
              <h2 className="title">All Waste</h2>
              <span className="result-count">{rows.length} entr{rows.length === 1 ? "y" : "ies"} · {money(total)}</span>
              <LiveDot live={live} pulse={pulse} />
            </div>
          </div>
        </div>
        <Button3D onClick={openAdd}>+ Log Waste</Button3D>
      </div>

      <CollapseSection collapsed={headerCollapsed}>
        <FilterBar
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder=" Search item, note, person…"
          dateRange={{ from, to, onChangeFrom: (v) => { setFrom(v); setPreset(""); if (v && to && v > to) setTo(v); }, onChangeTo: (v) => { setTo(v); setPreset(""); }, preset, onChangePreset: setPreset, presets: PRESETS }}
          groups={[
            { label: "Type", options: meta.types.map((t) => [t.key, t.label]), value: fType, onChange: setFType },
            { label: "Reason", options: meta.reasons.map((t) => [t.key, t.label]), value: fReason, onChange: setFReason },
          ]}
          secondRow
          onClear={clearFilters}
          active={filtersOn}
        />
      </CollapseSection>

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
              state.loading ? <tr><td colSpan={cols}><PageLoader page label="Loading waste…" /></td></tr> : <EmptyRow colSpan={cols} message={state.error || "No waste entries found"} />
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
            <InfiniteScrollLoader sentinelRef={sentinelRef} hasMore={hasMore} colSpan={cols} />
          </tbody>
        </table>
        <InfiniteScrollOverlay isLoading={isLoadingMore} />
      </div>

      {formModal.shouldRender && form && (
        <WasteForm modal={formModal} form={form} setForm={setForm} meta={meta} reasonOpts={meta.reasons.map((r) => ({ value: r.key, label: r.label }))} typeOpts={meta.types.map((r) => ({ value: r.key, label: r.label }))} items={items} busy={busy} onSubmit={save} onClose={closeForm} onPhoto={pickPhoto} />
      )}
    </div>
  );
}
