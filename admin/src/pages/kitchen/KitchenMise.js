/**
 * KitchenMise.js  —  Dishky Admin Panel
 * Kitchen mise-en-place tracking page
 */

import React, { useMemo } from "react";

import { exportToExcel } from "../../utils/excelUtils";
import api from "../../api";

import { getTodayKey, getTodayFormatted } from "../../App";
import { EmptyRow, sortArray } from "../../App";
import { useToast } from "../../useToast";
import { allowTextInput } from "../../App";
import Button3D from "../../components/Button3D";
import CollapseChevron from "../../components/CollapseChevron";
import CollapseSection from "../../components/CollapseSection";
import { MultiPillGroup } from "../../components/FilterBar";
import { fmtTime as sharedFmtTime } from "../../utils/dateUtils";

import "./KitchenMise.css";

import { usePageState } from "../../utils/pageState";
import PageBack from "../../components/PageBack";

const EMPTY_OBJ = {};
/*
  DATA SHAPE (kitchenMise in db.json):
  {
    "2026-05-19": {
      "Arrangement": { "staff": "Thamu", "verified": false, "time": "" },
      "Floor":       { "staff": "Arun",  "verified": true,  "time": "9:15:00 AM" },
      ...
    }
  }
  Today's entries start with verified:false, time:"" by default.
  Checkbox toggles verified + records time.
*/

const SECTION_META = {
  mise: { label: "Mise en Place", color: "#3b82f6", icon: "" },
  cleaning: { label: "Cleaning", color: "#10b981", icon: "" },
};

