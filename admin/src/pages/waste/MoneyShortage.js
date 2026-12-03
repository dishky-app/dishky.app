/**
 * MoneyShortage.js — per-day money shortage taken from the Daily Closing checklists.
 * Part of the "Waste & Shortage" module (next to All Waste and Waste Report).
 *   Cash variance = counted cash − expected cash (negative = short)
 *   Tally diff.   = money collected − POS sales    (negative = short)
 * Click a date to open that closing (/daily-closing/:id). Same page style as All Waste.
 */
import React, { useCallback, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import PageLoader from "../../components/PageLoader";
import api from "../../api";
import { useVenue } from "../../context/VenueContext";
import { useToast } from "../../useToast";
import { EmptyRow, sortArray } from "../../App";
import useInfiniteScroll from "../../components/useInfiniteScroll";
import InfiniteScrollLoader, { InfiniteScrollOverlay } from "../../components/InfiniteScrollLoader";
import Button3D from "../../components/Button3D";
import CollapseChevron from "../../components/CollapseChevron";
import CollapseSection from "../../components/CollapseSection";
import { FilterBar } from "../../components/FilterBar";
import { exportToExcel } from "../../utils/excelUtils";
import { usePageState } from "../../utils/pageState";
import { dateDMY, errText, money, r2 } from "./wasteShared";
import "./WasteManagement.css";

import PageBack from "../../components/PageBack";
const PRESETS = [["all", "All"], ["today", "Today"], ["week", "This Week"], ["month", "This Month"], ["lastMonth", "Last Month"]];
const VIEWS = [["all", "All closings"], ["short", "Shortage only"]];
const n = (v) => Number(v) || 0;
const cashVar = (c) => n(c.cash && c.cash.variance);
const tallyDiff = (c) => n(c.tally && c.tally.difference);

export default function MoneyShortage() {
  const { venueId, venueParam } = useVenue();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [headerCollapsed, setHeaderCollapsed] = usePageState("headerCollapsed", false);
  const [closings, setClosings] = React.useState([]);
  const [state, setState] = React.useState({ loading: true, error: "" });
  const [from, setFrom] = usePageState("from", "");
  const [to, setTo] = usePageState("to", "");
  const [preset, setPreset] = usePageState("preset", "all");
  const [view, setView] = usePageState("view", "short");
  const [sortConfig, setSortConfig] = usePageState("sortConfig", { key: "date", direction: "desc" });

  const load = useCallback(async () => {
    setState({ loading: true, error: "" });
    try {
      const r = await api.get("/closing", { params: { ...venueParam(), from: from || undefined, to: to || undefined } });
      setClosings(Array.isArray(r.data) ? r.data : []);
      setState({ loading: false, error: "" });
    } catch (e) { setState({ loading: false, error: errText(e, "Could not load closings") }); }
  }, [venueParam, from, to]);
  useEffect(() => { load(); }, [load, venueId]);

  const rows = useMemo(() => closings.map((c) => ({
    id: c.id, date: c.date, status: c.status,
    expected: n(c.cash && c.cash.expectedCash), counted: n(c.cash && c.cash.cashInHand),
    cashVariance: cashVar(c), tallyDiff: tallyDiff(c),
    cashShort: Math.max(0, -cashVar(c)), tallyShort: Math.max(0, -tallyDiff(c)),
  })), [closings]);
  const visible = useMemo(() => (view === "short" ? rows.filter((r) => r.cashShort > 0 || r.tallyShort > 0) : rows), [rows, view]);
  const sorted = useMemo(() => sortArray(visible, sortConfig), [visible, sortConfig]);
  const { displayLimit, sentinelRef, containerRef, hasMore, isLoadingMore } = useInfiniteScroll(sorted.length, 30);

  const cashShort = r2(rows.reduce((t, r) => t + r.cashShort, 0));
  const tallyShort = r2(rows.reduce((t, r) => t + r.tallyShort, 0));
  const surplus = r2(rows.reduce((t, r) => t + Math.max(0, r.cashVariance), 0));
  const shortDays = rows.filter((r) => r.cashShort > 0 || r.tallyShort > 0).length;

  const handleSort = (key) => setSortConfig((p) => (p.key === key ? { key, direction: p.direction === "asc" ? "desc" : "asc" } : { key, direction: "asc" }));
  const th = (key, label) => (
    <th onClick={() => handleSort(key)} className={sortConfig.key === key ? "sorted" : ""}>
      <span className="th-content sort-th"><span>{label}</span><span className="sort-arrow">{sortConfig.key === key ? (sortConfig.direction === "asc" ? "▲" : "▼") : ""}</span></span>
    </th>
  );
  const tone = (v) => (v < 0 ? "#dc2626" : v > 0 ? "#16a34a" : undefined);

  const handleExport = () => {
    const ok = exportToExcel({
      rows: sorted.map((r) => ({ Date: r.date, Status: r.status || "", "Expected Cash (₹)": r.expected, "Counted Cash (₹)": r.counted, "Cash Variance (₹)": r.cashVariance, "Tally Difference (₹)": r.tallyDiff })),
      sheetName: "Money Shortage",
      fileName: `money_shortage_${new Date().toISOString().slice(0, 10)}.xlsx`,
    });
    if (!ok) toast.warning("No data to export");
  };

  const filtersOn = !!(from || to || view !== "short");
  const clearFilters = () => { setFrom(""); setTo(""); setPreset("all"); setView("short"); };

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
              <h2 className="title">Money Shortage</h2>
              <span className="result-count">{shortDays} short day{shortDays === 1 ? "" : "s"} of {rows.length} closing{rows.length === 1 ? "" : "s"} · cash {money(cashShort)} · tally {money(tallyShort)} · surplus {money(surplus)}</span>
            </div>
          </div>
        </div>
        <div className="header-btn-container">
          <Button3D onClick={handleExport}>Export</Button3D>
        </div>
      </div>

      <CollapseSection collapsed={headerCollapsed}>
        <FilterBar
          dateRange={{ from, to, onChangeFrom: (v) => { setFrom(v); setPreset(""); if (v && to && v > to) setTo(v); }, onChangeTo: (v) => { setTo(v); setPreset(""); }, preset, onChangePreset: setPreset, presets: PRESETS }}
          groups={[{ label: "Show", options: VIEWS, value: view, onChange: setView }]}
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
              {th("expected", "Expected Cash")}
              {th("counted", "Counted")}
              {th("cashVariance", "Cash Variance")}
              {th("tallyDiff", "Tally Diff.")}
            </tr>
          </thead>
          <tbody>
            {sorted.length === 0 ? (
              state.loading ? <tr><td colSpan={5}><PageLoader page label="Loading closings…" /></td></tr> : <EmptyRow colSpan={5} message={state.error || (view === "short" ? "No money shortage found" : "No closings found")} />
            ) : sorted.slice(0, displayLimit).map((r) => (
              <tr key={r.id || r.date}>
                <td><span className="clickable" onClick={() => r.id && navigate(`/daily-closing/${r.id}`)}>{dateDMY(r.date)}</span>{r.status && r.status !== "submitted" && <span style={{ marginLeft: 6, fontSize: 11, color: "#9ca3af" }}>draft</span>}</td>
                <td>{money(r.expected)}</td>
                <td>{money(r.counted)}</td>
                <td style={{ color: tone(r.cashVariance), fontWeight: 600 }}>{money(r.cashVariance)}</td>
                <td style={{ color: tone(r.tallyDiff), fontWeight: 600 }}>{money(r.tallyDiff)}</td>
              </tr>
            ))}
            <InfiniteScrollLoader sentinelRef={sentinelRef} hasMore={hasMore} colSpan={5} />
          </tbody>
        </table>
        <InfiniteScrollOverlay isLoading={isLoadingMore} />
      </div>
    </div>
  );
}
