/**
 * ServiceGrooming.js  —  Dishky Admin Panel
 * Service grooming checklist page
 */

import React, { useState, useMemo, useRef, useEffect } from "react";

import { exportToExcel } from "../../utils/excelUtils";
import api from "../../api";
import { DateRangeGroup } from "../../components/FilterBar";
import { todayStr, getWeekRange, getMonthRange, getLastMonthRange } from "../../utils/dateRangeUtils";

import { useToast } from "../../useToast";
import { allowTextInput } from "../../App";
import { EmptyRow, sortArray } from "../../App";
import closeIcon from "../../icon/close-icon.png";
import useInfiniteScroll from "../../components/useInfiniteScroll";
import InfiniteScrollLoader, { InfiniteScrollOverlay } from "../../components/InfiniteScrollLoader";
import CustomDropdown from "../../components/CustomDropdown";
import Button3D from "../../components/Button3D";
import useAnimatedModal from "../../hooks/useAnimatedModal";
import CollapseChevron from "../../components/CollapseChevron";
import CollapseSection from "../../components/CollapseSection";

import "./ServiceGrooming.css";
import { fmtDate as sharedFmtDate } from "../../utils/dateUtils";

import { usePageState } from "../../utils/pageState";
import PageBack from "../../components/PageBack";
/*
  DATA SHAPE (serviceGrooming in db.json):
  {
    "staff_vijay": {
      "2026-05-19": { "uniform": false, "shoes": false, "groom": false },
      "2026-05-18": { "uniform": true,  "shoes": true,  "groom": true  },
      ...
    }
  }
  Today's entries start all false by default (seeded by db.json).
*/

const GROOM_FIELDS = [
  { key: "uniform", label: "Uniform", icon: "" },
  { key: "shoes", label: "Shoes", icon: "" },
  { key: "groom", label: "Groom", icon: "" },
];

const WEEKDAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function toLocalISO(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export default function ServiceGrooming({ adminData, setAdminData }) {
  // ── Hooks

  const { toast } = useToast();
  const today = todayStr();

  const dates = useMemo(() => {
    const arr = [];
    for (let i = 91; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      arr.push(toLocalISO(d));
    }
    return arr;
  }, []);

  const [selected, setSelected] = useState(null);
  const detailModal = useAnimatedModal("serviceGrooming-detail");
  const [headerCollapsed, setHeaderCollapsed] = usePageState("headerCollapsed", false);
  const [, setShowMemo] = useState(false);
  const memoModal = useAnimatedModal("serviceGrooming-memo");
  const [memo, setMemo] = useState({ staffId: "", text: "" });
  const [memoErrors, setMemoErrors] = useState({});
  const [saving, setSaving] = useState({});
  const [sgroomSearch, setSgroomSearch] = usePageState("sgroomSearch", "");

  const [searchOpen, setSearchOpen] = useState(false);
  const searchRef = useRef(null);
  const [sgroomFrom, setSgroomFrom] = usePageState("sgroomFrom", () => getWeekRange()[0]);
  const [sgroomTo, setSgroomTo] = usePageState("sgroomTo", today);
  const [sgroomPreset, setSgroomPreset] = usePageState("sgroomPreset", "week");
  const [sortConfig, setSortConfig] = usePageState("sortConfig", { key: null, direction: "asc" });

  const handleSort = (key) => {
    setSortConfig((prev) =>
      prev.key === key
        ? { key, direction: prev.direction === "asc" ? "desc" : "asc" }
        : { key, direction: "asc" }
    );
  };

  useEffect(() => {
    const handler = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const applyPreset = (preset) => {
    setSgroomPreset(preset);
    if (preset === "all") { setSgroomFrom("2000-01-01"); setSgroomTo("2099-12-31"); }
    if (preset === "today") { setSgroomFrom(today); setSgroomTo(today); }
    if (preset === "week") { const [f, t] = getWeekRange(); setSgroomFrom(f); setSgroomTo(t); }
    if (preset === "month") { const [f] = getMonthRange(); setSgroomFrom(f); setSgroomTo(today); }
    if (preset === "lastMonth") { const [f, t] = getLastMonthRange(); setSgroomFrom(f); setSgroomTo(t); }
  };

  const visibleDates = useMemo(() =>
    dates.filter(d => d >= sgroomFrom && d <= sgroomTo),
    [dates, sgroomFrom, sgroomTo]);

  const visibleStaff = useMemo(() => {
    const q = sgroomSearch.toLowerCase();
    const base = adminData.staff.filter(s =>
      !q || (s.name || "").toLowerCase().includes(q) || (s.role || "").toLowerCase().includes(q));
    return sortConfig.key ? sortArray(base, sortConfig) : base;
  }, [adminData.staff, sgroomSearch, sortConfig]);

  const staffStats = useMemo(() => visibleStaff.map((s, i) => {
    let perfect = 0;
    visibleDates.forEach(d => {
      const e = adminData.serviceGrooming?.[s.id]?.[d];
      if (e?.uniform && e?.shoes && e?.groom) perfect++;
    });
    return {
      id: s.id, name: s.name, role: s.role, perfect,
      pct: visibleDates.length > 0 ? Math.round((perfect / visibleDates.length) * 100) : 0,
    };
  }), [visibleStaff, adminData.serviceGrooming, visibleDates]);

  const { displayLimit, sentinelRef, containerRef, hasMore, isLoadingMore } =
    useInfiniteScroll(visibleStaff.length, 20);

  const exportGrooming = () => {
    if (!visibleStaff.length) { toast.warning("No data to export"); return; }
    const rows = visibleStaff.map(s => {
      const row = { Name: s.name || "—", Role: s.role || "—" };
      let perfect = 0;
      visibleDates.forEach(d => {
        const e = adminData.serviceGrooming?.[s.id]?.[d];
        row[d] = e?.uniform && e?.shoes && e?.groom ? "✔ All"
          : (e?.uniform || e?.shoes || e?.groom)
            ? [e?.uniform && "Uniform", e?.shoes && "Shoes", e?.groom && "Groom"].filter(Boolean).join(", ")
            : "✖ None";
        if (e?.uniform && e?.shoes && e?.groom) perfect++;
      });
      row["Perfect Days"] = perfect;
      row["Score %"] = visibleDates.length > 0
        ? `${Math.round((perfect / visibleDates.length) * 100)}%` : "0%";
      return row;
    });
    exportToExcel({ rows, sheetName: "Service Grooming", fileName: `service_grooming_${sgroomFrom}_to_${sgroomTo}.xlsx` });
  };

  const toggle = async (staffId, date, field) => {
    const ck = `${staffId}_${date}_${field}`;
    setSaving(prev => ({ ...prev, [ck]: true }));
    const prevData = adminData.serviceGrooming || {};
    const current = prevData[staffId]?.[date] || {};
    const updated = {
      ...prevData,
      [staffId]: { ...(prevData[staffId] || {}), [date]: { ...current, [field]: !current[field] } }
    };
    setAdminData(prev => ({ ...prev, serviceGrooming: updated }));
    try {
      await api.put("/serviceGrooming", updated);
    } catch {
      toast.error("Failed to save grooming check. Please try again.");
      setAdminData(prev => ({ ...prev, serviceGrooming: prevData }));
    } finally {
      setSaving(prev => ({ ...prev, [ck]: false }));
    }
  };

  const saveMemo = async () => {
    const errs = {};
    if (!memo.staffId) errs.staffId = true;
    if (!memo.text.trim()) errs.text = true;
    if (Object.keys(errs).length) { setMemoErrors(errs); return; }
    const memoDate = toLocalISO(new Date());
    const prevData = adminData.serviceGrooming || {};
    const updated = {
      ...prevData,
      memo: {
        ...(prevData.memo || {}),
        [memo.staffId]: { ...(prevData.memo?.[memo.staffId] || {}), [memoDate]: memo.text }
      }
    };
    try {
      await api.put("/serviceGrooming", updated);
      setAdminData(prev => ({ ...prev, serviceGrooming: updated }));
    } catch { toast.error("Failed to save memo. Please try again."); }
    memoModal.close(() => setShowMemo(false)); setMemo({ staffId: "", text: "" }); setMemoErrors({});
  };

  return (
    <div className="inner-page">

      {/* HEADER */}
      <div className="header">
        <div className="header-title-row">
          <PageBack />
          <div className="header-collapse-col">
            <button
              type="button"
              className="header-collapse-btn"
              onClick={() => setHeaderCollapsed(prev => !prev)}
              data-bs-toggle="tooltip" data-bs-placement="top" data-bs-title={headerCollapsed ? "Expand header" : "Collapse header"}
              aria-expanded={!headerCollapsed}
            >
              <CollapseChevron collapsed={headerCollapsed} />
            </button>
          </div>
          <div className="header-title-col">
            <div className="header-title-with-count">
              <h2 className="title">Service Grooming</h2>
              <span className="result-count">{visibleDates.length} day(s) · {visibleStaff.length} staff</span>
            </div>
            <p className="subtitle">Uniform · Shoes · Grooming</p>
          </div>
        </div>
        <div className="header-btn-container">
          <Button3D onClick={exportGrooming}>Export</Button3D>
          <Button3D onClick={() => { setShowMemo(true); memoModal.open(); }}>+ Add Memo</Button3D>
        </div>
      </div>

      {/* FILTER BAR */}
      <CollapseSection collapsed={headerCollapsed}>
        <div className="filter-bar">
          <div className="filter-groups">
            {/* SEARCH WITH DROPDOWN */}
            <div className="sgroom-search-wrap" ref={searchRef}>
              <input
                className="search-input"
                placeholder=" Search staff…"
                value={sgroomSearch}
                onChange={e => { setSgroomSearch(allowTextInput(sgroomSearch, e.target.value, 100, 5)); setSearchOpen(true); }}
                onFocus={() => setSearchOpen(true)}
              />
              {searchOpen && staffStats.length > 0 && (
                <div className="sgroom-search-dropdown">
                  {staffStats
                    .filter(s =>
                      s.name.toLowerCase().includes(sgroomSearch.toLowerCase()) ||
                      (s.role || "").toLowerCase().includes(sgroomSearch.toLowerCase())
                    )
                    .map((s, i) => (
                      <div
                        key={s.id}
                        className="sgroom-search-suggestion"
                        onMouseDown={() => {
                          setSgroomSearch(s.name);
                          setSearchOpen(false);
                        }}
                      >
                        <div className="sgroom-sug-avatar" style={{ background: `hsl(${i * 55 + 200},70%,55%)` }}>
                          {s.name.charAt(0).toUpperCase()}
                        </div>
                        <div className="sgroom-sug-info">
                          <span className="sgroom-sug-name">{s.name}</span>
                          {s.role && <span className="sgroom-sug-role">{s.role}</span>}
                        </div>
                        <div className="sgroom-sug-bar-wrap">
                          <div
                            className="sgroom-sug-bar"
                            style={{
                              width: `${s.pct}%`,
                              background: s.pct >= 80 ? "#16a34a" : s.pct >= 50 ? "#f59e0b" : "#dc2626"
                            }}
                          />
                        </div>
                        <span
                          className="sgroom-sug-pct"
                          style={{ color: s.pct >= 80 ? "#16a34a" : s.pct >= 50 ? "#f59e0b" : "#dc2626" }}
                        >{s.pct}%</span>
                      </div>
                    ))}
                  {staffStats.filter(s =>
                    s.name.toLowerCase().includes(sgroomSearch.toLowerCase()) ||
                    (s.role || "").toLowerCase().includes(sgroomSearch.toLowerCase())
                  ).length === 0 && (
                      <div className="sgroom-search-no-result">No staff found</div>
                    )}
                </div>
              )}
            </div>
            <DateRangeGroup
              from={sgroomFrom}
              to={sgroomTo}
              onChangeFrom={setSgroomFrom}
              onChangeTo={setSgroomTo}
              preset={sgroomPreset}
              onChangePreset={applyPreset}
              presets={[["all", "All"], ["today", "Today"], ["week", "This Week"], ["month", "This Month"], ["lastMonth", "Last Month"]]}
              periodLabel="period"
              max={today}
              toggle={false}
            />
            {(sgroomSearch || sgroomPreset === "custom") && (
              <button className="ae-clear-filter" onClick={() => { setSgroomSearch(""); applyPreset("week"); }}>Clear</button>
            )}
          </div>
        </div>
      </CollapseSection>

      {/* SUMMARY CARDS REMOVED — now shown in search dropdown */}

      {/* TABLE */}
      <div className={`table-wrapper${headerCollapsed ? " header-is-collapsed" : ""}`} ref={containerRef}>
        <table >
          <thead>
            <tr>
              <th className={`sgroom-staff-th${sortConfig.key === "name" ? " sorted" : ""}`} onClick={() => handleSort("name")}>
                <span className="th-content sort-th">
                  <span>Staff</span>
                  <span className="sort-arrow">
                    {sortConfig.key === "name" ? (sortConfig.direction === "asc" ? "▲" : "▼") : ""}
                  </span>
                </span>
              </th>
              {visibleDates.map(d => {
                const dObj = new Date(d); const isToday = d === today;
                return (
                  <th key={d} className={`sgroom-date-th${isToday ? " sgroom-today-th" : ""}`}>
                    <div className="sgroom-date-head">
                      <span className="sgroom-date-num">{dObj.getDate()}</span>
                      <span className="sgroom-date-wd">{WEEKDAY[dObj.getDay()]}</span>
                      {isToday && <span className="sgroom-today-badge">Today</span>}
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {visibleStaff.length === 0 ? (
              <EmptyRow colSpan={visibleDates.length + 1} message="No staff available" />
            ) : (
              <>
                {visibleStaff.slice(0, displayLimit).map((s, si) => (
              <tr key={s.id} className="sgroom-row">
                <td className="sgroom-name-td">
                  <div className="sgroom-name-wrap">
                    <div className="sgroom-avatar" style={{ background: `hsl(${si * 55 + 200},70%,55%)` }}>
                      {s.name.charAt(0)}
                    </div>
                    <div>
                      <span className="sgroom-name">{s.name}</span>
                      {s.role && <span className="sgroom-role">{s.role}</span>}
                    </div>
                  </div>
                </td>
                {visibleDates.map(d => {
                  const entry = adminData.serviceGrooming?.[s.id]?.[d];
                  const isToday = d === today;
                  const allGood = entry?.uniform && entry?.shoes && entry?.groom;
                  const partial = !allGood && (entry?.uniform || entry?.shoes || entry?.groom);

                  if (isToday) {
                    return (
                      <td key={d} className="sgroom-td sgroom-today-td">
                        <div className="sgroom-check-group">
                          {GROOM_FIELDS.map(f => {
                            const ck = `${s.id}_${d}_${f.key}`;
                            return (
                              <label key={f.key} className={`sgroom-check-item${entry?.[f.key] ? " checked" : ""}`}>
                                <input type="checkbox" checked={entry?.[f.key] === true}
                                  disabled={saving[ck]} onChange={() => toggle(s.id, d, f.key)} />
                                <span className="sgroom-check-icon">{f.icon}</span>
                                <span>{f.label}</span>
                              </label>
                            );
                          })}
                        </div>
                      </td>
                    );
                  }
                  return (
                    <td key={d}
                      className={`sgroom-td sgroom-hist-td${allGood ? " sgroom-good" : partial ? " sgroom-partial" : " sgroom-bad"}`}
                      onClick={() => { setSelected({ staff: s.name, date: d, entry }); detailModal.open(); }}>
                      <div className="sgroom-hist-cell">
                        {allGood ? <span className="sgroom-tick good">✔</span>
                          : partial ? <span className="sgroom-tick partial">{Object.values(entry || {}).filter(Boolean).length}/3</span>
                            : <span className="sgroom-tick bad">✖</span>}
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))}
                <InfiniteScrollLoader
                  sentinelRef={sentinelRef}
                  hasMore={hasMore}
                  colSpan={visibleDates.length + 1}
                />
              </>
            )}
          </tbody>
        </table>
        <InfiniteScrollOverlay isLoading={isLoadingMore} />
      </div>

      {/* DETAIL MODAL */}
      {detailModal.shouldRender && (
        <div className={`modal-overlay ${detailModal.overlayClass}`}>
          <div className={`admin-modal ${detailModal.modalClass}`}>
            <div className="admin-modal-header">
              <h3>Grooming Details</h3>
              <Button3D variant="cancel" iconOnly onClick={() => detailModal.close(() => setSelected(null))}><img alt="" src={closeIcon} /></Button3D>
            </div>
            <div className="admin-modal-body">
              <div className="sgroom-detail-info">
                <div className="sgroom-detail-name">{selected.staff}</div>
                <div className="sgroom-detail-date">
                  {new Date(selected.date).toLocaleDateString("en-IN", { weekday: "long" })}, {sharedFmtDate(selected.date)}
                </div>
              </div>
              <div className="sgroom-detail-checks">
                {GROOM_FIELDS.map(f => (
                  <div key={f.key} className={`sgroom-detail-row${selected.entry?.[f.key] ? " pass" : " fail"}`}>
                    <span className="sgroom-detail-icon">{f.icon}</span>
                    <span className="sgroom-detail-label">{f.label}</span>
                    <span className="sgroom-detail-status">{selected.entry?.[f.key] ? "✔ OK" : "✖ Missing"}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MEMO MODAL */}
      {memoModal.shouldRender && (
        <div className={`modal-overlay ${memoModal.overlayClass}`}>
          <div className={`admin-modal ${memoModal.modalClass}`}>
            <div className="admin-modal-header">
              <h3>Add Memo</h3>
              <Button3D variant="cancel" iconOnly onClick={() => { memoModal.close(() => setShowMemo(false)); setMemoErrors({}); }}><img alt="" src={closeIcon} /></Button3D>
            </div>
            <div className="admin-modal-body">
              <div className={`admin-form-group${memoErrors.staffId ? " mat-select-error" : ""}`}>
                <CustomDropdown
                  label="Staff Member"
                  value={memo.staffId}
                  onChange={val => { setMemo({ ...memo, staffId: val }); setMemoErrors(p => ({ ...p, staffId: false })); }}
                  options={adminData.staff.map(s => ({ value: s.id, label: s.name }))}
                  placeholder="Select staff…"
                />
              </div>
              <div className="admin-form-group">
                <div className="mat">
                  <textarea
                    className={`mat-input mat-textarea${memoErrors.text ? " mat-error" : ""}`}
                    placeholder=" "
                    value={memo.text}
                    onChange={e => { setMemo({ ...memo, text: allowTextInput(memo.text, e.target.value, 500, 100000) }); setMemoErrors(p => ({ ...p, text: false })); }}
                    rows={4}
                  />
                  <label className={`mat-label${memoErrors.text ? " mat-label-error" : ""}`}>Memo Note<span className="rf-req">*</span></label>
                  <span className={`mat-bar${memoErrors.text ? " mat-bar-error" : ""}`} />
                </div>
              </div>
            </div>
            <div className="admin-modal-footer">
              <Button3D variant="cancel" onClick={() => { memoModal.close(() => setShowMemo(false)); setMemoErrors({}); }}>Cancel</Button3D>
              <Button3D onClick={saveMemo}>Save Memo</Button3D>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}