export default function KitchenMise({ adminData, setAdminData }) {
  // ── Hooks

  const { toast } = useToast();
  const today = getTodayKey();
  const todayFmt = getTodayFormatted();
  const tasks = adminData.tasks?.kitchen || EMPTY_OBJ;

  const [miseSearch, setMiseSearch] = usePageState("miseSearch", "");
  const [headerCollapsed, setHeaderCollapsed] = usePageState("headerCollapsed", false);
  const [sectionFilters, setSectionFilters] = usePageState("sectionFilters", new Set());
  const toggleSet = (setter, val) =>
    setter(prev => { const next = new Set(prev); next.has(val) ? next.delete(val) : next.add(val); return next; });
  const [sortConfig, setSortConfig] = usePageState("sortConfig", { key: null, direction: "asc" });

  const handleSort = (key) => {
    setSortConfig((prev) =>
      prev.key === key
        ? { key, direction: prev.direction === "asc" ? "desc" : "asc" }
        : { key, direction: "asc" }
    );
  };

  // Use today's mise data; fall back to empty
  const miseDay = adminData.kitchenMise?.[today] || {};

  const sortRows = (items) => {
    if (!sortConfig.key) return items;
    const rows = items.map((task) => ({
      task,
      staff: miseDay[task]?.staff || "",
      time: miseDay[task]?.time || "",
    }));
    return sortArray(rows, sortConfig).map((r) => r.task);
  };

  // ── Derived Values

  const filteredTasks = useMemo(() => {
    const q = miseSearch.toLowerCase();
    const result = {};
    Object.entries(tasks).forEach(([sec, items]) => {
      if (sectionFilters.size > 0 && !sectionFilters.has(sec)) return;

      // ── Helpers

      const filtered = (items || []).filter(t => !q || t.toLowerCase().includes(q));
      if (filtered.length) result[sec] = filtered;
    });
    return result;
  }, [tasks, miseSearch, sectionFilters]);

  // Stats
  const allTasks = Object.values(tasks).flat();
  const verifiedCnt = allTasks.filter(t => miseDay[t]?.verified).length;
  const assignedCnt = allTasks.filter(t => miseDay[t]?.staff).length;

  // ── Export ────────────────────────────────────────────────────
  const exportMise = () => {
    const rows = [];
    Object.entries(filteredTasks).forEach(([sec, items]) => {
      items.forEach(task => {
        const d = miseDay[task];
        rows.push({
          Section: SECTION_META[sec]?.label || sec,
          Task: task,
          Staff: d?.staff || "—",
          Verified: d?.verified ? "✔ Yes" : "✖ No",
          Time: d?.time || "—",
        });
      });
    });
    if (!rows.length) { toast.warning("No mise data to export"); return; }
    exportToExcel({ rows, sheetName: "Kitchen Mise", fileName: `kitchen_mise_${today}.xlsx` });
  };

  // ── Toggle verified ───────────────────────────────────────────
  const toggle = async (task) => {
    const isChecked = miseDay[task]?.verified;
    const prevData = adminData.kitchenMise;
    const updated = {
      ...adminData.kitchenMise,
      [today]: {
        ...miseDay,
        [task]: {
          ...miseDay[task],
          verified: !isChecked,
          time: !isChecked ? sharedFmtTime(`${String(new Date().getHours()).padStart(2, "0")}:${String(new Date().getMinutes()).padStart(2, "0")}`) : ""
        }
      }
    };
    setAdminData(prev => ({ ...prev, kitchenMise: updated }));
    try {
      await api.put("/kitchenMise", updated);
    } catch {
      toast.error("Failed to save. Please try again.");
      setAdminData(prev => ({ ...prev, kitchenMise: prevData }));
    }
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
              <h2 className="title">Kitchen Mise en Place & Cleaning</h2>
              <span className="result-count">{allTasks.length} task(s)</span>
            </div>
            <span className="subtitle">{todayFmt}</span>
          </div>
        </div>
        <div className="header-btn-container">
          <div className="mise-stat-badge mise-stat-assigned">
            <span className="mise-stat-num">{assignedCnt}/{allTasks.length}</span>
            <span className="mise-stat-lbl">Assigned</span>
          </div>
          <div className="mise-stat-badge mise-stat-verified">
            <span className="mise-stat-num">{verifiedCnt}/{allTasks.length}</span>
            <span className="mise-stat-lbl">Verified</span>
          </div>
          <Button3D onClick={exportMise}>Export</Button3D>
        </div>
      </div>

      <CollapseSection collapsed={headerCollapsed}>
        <>
          {/* PROGRESS BAR */}
          <div className="mise-progress-wrap">
            <div
              className="mise-progress-bar"
              style={{ width: allTasks.length ? `${Math.round((verifiedCnt / allTasks.length) * 100)}%` : "0%" }}
            />
          </div>

          {/* FILTER BAR */}
          <div className="filter-bar">
            <div className="filter-groups">
              <input
                className="search-input"
                placeholder=" Search tasks…"
                value={miseSearch}
                onChange={e => setMiseSearch(allowTextInput(miseSearch, e.target.value, 100, 5))}
              />
              <MultiPillGroup
                options={Object.keys(tasks).map(s => [s, SECTION_META[s]?.label || s])}
                value={sectionFilters}
                onToggle={(key) => toggleSet(setSectionFilters, key)}
                label="Section"
              />
              {(miseSearch || sectionFilters.size > 0) && (
                <button className="ae-clear-filter"
                  onClick={() => { setMiseSearch(""); setSectionFilters(new Set()); }}>Clear</button>
              )}
            </div>
          </div>
        </>
      </CollapseSection>

      {/* UNIFIED TABLE */}
      <div className="table-wrapper" >
        <table >
          <thead>
            <tr>
              <th onClick={() => handleSort("task")} className={sortConfig.key === "task" ? "sorted" : ""}>
                <span className="th-content sort-th">
                  <span>Task</span>
                  <span className="sort-arrow">
                    {sortConfig.key === "task" ? (sortConfig.direction === "asc" ? "▲" : "▼") : ""}
                  </span>
                </span>
              </th>
              <th onClick={() => handleSort("staff")} className={sortConfig.key === "staff" ? "sorted" : ""}>
                <span className="th-content sort-th">
                  <span>Staff</span>
                  <span className="sort-arrow">
                    {sortConfig.key === "staff" ? (sortConfig.direction === "asc" ? "▲" : "▼") : ""}
                  </span>
                </span>
              </th>
              <th>Verify</th>
              <th onClick={() => handleSort("time")} className={sortConfig.key === "time" ? "sorted" : ""}>
                <span className="th-content sort-th">
                  <span>Time</span>
                  <span className="sort-arrow">
                    {sortConfig.key === "time" ? (sortConfig.direction === "asc" ? "▲" : "▼") : ""}
                  </span>
                </span>
              </th>
            </tr>
          </thead>
          <tbody>
            {Object.keys(filteredTasks).length === 0 ? (
              <EmptyRow colSpan={4} message="No tasks available" />
            ) : (
              Object.entries(filteredTasks).map(([sec, items]) => (
              <React.Fragment key={sec}>
                <tr className="mise-section-row">
                  <td colSpan="4">
                    <span className="mise-section-icon">{SECTION_META[sec]?.icon}</span>
                    {SECTION_META[sec]?.label || sec.toUpperCase()}
                    <span className="mise-section-row-count">
                      {items.filter(t => miseDay[t]?.verified).length}/{items.length} verified
                    </span>
                  </td>
                </tr>
                {sortRows(items).map(task => {
                  const entry = miseDay[task];
                  const staffAssigned = !!entry?.staff;
                  const isVerified = !!entry?.verified;
                  return (
                    <tr key={task} className={isVerified ? "mise-row-verified" : ""}>
                      <td>
                        <span className={`mise-task-dot ${isVerified ? "dot-verified" : staffAssigned ? "dot-assigned" : ""}`} />
                        {task}
                      </td>
                      <td className={staffAssigned ? "" : "mise-no-staff"}>
                        {entry?.staff || "Not assigned"}
                      </td>
                      <td>
                        <label className="mise-check-label">
                          <input
                            type="checkbox"
                            disabled={!staffAssigned}
                            checked={isVerified}
                            onChange={() => toggle(task)}
                          />
                          <span className={`mise-check-custom ${isVerified ? "checked" : ""} ${!staffAssigned ? "disabled" : ""}`} />
                        </label>
                      </td>
                      <td className="mise-time">{entry?.time || "—"}</td>
                    </tr>
                  );
                })}
              </React.Fragment>
            ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}