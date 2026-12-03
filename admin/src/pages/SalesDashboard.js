/**
 * SalesDashboard.js  —  Dishky Admin Panel
 * Full revenue/sales dashboard — Super Admin roles only
 * (General Manager, Proprietor). Kitchen and Service roles are routed
 * to KitchenReports/ServiceReports instead — see Dashboard.js.
 */

import React, { useContext, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";


import { exportMultiSheet } from "../utils/excelUtils";

import ScheduleSection, { ScheduleExpand } from './DashboardScheduleSection';
import { ChartLoader, DxLoadCtx, useLoadGrace, ChartExpand, ColorDot, ExpandBtn, ExpandCtx, Pill, pickFocus, useExpand } from "./DashboardExpand";
import { useToast } from "../useToast";

import "./Common.css";
import "../Common.css"; // global filter-pill / button look — otherwise it only loads after another page (Orders) has been opened
import "./SalesDashboard.css";
import {
  PieChart, Pie, Cell, Sector,
  BarChart, Bar,
  XAxis, YAxis, Tooltip,
  ResponsiveContainer, LineChart, Line,
  CartesianGrid, Area, LabelList
} from "recharts";
import { format } from "date-fns";
import { CustomDatePicker } from "../components/CustomDatePicker";
import { fmtDate as sharedFmtDateOnly, fmtTime as sharedFmtTime } from "../utils/dateUtils";
import { todayStr, getWeekRange as sharedWeekRange, getMonthRange as sharedMonthRange, getLastMonthRange as sharedLastMonthRange } from "../utils/dateRangeUtils";
import Button3D from "../components/Button3D";
import CollapseChevron from "../components/CollapseChevron";
import CollapseSection from "../components/CollapseSection";
import WorkPlan from "./WorkPlan";
import WasteOverview from "./waste/WasteOverview";
import ShortageOverview from "./waste/ShortageOverview";
import { useTabLiquid } from "../hooks/useTabLiquid";
import { useDashboardData, DxTip, TipBox, ChartTip, SalesSplitTip, profitOf, ClosingCard, OpeningCard, MemosCard, TicketsCard, MemosExpand, TicketsExpand, ClosingExpand, OpeningExpand, ShortageExpand } from "./DashboardInsights";
import "./DashboardInsights.css";
import DashboardChecklist from "./DashboardChecklist";
import PageBack from "../components/PageBack";

import { usePageState } from "../utils/pageState";

const EMPTY_ARR = []; // stable fallback, so `x || EMPTY_ARR` keeps the same identity between renders (hook dependencies)
const COLORS = ["#ff9f43", "#54a0ff", "#FFD700", "#1dd1a1", "#00FFFF", "#e93c3c", "#FFFF00", "#FF8AFF"];
const STAFF_PALETTE = ["#4361ee", "#06d6a0", "#ffd166", "#ef476f", "#7209b7", "#4cc9f0", "#f72585", "#3a0ca3"];

const renderActiveShape = (props) => {
  const { cx, cy, innerRadius, outerRadius, startAngle, endAngle, fill, payload, value } = props;
  return (
    <g>
      <Sector cx={cx} cy={cy} innerRadius={innerRadius - 6} outerRadius={outerRadius + 14} startAngle={startAngle} endAngle={endAngle} fill={fill} style={{ transition: "all 0.45s cubic-bezier(0.4,0,0.2,1)", filter: "drop-shadow(0 10px 20px rgba(0,0,0,0.25))" }} />
      <text x={cx} y={cy - 8} textAnchor="middle" fontSize={14} fontWeight={600} fill="#111">{payload.name}</text>
      <text x={cx} y={cy + 16} textAnchor="middle" fontSize={13} fill="#555">{value}% (₹{payload.amount})</text>
    </g>
  );
};

const SalaryActiveShape = (props) => {
  const { cx, cy, innerRadius, outerRadius, startAngle, endAngle, fill, payload, value } = props;
  return (
    <g>
      <Sector cx={cx} cy={cy} innerRadius={innerRadius - 5} outerRadius={outerRadius + 12} startAngle={startAngle} endAngle={endAngle} fill={fill} style={{ filter: `drop-shadow(0 0 12px ${fill}66)` }} />
      <text x={cx} y={cy - 10} textAnchor="middle" fontSize={13} fontWeight={700} fill="#111">{payload.name}</text>
      <text x={cx} y={cy + 10} textAnchor="middle" fontSize={12} fill="#555">₹{Number(value).toLocaleString("en-IN")}</text>
    </g>
  );
};

const NoChartData = ({ message = "No data available", loading = false }) => loading ? <ChartLoader /> : (
  <div style={{ height: "100%", minHeight: 80, display: "flex", alignItems: "center", justifyContent: "center", color: "#aaa", fontWeight: 500, fontSize: 13 }}>{message}</div>
);


/* ── Revenue Trend (expanded): one point per day (blue, left axis) + one point per month on the month's first date
   (orange, right axis). X axis = day number with the month centred underneath; the year(s) sit in the top-right corner.
   Hover a dot for its details. ── */
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const kfmt = (v) => (v >= 100000 ? `₹${+(v / 100000).toFixed(1)}L` : v >= 1000 ? `₹${+(v / 1000).toFixed(1)}k` : `₹${v}`);

function TrendExpandChart({ rows, months, yearText, inr, share, fmtDay, onPick, hl }) {
  const [hover, setHover] = useState(null); // { kind: "day" | "month", row }
  const n = rows.length;
  const byDate = useMemo(() => new Map(rows.map((r) => [r.date, r])), [rows]);
  const dotR = n <= 120 ? 3.5 : n <= 400 ? 2.5 : 1.8;
  const avgDay = n ? rows.reduce((t, r) => t + r.dailyRevenue, 0) / n : 0;

  const renderTick = ({ x, y, payload }) => {
    const r = byDate.get(payload.value);
    if (!r) return null;
    return (
      <g transform={`translate(${x},${y})`} key={payload.value}>
        {r.showLabel && <text y={14} textAnchor="middle" fontSize={11} fill="#666">{r.dd}</text>}
        {r.first && r.i > 0 && <line y1={2} y2={42} stroke="#d1d5db" strokeDasharray="2 3" />}
        {r.mid && <text y={38} textAnchor="middle" fontSize={12} fontWeight={600} fill="#444" style={{ cursor: "pointer" }} onClick={() => onPick(r.monthKey, `${r.monthLabel} ${r.date.slice(0, 4)}`)}>{r.monthLabel}</text>}
      </g>
    );
  };
  const dayDot = ({ cx, cy, payload, index }) => {
    if (cx == null || cy == null || Number.isNaN(cy)) return <g key={`d${index}`} />;
    const row = byDate.get(payload.date);
    return (
      <g key={`d${index}`} onMouseEnter={() => setHover({ kind: "day", row })} onMouseLeave={() => setHover(null)} onClick={() => row && onPick(row.monthKey, `${row.monthLabel} ${row.date.slice(0, 4)}`, row.date)} style={{ cursor: "pointer" }}>
        <circle cx={cx} cy={cy} r={Math.max(dotR + 4, 7)} fill="transparent" />
        {hl && row && row.date === hl && <circle cx={cx} cy={cy} r={dotR + 5} fill="none" stroke="#54a0ff" strokeWidth={2} />}
        <circle cx={cx} cy={cy} r={dotR} fill={row && row.dailyRevenue ? "#54a0ff" : "#c9d8ee"} stroke="#fff" strokeWidth={1} />
      </g>
    );
  };
  const monthDot = ({ cx, cy, payload, index }) => {
    if (cx == null || cy == null || Number.isNaN(cy) || payload.monthRevenue == null) return <g key={`m${index}`} />;
    const row = byDate.get(payload.date);
    return (
      <g key={`m${index}`} onMouseEnter={() => setHover({ kind: "month", row })} onMouseLeave={() => setHover(null)} onClick={() => row && onPick(row.monthKey, `${row.monthLabel} ${row.date.slice(0, 4)}`)} style={{ cursor: "pointer" }}>
        <circle cx={cx} cy={cy} r={11} fill="transparent" />
        <circle cx={cx} cy={cy} r={6} fill="#ff9f43" stroke="#fff" strokeWidth={2} />
      </g>
    );
  };

  const tip = () => {
    if (!hover || !hover.row) return null;
    const r = hover.row;
    if (hover.kind === "day") {
      return <TipBox title={fmtDay(r.date)} accent="#54a0ff" rows={[
        ["Revenue", inr(r.dailyRevenue)], ["Orders", r.orders], ["Items sold", r.items],
        ["Avg per order", inr(r.orders ? r.dailyRevenue / r.orders : 0)],
        ["Share of range", share(r.dailyRevenue, rows.reduce((t, x) => t + x.dailyRevenue, 0))],
        ["Vs daily average", avgDay ? `${r.dailyRevenue >= avgDay ? "+" : "−"}${Math.round((Math.abs(r.dailyRevenue - avgDay) / avgDay) * 100)}%` : "—", r.dailyRevenue >= avgDay ? "good" : "bad"],
      ]} />;
    }
    const m = months.find((x) => x.key === r.monthKey);
    if (!m) return null;
    return <TipBox title={`${m.label} ${m.year} · month total`} accent="#ff9f43" subtitle={`${m.daysInRange} day${m.daysInRange === 1 ? "" : "s"} in the selected range`} rows={[
      ["Revenue", inr(m.revenue)], ["Orders", m.orders], ["Items sold", m.items],
      ["Days with sales", `${m.daysWithSales} of ${m.daysInRange}`],
      ["Avg per day", inr(m.daysInRange ? m.revenue / m.daysInRange : 0)],
      ["Best day", m.best ? `${fmtDay(m.best.date)} · ${inr(m.best.dailyRevenue)}` : "—"],
      ["Share of range", share(m.revenue, months.reduce((t, x) => t + x.revenue, 0))],
    ]} />;
  };

  return (
    <div className="dx-trend">
      <span className="dx-year-badge">{yearText}</span>
      <ResponsiveContainer debounce={200} width="100%" height="100%">
        <LineChart data={rows} margin={{ top: 30, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="#e3e3e3" />
          <XAxis dataKey="date" interval={0} height={48} tickLine={false} axisLine={{ stroke: "#e5e7eb" }} tick={renderTick} padding={{ left: 10, right: 10 }} />
          <YAxis yAxisId="d" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: "#54a0ff" }} tickFormatter={kfmt} width={52} />
          <YAxis yAxisId="m" orientation="right" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: "#ff9f43" }} tickFormatter={kfmt} width={52} />
          <Line yAxisId="d" type="linear" dataKey="dailyRevenue" stroke="#54a0ff" strokeWidth={2} dot={dayDot} activeDot={false} isAnimationActive animationDuration={700} />
          <Line yAxisId="m" type="linear" dataKey="monthRevenue" stroke="#ff9f43" strokeWidth={2} strokeDasharray="5 4" connectNulls dot={monthDot} activeDot={false} isAnimationActive animationDuration={700} />
        </LineChart>
      </ResponsiveContainer>
      {hover && <ChartTip active>{tip()}</ChartTip>}
    </div>
  );
}

/** One of the three stock groups (low / medium / healthy) as its own bar chart. */
function StockGroupChart({ title, hint, color, rows, tooltip }) {
  return (
    <div className="dx-stock-group">
      <div className="dx-stock-group-head"><i style={{ background: color }} /><b>{title}</b><span>{hint}</span><em>{rows.length}</em></div>
      <div className="dx-stock-group-body">
        {rows.length === 0 ? <NoChartData message="None" /> : (
          <div className="dx-stock-chart">
            <div className="dx-stock-bars">
              <div className="dx-stock-bars-in" style={{ height: Math.max(rows.length * 30 + 12, 60) }}>
              <ResponsiveContainer debounce={200} width="100%" height="100%">
                <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 40, left: 0, bottom: 4 }} barCategoryGap={6}>
                  <CartesianGrid horizontal={false} stroke="#f0f1f3" />
                  <XAxis type="number" domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} hide />
                  <YAxis dataKey="name" type="category" width={110} axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: "#111" }} interval={0} />
                  <Tooltip content={tooltip} wrapperStyle={{ zIndex: 50, outline: "none" }} allowEscapeViewBox={{ x: true, y: true }} cursor={{ fill: "rgba(0,0,0,0.04)" }} />
                  <Bar dataKey="percent" fill={color} barSize={12} radius={[0, 5, 5, 0]} minPointSize={2} isAnimationActive animationDuration={600}>
                    <LabelList dataKey="percent" position="right" formatter={(v) => `${v}%`} style={{ fontSize: 11, fill: "#555" }} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
              </div>
            </div>
            <div className="dx-stock-axis" aria-hidden="true">
              {[0, 25, 50, 75, 100].map((t) => <span key={t} style={{ left: `${t}%` }}>{t}%</span>)}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* Revenue Trend expand: three months at a time with previous / next navigation. */
function TrendExpand({ revenueTrendData, fromDate, toDate, rangeLabel, totalSales, totalOrders, inr, share }) {
  const [page, setPage] = useState(null); // null = newest window
  const { focus, setFocus } = useContext(ExpandCtx); // a clicked month (id = "yyyy-MM") shows just that month
  // every date of the selected range gets a row (zero-sales days too), so each day has its own point
  const sales = new Map(revenueTrendData.map((d) => [d.date, d]));
  const full = [];
  const MAX_DAYS = 800;
  const cur = new Date(`${fromDate}T00:00:00`); const end = new Date(`${toDate}T00:00:00`);
  for (let i = 0; cur <= end && i < MAX_DAYS; i += 1, cur.setDate(cur.getDate() + 1)) {
    const date = format(cur, "yyyy-MM-dd");
    const d = sales.get(date);
    full.push({ date, dailyRevenue: d ? d.dailyRevenue : 0, orders: d ? d.orders : 0, items: d ? d.items : 0 });
  }
  const monthsMap = new Map();
  full.forEach((r, i) => {
    const key = r.date.slice(0, 7);
    let m = monthsMap.get(key);
    if (!m) { m = { key, year: key.slice(0, 4), label: MON[Number(key.slice(5, 7)) - 1], revenue: 0, orders: 0, items: 0, daysInRange: 0, daysWithSales: 0, best: null, idx: [] }; monthsMap.set(key, m); }
    m.revenue += r.dailyRevenue; m.orders += r.orders; m.items += r.items; m.daysInRange += 1; m.idx.push(i);
    if (r.dailyRevenue > 0) { m.daysWithSales += 1; if (!m.best || r.dailyRevenue > m.best.dailyRevenue) m.best = r; }
  });
  const allMonths = [...monthsMap.values()];
  // three-month pages, counted from the end so the newest page is always the full one
  const PAGE = 3;
  const pages = Math.max(1, Math.ceil(allMonths.length / PAGE));
  const pg = Math.min(page == null ? pages - 1 : page, pages - 1);
  const endIdx = allMonths.length - (pages - 1 - pg) * PAGE;
  const fm = focus ? allMonths.find((m) => m.key === focus.id) : null;
  const months = fm ? [fm] : allMonths.slice(Math.max(0, endIdx - PAGE), endIdx);
  const keep = new Set(months.map((m) => m.key));
  const winFull = full.filter((r) => keep.has(r.date.slice(0, 7)));
  monthsMap.forEach((m) => { m.idx = []; });
  winFull.forEach((r, i) => { monthsMap.get(r.date.slice(0, 7)).idx.push(i); });
  const step = winFull.length <= 31 ? 1 : winFull.length <= 62 ? 2 : 3;
  const rows0 = winFull.map((r, i) => {
    const m = monthsMap.get(r.date.slice(0, 7));
    const first = m.idx[0] === i, dd = r.date.slice(8, 10);
    const toNext = m.idx[m.idx.length - 1] - i + 1; // days left in this month's span, including this one
    const showLabel = first || (i % step === 0 && (step === 1 || toNext >= step));
    return { ...r, i, dd, first, showLabel, mid: m.idx[Math.floor((m.idx.length - 1) / 2)] === i, monthKey: m.key, monthLabel: m.label, monthRevenue: first ? m.revenue : null };
  });
  // no two day-number labels closer than 2 columns (when thinned): drop the non-first-of-month one, e.g. "31" right before "01"
  const minGap = step === 1 ? 1 : 2;
  const rows = rows0.map((r) => ({ ...r }));
  let last = -99;
  rows.forEach((r, i) => {
    if (!r.showLabel) return;
    if (i - last >= minGap) { last = i; return; }
    if (!r.first) r.showLabel = false;
    else if (!rows[last].first) { rows[last].showLabel = false; last = i; }
    else r.showLabel = false;
  });
  const fy = winFull.length ? winFull[0].date.slice(0, 4) : fromDate.slice(0, 4), ty = winFull.length ? winFull[winFull.length - 1].date.slice(0, 4) : toDate.slice(0, 4);
  const yearText = fy === ty ? fy : `${fy}-${ty}`;
  const winTotal = rows.reduce((t, r) => t + r.dailyRevenue, 0);
  const winOrders = rows.reduce((t, r) => t + r.orders, 0);
  const withSales = rows.filter((d) => d.dailyRevenue > 0);
  const peak = withSales.reduce((b, d) => (!b || d.dailyRevenue > b.dailyRevenue ? d : b), null);
  const low = withSales.reduce((b, d) => (!b || d.dailyRevenue < b.dailyRevenue ? d : b), null);
  const monthTotal = (r) => (monthsMap.get(r.monthKey) || {}).revenue || 0;
  return (
    <ChartExpand title="Revenue Trend" subtitle={`${rangeLabel} · showing ${months.map((m) => `${m.label} ${m.year}`).join(", ")}`} legend={[["Daily revenue (a point for every day)", "#54a0ff"], ["Month total (one point on the first date of each month · right axis)", "#ff9f43"]]}
      stats={[["Revenue (shown months)", inr(winTotal)], ["Range total", inr(totalSales)], ["Days in range", rows.length], ["Days with sales", withSales.length], ["Avg per day", inr(rows.length ? winTotal / rows.length : 0)], ["Peak day", peak ? `${sharedFmtDateOnly(peak.date)} · ${inr(peak.dailyRevenue)}` : "—"], ["Lowest sales day", low ? `${sharedFmtDateOnly(low.date)} · ${inr(low.dailyRevenue)}` : "—"], ["Orders (shown months)", winOrders], ["Avg order value", inr(winOrders ? winTotal / winOrders : 0)]]}
      columns={[
        { label: "Date", render: (r) => sharedFmtDateOnly(r.date) },
        { label: "Revenue", num: true, render: (r) => inr(r.dailyRevenue) },
        { label: "Orders", num: true, render: (r) => r.orders },
        { label: "Items sold", num: true, render: (r) => r.items },
        { label: "Avg per order", num: true, render: (r) => inr(r.orders ? r.dailyRevenue / r.orders : 0) },
        { label: "Share of shown months", num: true, render: (r) => share(r.dailyRevenue, winTotal) },
        { label: "Month total (in range)", num: true, render: (r) => inr(monthTotal(r)) },
      ]} rows={rows}>
      {rows.length === 0 ? <NoChartData message="No revenue data for selected period" /> : (
  <div className="dx-trend-wrap">
  {!fm && <div className="dx-trend-nav">
    <button type="button" className="dx-trend-btn" disabled={pg <= 0} onClick={() => setPage(pg - 1)} aria-label="Previous three months">‹ Previous</button>
    <span>{months.map((m) => `${m.label} ${m.year}`).join(" · ")}<em>{pg + 1} / {pages}</em></span>
    <button type="button" className="dx-trend-btn" disabled={pg >= pages - 1} onClick={() => setPage(pg + 1)} aria-label="Next three months">Next ›</button>
  </div>}
        <TrendExpandChart rows={rows} months={months} yearText={yearText} inr={inr} share={share} fmtDay={sharedFmtDateOnly} hl={focus && focus.date} onPick={(id, label, date) => setFocus({ id, label, date })} />
  </div>
      )}
    </ChartExpand>
  );
}

const SalesDashboard = ({ adminData, setAdminData, orders = [] }) => {
  // ── Hooks

  const navigate = useNavigate();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = usePageState("activeTab", "sales");
  const { containerRef: tabPillsRef, thumbStyle: tabThumbStyle } = useTabLiquid(activeTab);
  const [headerCollapsed, setHeaderCollapsed] = usePageState("headerCollapsed", false);
  // Which chart is open in the expanded view: null | "category" | "trend" | "stock" | "attendance" | "salary" | "grooming"
  const ex = useExpand();
  const expanded = ex.expanded;
  useEffect(() => { ex.reset(); }, [activeTab]); // eslint-disable-line react-hooks/exhaustive-deps

  const ingredients = adminData.ingredients || EMPTY_ARR;
  const staff = adminData.staff || EMPTY_ARR;
  const [activeIndex, setActiveIndex] = useState(null);
  const [activeSalIdx, setActiveSalIdx] = useState(null);
  const today = todayStr();
  const [fromDate, setFromDate] = usePageState("fromDate", today);
  const [toDate, setToDate] = usePageState("toDate", today);
  const [modeFilters, setModeFilters] = usePageState("modeFilters", new Set());
  const [statusFilters, setStatusFilters] = usePageState("statusFilters", new Set());

  // ── Handlers

  const toggleFilter = (setter, val) => setter(prev => { const n = new Set(prev); n.has(val) ? n.delete(val) : n.add(val); return n; });
  const [datePreset, setDatePreset] = usePageState("datePreset", "today");
  // The Staff tab shows THIS MONTH until the user picks a range on the Sales filters, then it follows that range.
  const [, setRangeTouched] = useState(false);

  const applyPreset = React.useCallback((preset) => {
    if (preset === "all") {
      setFromDate("2000-01-01"); setToDate(today);
    } else if (preset === "today") {
      setFromDate(today); setToDate(today);
    } else if (preset === "weekly") {
      // Monday of the current week → today, via the shared dateRangeUtils
      // convention (matches every other page's "This Week" filter).
      const [mon, sun] = sharedWeekRange();
      setFromDate(mon); setToDate(sun);
    } else if (preset === "monthly") {
      const [first] = sharedMonthRange();
      setFromDate(first); setToDate(today);
    } else if (preset === "lastMonth") {
      const [first, last] = sharedLastMonthRange();
      setFromDate(first); setToDate(last);
    }
    setDatePreset(preset);
    setRangeTouched(true);
  }, [today, setDatePreset, setFromDate, setToDate]);

  // ── Helpers

  const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
  const roundTo = (v, d = 2) => Math.round((Number(v) + Number.EPSILON) * 10 ** d) / 10 ** d;
  const resolveQty = (item) => Number(item.qty ?? item.quantity ?? 0);
  const resolveUnitPrice = (item) => item.price != null ? Number(item.price) : resolveQty(item) > 0 ? Number(item.totalPrice || 0) / resolveQty(item) : 0;
  const resolveRevenue = (item) => Number(item.totalPrice ?? resolveUnitPrice(item) * resolveQty(item));

  const baseFilteredOrders = useMemo(() => {
    const from = new Date(fromDate); from.setHours(0, 0, 0, 0);
    const to = new Date(toDate); to.setHours(23, 59, 59, 999);
    return orders.filter(o => { const d = new Date(o.date); return d >= from && d <= to; });
  }, [orders, fromDate, toDate]);

  const modeFilteredOrders = useMemo(() => modeFilters.size === 0 ? baseFilteredOrders : baseFilteredOrders.filter(o => modeFilters.has((o.mode || "take away").toLowerCase())), [baseFilteredOrders, modeFilters]);
  const statusFilteredOrders = useMemo(() => statusFilters.size === 0 ? baseFilteredOrders : baseFilteredOrders.filter(o => statusFilters.has(o.status?.toLowerCase())), [baseFilteredOrders, statusFilters]);

  const itemStats = useMemo(() => {
    const stats = { total: 0, placed: 0, preparing: 0, servicePickup: 0, completed: 0 };
    const source = modeFilters.size > 0 ? modeFilteredOrders : statusFilters.size > 0 ? statusFilteredOrders : baseFilteredOrders;
    source.forEach(o => { o.items.forEach(i => { const qty = Number(i.quantity ?? 0); const s = i.status?.toLowerCase(); stats.total += qty; if (s === "placed") stats.placed += qty; else if (s === "preparing") stats.preparing += qty; else if (s === "service pickup") stats.servicePickup += qty; else if (s === "completed") stats.completed += qty; }); });
    return stats;
  }, [baseFilteredOrders, modeFilteredOrders, statusFilteredOrders, modeFilters, statusFilters]);

  const orderModeStats = useMemo(() => { let dineIn = 0, takeaway = 0; baseFilteredOrders.forEach(o => { const m = (o.mode || "").toLowerCase(); if (m === "dine in") dineIn++; else takeaway++; }); return { dineIn, takeaway }; }, [baseFilteredOrders]);
  // sales / items / orders per order mode — for the hover details on the header KPIs
  const modeDetail = useMemo(() => {
    const m = { "dine in": { orders: 0, sales: 0, items: 0 }, "take away": { orders: 0, sales: 0, items: 0 } };
    baseFilteredOrders.forEach(o => {
      const k = (o.mode || "").toLowerCase() === "dine in" ? "dine in" : "take away";
      m[k].orders += 1;
      o.items.forEach(i => { m[k].sales += resolveRevenue(i); m[k].items += Number(i.quantity ?? 0); });
    });
    return m;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [baseFilteredOrders]);
  const totalSales = baseFilteredOrders.reduce((sum, o) => sum + o.items.reduce((s, i) => s + resolveRevenue(i), 0), 0);
  const totalOrders = baseFilteredOrders.length;
  const dx = useDashboardData(fromDate, toDate);
  // chart loaders: show a spinner until the data feeding a chart has arrived (a short grace period, so a really empty chart still says so)
  const loadSales = useLoadGrace(orders.length > 0);
  const loadStock = useLoadGrace(ingredients.length > 0);
  const loadStaff = useLoadGrace(staff.length > 0);
  const profit = profitOf(totalSales, dx.cost);


  const categorySales = useMemo(() => {
    const map = {}, itemsMap = {}, ordersMap = {}; let grand = 0;
    baseFilteredOrders.forEach(o => { const seen = new Set(); o.items.forEach(i => { const a = resolveRevenue(i); if (!a) return; grand += a; map[i.categoryId] = (map[i.categoryId] || 0) + a; itemsMap[i.categoryId] = (itemsMap[i.categoryId] || 0) + resolveQty(i); if (!seen.has(i.categoryId)) { seen.add(i.categoryId); ordersMap[i.categoryId] = (ordersMap[i.categoryId] || 0) + 1; } }); });
    if (!grand) return [];
    return Object.entries(map).sort((a, b) => b[1] - a[1]).map(([id, v]) => {
      let label = id;
      for (const c of adminData.categories) { if (c.id === id) { label = c.name; break; } const s = (c.subCategories || []).find(s => s.id === id); if (s) { label = s.name; break; } }
      return { name: label, value: Number(((v / grand) * 100).toFixed(1)), amount: roundTo(v, 2), items: itemsMap[id] || 0, orders: ordersMap[id] || 0 };
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [baseFilteredOrders, adminData.categories]);

  // Stock figures come from several writers (Ingredients form, Stocks page, the inventory ledger projection), so
  // values may be strings, null or missing. Parse defensively, and when no max is set show the real kg figure
  // with a neutral bar instead of a misleading 0 / 0%.
  const stockData = useMemo(() => ingredients.map(ing => {
    const rem = roundTo(Math.max(0, num(ing.stockRemaining)), 2);
    const mx = roundTo(Math.max(0, num(ing.stockMax)), 2);
    const hasMax = mx > 0;
    const pct = hasMax ? Math.min(100, Math.round((rem / mx) * 100)) : (rem > 0 ? 100 : 0);
    return { name: ing.name, stock: rem, stockMax: mx, hasMax, percent: pct, unit: ing.unit || ing.stockUnit || "kg" };
  }).sort((a, b) => (a.hasMax === b.hasMax ? a.percent - b.percent : a.hasMax ? -1 : 1)), [ingredients]);
  const getStockColor = (v, hasMax = true) => !hasMax ? "#9ca3af" : v >= 60 ? "#1dd1a1" : v >= 35 ? "#ff9f43" : "#ee5253";
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const dailyRevenue = useMemo(() => { const map = {}, cnt = {}, itm = {}; baseFilteredOrders.forEach(o => { cnt[o.date] = (cnt[o.date] || 0) + 1; o.items.forEach(i => { map[o.date] = (map[o.date] || 0) + resolveRevenue(i); itm[o.date] = (itm[o.date] || 0) + resolveQty(i); }); }); return Object.entries(map).sort(([a], [b]) => new Date(a) - new Date(b)).map(([date, revenue]) => ({ date, revenue, orders: cnt[date] || 0, items: itm[date] || 0 })); }, [baseFilteredOrders]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const monthlyRevenue = useMemo(() => { const map = {}; baseFilteredOrders.forEach(o => { const month = format(new Date(o.date), "yyyy-MM"); o.items.forEach(i => { map[month] = (map[month] || 0) + resolveRevenue(i); }); }); return Object.entries(map).sort(([a], [b]) => new Date(a) - new Date(b)).map(([month, revenue]) => ({ month, revenue })); }, [baseFilteredOrders]);
  const revenueTrendData = useMemo(() => dailyRevenue.map(d => { const mk = d.date.slice(0, 7); const md = monthlyRevenue.find(m => m.month === mk); return { date: d.date, dailyRevenue: d.revenue, monthlyRevenue: md ? md.revenue : 0, orders: d.orders, items: d.items }; }), [dailyRevenue, monthlyRevenue]);

  // Staff analytics follow the From / To filter: attendance by day, grooming by day, and the salary ledger
  // (advance / deduction) by the months the range touches.
  const staffFrom = sharedMonthRange()[0]; // attendance, salary and the expanded grooming view always show this month
  const staffTo = today;
  const staffStats = useMemo(() => staff.map(s => {
    const inRange = (d) => { const k = String(d || "").slice(0, 10); return k >= staffFrom && k <= staffTo; };
    const att = (s.attendance || []).filter(a => inRange(a.date));
    const present = att.filter(a => a.status === "present").length;
    const leave = att.filter(a => a.status === "leave").length;
    const absent = att.filter(a => a.status === "absent").length;
    const salary = Number(s.salary) || 0;
    const fromMonth = staffFrom.slice(0, 7), toMonth = staffTo.slice(0, 7);
    const ledger = (s.remainingSalary || []).filter(r => r.month && r.month >= fromMonth && r.month <= toMonth);
    const advance = ledger.reduce((sum, r) => sum + Number(r.advance || 0), 0);
    const deduction = ledger.reduce((sum, r) => sum + Number(r.deduction || 0) + Number(r.penalty || 0), 0);
    const inRangeEntries = (obj = {}) => Object.entries(obj).filter(([d, v]) => typeof v === "object" && v !== null && inRange(d)).map(([, v]) => v);
    const kEntries = inRangeEntries(adminData.grooming?.[s.id]);
    const sEntries = inRangeEntries(adminData.serviceGrooming?.[s.id]);
    const kTotal = kEntries.length, sTotal = sEntries.length;
    const kPassed = kEntries.filter(d => d.uniform && d.shoes && d.groom).length;
    const sPassed = sEntries.filter(d => d.uniform && d.shoes && d.groom).length;
    const groomTotal = Math.max(kTotal, sTotal, 1);
    const groomPassed = kTotal >= sTotal ? kPassed : sPassed;
    const groomPct = Math.min(100, Math.round((groomPassed / groomTotal) * 100));
    // today only (the grooming card on the dashboard)
    const tK = Object.entries(adminData.grooming?.[s.id] || {}).filter(([d, v]) => typeof v === "object" && v !== null && String(d).slice(0, 10) === today).map(([, v]) => v);
    const tS = Object.entries(adminData.serviceGrooming?.[s.id] || {}).filter(([d, v]) => typeof v === "object" && v !== null && String(d).slice(0, 10) === today).map(([, v]) => v);
    const tTotal = Math.max(tK.length, tS.length);
    const tPassed = tK.length >= tS.length ? tK.filter(d => d.uniform && d.shoes && d.groom).length : tS.filter(d => d.uniform && d.shoes && d.groom).length;
    const todayPct = tTotal > 0 ? Math.round((tPassed / tTotal) * 100) : 0;
    const totalTracked = present + leave + absent;
    const attPct = totalTracked > 0 ? Math.round((present / totalTracked) * 100) : 0;
    return { id: s.id, name: s.name, role: s.role || "Staff", workType: s.workType === "full-time" ? "Full-time" : "Part-time", salary, advance, deduction, net: salary - advance - deduction, present, leave, absent, tracked: totalTracked, attPct, groomPct, groomPassed, groomTotal: kTotal >= sTotal ? kTotal : sTotal, todayPct, todayPassed: tPassed, todayTotal: tTotal };
  }), [staff, adminData.grooming, adminData.serviceGrooming, staffFrom, staffTo, today]);

  const staffSummary = useMemo(() => ({
    total: staff.length,
    fullTime: staff.filter(s => s.workType === "full-time").length,
    partTime: staff.filter(s => s.workType !== "full-time").length,
    totalSalaryBill: staffStats.reduce((s, x) => s + x.salary, 0),
    totalAdvance: staffStats.reduce((s, x) => s + x.advance, 0),
    avgAttendance: staffStats.length > 0 ? Math.round(staffStats.reduce((s, x) => s + x.attPct, 0) / staffStats.length) : 0,
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [staffStats]);

  const attendanceBarData = staffStats.map(s => ({ name: s.name.split(" ")[0], fullName: s.name, role: s.role, present: s.present, leave: s.leave, absent: s.absent, tracked: s.tracked, pct: s.attPct }));
  const salaryPieData = staffStats.map((s, i) => ({ name: s.name.split(" ")[0], fullName: s.name, value: s.salary, color: STAFF_PALETTE[i % STAFF_PALETTE.length], role: s.role, workType: s.workType, advance: s.advance, deduction: s.deduction, net: s.net }));
  const groomMonthData = staffStats.map((s, i) => ({ name: s.name.split(" ")[0], fullName: s.name, role: s.role, value: s.groomPct, passed: s.groomPassed, total: s.groomTotal, color: STAFF_PALETTE[i % STAFF_PALETTE.length] }));
  const groomBarData = staffStats.map((s, i) => ({ name: s.name.split(" ")[0], fullName: s.name, role: s.role, value: s.todayPct, passed: s.todayPassed, total: s.todayTotal, color: STAFF_PALETTE[i % STAFF_PALETTE.length] }));

  const inr = (v) => `₹${Number(v || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
  const share = (n, t) => (t > 0 ? `${Math.round((n / t) * 1000) / 10}%` : "0%");
  const rangeLabel = fromDate === toDate ? sharedFmtDateOnly(fromDate) : `${sharedFmtDateOnly(fromDate)} – ${sharedFmtDateOnly(toDate)}`;
  const staffRangeLabel = staffFrom === staffTo ? sharedFmtDateOnly(staffFrom) : `${sharedFmtDateOnly(staffFrom)} – ${sharedFmtDateOnly(staffTo)}`;
  const avgOrder = totalOrders > 0 ? totalSales / totalOrders : 0;

  const TrendTooltip = ({ active, payload, label }) => {
    if (!active || !payload?.length) return null;
    const d = payload[0].payload;
    return (
      <ChartTip active><TipBox title={sharedFmtDateOnly(label)} accent="#54a0ff" rows={[
        ["Revenue", inr(d.dailyRevenue)], ["Orders", d.orders], ["Items sold", d.items],
        ["Avg per order", inr(d.orders ? d.dailyRevenue / d.orders : 0)],
        ["Share of range", share(d.dailyRevenue, totalSales)],
        ["Month total (in range)", inr(d.monthlyRevenue)],
      ]} /></ChartTip>
    );
  };
  const StockTooltip = ({ active, payload }) => {
    if (!active || !payload?.length) return null;
    const { name, stock, stockMax, hasMax, percent, unit } = payload[0].payload;
    const color = getStockColor(percent, hasMax);
    const state = !hasMax ? "Max not set" : stock <= 0 ? "Out of stock" : percent < 35 ? "Low" : percent < 60 ? "Medium" : "Healthy";
    return (
      <ChartTip active><TipBox title={name} accent={color} rows={[
        ["Remaining", `${roundTo(stock, 2)} ${unit}`],
        ["Capacity", hasMax ? `${roundTo(stockMax, 2)} ${unit}` : "—"],
        ["Filled", hasMax ? `${percent}%` : "—"],
        ["Status", state, state === "Healthy" ? "good" : state === "Low" || state === "Out of stock" ? "bad" : undefined],
      ]} foot={hasMax ? `${roundTo(Math.max(0, stockMax - stock), 2)} ${unit} to refill` : "Set a max on the Ingredients page"} /></ChartTip>
    );
  };
  const pieRows = (d) => [["Share of sales", `${d.value}%`], ["Sales", inr(d.amount)], ["Items sold", d.items], ["Orders", d.orders], ["Avg per order", inr(d.orders ? d.amount / d.orders : 0)]];
  const PieTooltip = ({ active, payload }) => {
    if (!active || !payload?.length) return null;
    const d = payload[0].payload;
    return <ChartTip active><TipBox title={d.name} accent={payload[0].payload.fill || payload[0].color} rows={pieRows(d)} foot="Click to expand this category" /></ChartTip>;
  };
  const SalaryTooltip = ({ active, payload }) => {
    if (!active || !payload?.length) return null;
    const d = payload[0].payload;
    return <ChartTip active><TipBox title={d.name} subtitle={`${d.role || "Staff"} · ${d.workType}`} accent={d.color} rows={salaryRows(d)} /></ChartTip>;
  };
  const salaryRows = (d) => [["Monthly salary", inr(d.value)], ["Share of bill", share(d.value, staffSummary.totalSalaryBill)], ["Advance (range)", inr(d.advance)], ["Deductions (range)", inr(d.deduction)], ["Net payable", inr(d.net), d.net < 0 ? "bad" : undefined]];
  const attRows = (s) => [["Present", `${s.present} day${s.present === 1 ? "" : "s"}`, "good"], ["Leave", `${s.leave} day${s.leave === 1 ? "" : "s"}`], ["Absent", `${s.absent} day${s.absent === 1 ? "" : "s"}`, s.absent ? "bad" : undefined], ["Days recorded", s.tracked], ["Attendance", `${s.pct}%`]];
  const modeTip = (key, title) => {
    const m = modeDetail[key];
    return (<><div className="dx-tip-title">{title}</div>
      <div className="dx-tip-row"><span>Orders</span><b>{m.orders} ({share(m.orders, totalOrders)})</b></div>
      <div className="dx-tip-row"><span>Sales</span><b>{inr(m.sales)} ({share(m.sales, totalSales)})</b></div>
      <div className="dx-tip-row"><span>Items</span><b>{m.items}</b></div>
      <div className="dx-tip-row"><span>Avg per order</span><b>{inr(m.orders ? m.sales / m.orders : 0)}</b></div>
      <div className="dx-tip-foot">{rangeLabel} · click to filter, double-click to open Orders</div></>);
  };
  const statusTip = (title, n) => (
    <><div className="dx-tip-title">{title} items</div>
      <div className="dx-tip-row"><span>Items</span><b>{n}</b></div>
      <div className="dx-tip-row"><span>Share of all items</span><b>{share(n, itemStats.total)}</b></div>
      <div className="dx-tip-row"><span>Orders in range</span><b>{totalOrders}</b></div>
      <div className="dx-tip-foot">{rangeLabel} · click to open Orders</div></>
  );

  // ── Expanded chart view (one per chart card) ──
  const tone3 = (v) => (v >= 75 ? "#1dd1a1" : v >= 50 ? "#ff9f43" : "#ee5253");
  const renderExpanded = () => {
    if (expanded === "category") {
      const all = categorySales.map((c, i) => ({ ...c, color: COLORS[i % COLORS.length] }));
      const rows = pickFocus(all, ex.focus, (r) => r.name);
      const items = all.reduce((t, c) => t + c.items, 0);
      const top = all[0], least = all.length > 1 ? all[all.length - 1] : null; // categorySales is sorted by sales, high → low
      const sub = (c) => (c ? `${inr(c.amount)} · ${c.items} item${c.items === 1 ? "" : "s"} · ${c.value}% of sales` : undefined);
      return (
        <ChartExpand title="Category-wise Sales (%)" subtitle={rangeLabel} focusAction={ex.focus ? { label: "Open these orders", onClick: () => navigate("/orders", { state: { category: ex.focus.id, fromDate, toDate } }) } : null}
          stats={[
            ["Top sold category", top ? top.name : "—", "good", sub(top)],
            ["Least sold category", least ? least.name : top ? "Only one category" : "—", least ? "bad" : undefined, sub(least)],
            ["Total sales", inr(totalSales)], ["Total orders", totalOrders], ["Items sold", items], ["Categories", all.length],
          ]}
          columns={[
            { label: "Category", render: (r) => <ColorDot color={r.color}>{r.name}{top && r.name === top.name && <Pill color="#16a34a">Top</Pill>}{least && r.name === least.name && <Pill color="#dc2626">Least</Pill>}</ColorDot> },
            { label: "Share", num: true, render: (r) => `${r.value}%` },
            { label: "Sales", num: true, render: (r) => inr(r.amount) },
            { label: "Items sold", num: true, render: (r) => r.items },
            { label: "Orders", num: true, render: (r) => r.orders },
            { label: "Avg per order", num: true, render: (r) => inr(r.orders ? r.amount / r.orders : 0) },
          ]} rows={rows}>
          {rows.length === 0 ? <NoChartData message="No category sales data" loading={loadSales} /> : (
            <ResponsiveContainer debounce={200} width="100%" height="100%">
              <PieChart>
                <Pie data={rows} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius="46%" outerRadius="86%" paddingAngle={1} stroke="#fff" label={({ name, value }) => (value >= 4 ? `${name} ${value}%` : "")} labelLine={false}
                  onClick={(data) => { if (data && data.name) ex.setFocus({ id: data.name, label: data.name }); }} style={{ cursor: "pointer" }}>
                  {rows.map((r, i) => <Cell key={i} fill={r.color} />)}
                </Pie>
                <Tooltip content={<PieTooltip />} wrapperStyle={{ zIndex: 50, outline: "none" }} allowEscapeViewBox={{ x: true, y: true }} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </ChartExpand>
      );
    }
    if (expanded === "trend") {
      return <TrendExpand revenueTrendData={revenueTrendData} fromDate={fromDate} toDate={toDate} rangeLabel={rangeLabel} totalSales={totalSales} totalOrders={totalOrders} inr={inr} share={share} />;
    }
    if (expanded === "stock") {
      const shown = pickFocus(stockData, ex.focus, (d) => d.name);
      const group = (fn) => shown.filter(fn).sort((a, b) => a.percent - b.percent);
      const low = group((d) => d.hasMax && d.percent < 35);
      const mid = group((d) => d.hasMax && d.percent >= 35 && d.percent < 60);
      const ok = group((d) => d.hasMax && d.percent >= 60);
      const noMax = stockData.filter((d) => !d.hasMax).length;
      return (
        <ChartExpand title="Ingredient Stock" subtitle={`${stockData.length} ingredients${noMax ? ` · ${noMax} without a max set are not charted` : ""}`} bare>
          {stockData.length === 0 ? <NoChartData message="No stock data available" loading={loadStock} /> : (
            <div className="dx-stock-grid">
              {(!ex.focus || low.length > 0) && <StockGroupChart title="Low" hint="below 35%" color="#ee5253" rows={low} tooltip={<StockTooltip />} />}
              {(!ex.focus || mid.length > 0) && <StockGroupChart title="Medium" hint="35% – 59%" color="#ff9f43" rows={mid} tooltip={<StockTooltip />} />}
              {(!ex.focus || ok.length > 0) && <StockGroupChart title="Healthy" hint="60% and above" color="#1dd1a1" rows={ok} tooltip={<StockTooltip />} />}
            </div>
          )}
        </ChartExpand>
      );
    }
    if (expanded === "attendance") {
      const every = attendanceBarData.map((s, i) => ({ ...s, color: STAFF_PALETTE[i % STAFF_PALETTE.length] }));
      const rows = pickFocus(every, ex.focus, (r) => r.fullName);
      const sum = (k) => every.reduce((t, r) => t + r[k], 0);
      const below = every.filter(r => r.tracked > 0 && r.pct < 50).length;
      return (
        <ChartExpand title="Attendance" subtitle={staffRangeLabel} legend={[["Present", "#1dd1a1"], ["Leave", "#ee5253"], ["Absent", "#d1d5db"]]}
          stats={[["Staff", every.length], ["Avg attendance", `${staffSummary.avgAttendance}%`], ["Present days", sum("present"), "good"], ["Leave days", sum("leave")], ["Absent days", sum("absent"), sum("absent") ? "bad" : undefined], ["Staff below 50%", below, below ? "bad" : "good"]]}
          columns={[
            { label: "Staff", render: (r) => <ColorDot color={r.color}>{r.fullName}</ColorDot> },
            { label: "Role", render: (r) => r.role },
            { label: "Present", num: true, render: (r) => r.present },
            { label: "Leave", num: true, render: (r) => r.leave },
            { label: "Absent", num: true, render: (r) => r.absent },
            { label: "Days recorded", num: true, render: (r) => r.tracked },
            { label: "Attendance", num: true, render: (r) => <Pill color={tone3(r.pct)}>{r.pct}%</Pill> },
          ]} rows={rows}>
          {rows.length === 0 ? <NoChartData /> : (
            <ResponsiveContainer debounce={200} width="100%" height="100%">
              <BarChart data={rows} margin={{ top: 10, right: 20, left: 0, bottom: 0 }} style={{ cursor: "pointer" }} onClick={(st) => { const p = st && st.activePayload && st.activePayload[0]; if (p) ex.setFocus({ id: p.payload.fullName, label: p.payload.fullName }); }}>
                <CartesianGrid vertical={false} stroke="#e3e3e3" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: "#555" }} interval={0} />
                <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: "#777" }} />
                <Tooltip cursor={{ fill: "rgba(0,0,0,0.04)" }} wrapperStyle={{ zIndex: 50, outline: "none" }} allowEscapeViewBox={{ x: true, y: true }}
                  content={({ active, payload }) => (active && payload && payload.length ? <ChartTip active><TipBox title={payload[0].payload.fullName} subtitle={`${payload[0].payload.role} · ${staffRangeLabel}`} accent={payload[0].payload.color} rows={attRows(payload[0].payload)} /></ChartTip> : null)} />
                <Bar dataKey="present" stackId="a" fill="#1dd1a1" maxBarSize={44} />
                <Bar dataKey="leave" stackId="a" fill="#ee5253" maxBarSize={44} />
                <Bar dataKey="absent" stackId="a" fill="#d1d5db" radius={[4, 4, 0, 0]} maxBarSize={44} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartExpand>
      );
    }
    if (expanded === "salary") {
      const rows = pickFocus(salaryPieData, ex.focus, (r) => r.fullName);
      const top = salaryPieData.reduce((b, r) => (!b || r.value > b.value ? r : b), null);
      return (
        <ChartExpand title="Salary Distribution" subtitle={`Monthly salary · advance & deductions for ${staffRangeLabel}`}
          stats={[["Total salary bill", inr(staffSummary.totalSalaryBill)], ["Staff", salaryPieData.length], ["Average per staff", inr(salaryPieData.length ? staffSummary.totalSalaryBill / salaryPieData.length : 0)], ["Highest", top ? `${top.name} · ${inr(top.value)}` : "—"], ["Advance (range)", inr(staffSummary.totalAdvance)], ["Deductions (range)", inr(rows.reduce((t, r) => t + r.deduction, 0))]]}
          columns={[
            { label: "Staff", render: (r) => <ColorDot color={r.color}>{r.fullName}</ColorDot> },
            { label: "Role", render: (r) => r.role },
            { label: "Type", render: (r) => r.workType },
            { label: "Salary", num: true, render: (r) => inr(r.value) },
            { label: "Share", num: true, render: (r) => share(r.value, staffSummary.totalSalaryBill) },
            { label: "Advance", num: true, render: (r) => inr(r.advance) },
            { label: "Deductions", num: true, render: (r) => inr(r.deduction) },
            { label: "Net payable", num: true, render: (r) => <span className={r.net < 0 ? "dx-bad" : ""}>{inr(r.net)}</span> },
          ]} rows={rows}>
          {rows.length === 0 ? <NoChartData /> : (
            <ResponsiveContainer debounce={200} width="100%" height="100%">
              <PieChart>
                <Pie data={rows} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius="46%" outerRadius="86%" paddingAngle={1} stroke="#fff" label={({ name, percent }) => (percent >= 0.04 ? `${name} ${Math.round(percent * 100)}%` : "")} labelLine={false} style={{ cursor: "pointer" }} onClick={(d) => { if (d && d.fullName) ex.setFocus({ id: d.fullName, label: d.fullName }); }}>
                  {rows.map((d, i) => <Cell key={i} fill={d.color} />)}
                </Pie>
                <Tooltip content={<SalaryTooltip />} wrapperStyle={{ zIndex: 50, outline: "none" }} allowEscapeViewBox={{ x: true, y: true }} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </ChartExpand>
      );
    }
    if (expanded === "grooming") {
      const every = groomMonthData;
      const rows = pickFocus(every, ex.focus, (r) => r.fullName);
      const best = every.reduce((b, r) => (!b || r.value > b.value ? r : b), null);
      const worst = every.reduce((b, r) => (!b || r.value < b.value ? r : b), null);
      return (
        <ChartExpand title="Grooming Compliance" subtitle={`This month · ${staffRangeLabel}`}
          stats={[["Staff", every.length], ["Avg compliance", `${every.length ? Math.round(every.reduce((t, r) => t + r.value, 0) / every.length) : 0}%`], ["Best", best ? `${best.name} · ${best.value}%` : "—"], ["Lowest", worst ? `${worst.name} · ${worst.value}%` : "—"], ["80% or more", every.filter(r => r.value >= 80).length, "good"], ["Below 50%", every.filter(r => r.value < 50).length, every.some(r => r.value < 50) ? "bad" : undefined]]}
          columns={[
            { label: "Staff", render: (r) => <ColorDot color={r.color}>{r.fullName}</ColorDot> },
            { label: "Role", render: (r) => r.role },
            { label: "Days passed", num: true, render: (r) => r.passed },
            { label: "Days checked", num: true, render: (r) => r.total },
            { label: "Compliance", num: true, render: (r) => <Pill color={tone3(r.value)}>{r.value}%</Pill> },
          ]} rows={rows}>
          {rows.length === 0 ? <NoChartData /> : (
            <ResponsiveContainer debounce={200} width="100%" height="100%">
              <BarChart data={rows} margin={{ top: 10, right: 20, left: 0, bottom: 0 }} style={{ cursor: "pointer" }} onClick={(st) => { const p = st && st.activePayload && st.activePayload[0]; if (p) ex.setFocus({ id: p.payload.fullName, label: p.payload.fullName }); }}>
                <CartesianGrid vertical={false} stroke="#e3e3e3" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: "#555" }} interval={0} />
                <YAxis domain={[0, 100]} unit="%" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: "#777" }} />
                <Tooltip cursor={{ fill: "rgba(0,0,0,0.04)" }} wrapperStyle={{ zIndex: 50, outline: "none" }} allowEscapeViewBox={{ x: true, y: true }}
                  content={({ active, payload }) => (active && payload && payload.length ? <ChartTip active><TipBox title={payload[0].payload.fullName} subtitle={`${payload[0].payload.role} · ${staffRangeLabel}`} accent={payload[0].payload.color} rows={[["Days passed", `${payload[0].payload.passed} of ${payload[0].payload.total}`], ["Compliance", `${payload[0].payload.value}%`, payload[0].payload.value >= 80 ? "good" : payload[0].payload.value < 50 ? "bad" : undefined]]} foot="Passed = uniform, shoes and grooming all OK" /></ChartTip> : null)} />
                <Bar dataKey="value" radius={[4, 4, 0, 0]} maxBarSize={44}>
                  {rows.map((r, i) => <Cell key={i} fill={tone3(r.value)} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartExpand>
      );
    }
    const closingRows = dx.isToday ? dx.opsClosings : dx.closings;
    if (expanded === "memos") return <MemosExpand memos={dx.memos} fromDate={fromDate} toDate={toDate} />;
    if (expanded === "tickets") return <TicketsExpand tickets={dx.tickets} fromDate={fromDate} toDate={toDate} />;
    if (expanded === "closing") return <ClosingExpand closings={closingRows} isToday={dx.isToday} opsDay={dx.opsDay} fromDate={fromDate} toDate={toDate} />;
    if (expanded === "opening") return <OpeningExpand openings={dx.openings} fromDate={fromDate} toDate={toDate} />;
    if (expanded === "shortage") return <ShortageExpand closings={closingRows} isToday={dx.isToday} opsDay={dx.opsDay} />;
    if (expanded === "kitchen" || expanded === "service") return <ScheduleExpand kind={expanded} adminData={adminData} />;
    return null;
  };

  const handleExport = () => {
    // Export everything on the page — all orders (all days), staff, schedules
    const allOrders = orders; // not filtered by date
    if (!allOrders.length && !staff.length) { toast.warning("No data available to export"); return; }

    const exportDate = todayStr();

    // ── Sheet 1: All Orders ──────────────────────────────────────────
    const orderRows = [];
    allOrders.forEach(order => {
      order.items.forEach(item => {
        const isCustom = Array.isArray(item.ingredients) && item.ingredients.length > 0 || Boolean(item.notes);
        orderRows.push({
          OrderID: order.id,
          Date: sharedFmtDateOnly(order.date),
          Time: order.time ?? (order.createdAt ? (() => { const d = new Date(order.createdAt); return sharedFmtTime(`${d.getHours()}:${d.getMinutes()}`); })() : "—"),
          Customer: order.userName || "",
          Mode: order.mode || "",
          Category: item.categoryId,
          Dish: item.dishName,
          Quantity: resolveQty(item),
          Customized: isCustom ? "Yes" : "No",
          UnitPrice: resolveUnitPrice(item),
          TotalPrice: resolveRevenue(item),
          Status: item.status || "",
        });
      });
    });

    // ── Sheet 2: Daily Revenue ───────────────────────────────────────
    const allDailyRevMap = {};
    allOrders.forEach(o => { o.items.forEach(i => { allDailyRevMap[o.date] = (allDailyRevMap[o.date] || 0) + resolveRevenue(i); }); });
    const allDailyRevRows = Object.entries(allDailyRevMap)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, revenue]) => ({ Date: date, TotalRevenue: revenue }));

    // ── Sheet 3: Category Sales ──────────────────────────────────────
    const allCatMap = {}; let allGRev = 0;
    allOrders.forEach(o => { o.items.forEach(i => { const c = i.categoryId || "unknown"; if (!allCatMap[c]) allCatMap[c] = { Category: c, "Items Sold": 0, "Total Revenue": 0 }; allCatMap[c]["Items Sold"] += resolveQty(i); allCatMap[c]["Total Revenue"] += resolveRevenue(i); allGRev += resolveRevenue(i); }); });
    const allCatRows = Object.values(allCatMap).map(r => ({ ...r, "Revenue %": allGRev > 0 ? Number(((r["Total Revenue"] / allGRev) * 100).toFixed(2)) : 0 }));

    // ── Sheet 4: Staff Summary ───────────────────────────────────────
    const staffRows = staffStats.map(s => ({
      Name: s.name, Role: s.role, Salary: s.salary,
      Advance: s.advance, Deduction: s.deduction,
      Present: s.present, Leave: s.leave, Absent: s.absent,
      "Attendance %": s.attPct, "Grooming %": s.groomPct,
    }));

    // ── Sheet 5 & 6: Schedules ───────────────────────────────────────
    const kSched = adminData.kitchenSchedules || [];
    const kRows = kSched.map(s => ({ Work: s.work || "—", Staff: s.staff || "—", Date: s.date || "—", Department: s.department || "—", Status: s.status || "—", "Response (Days)": s.lastRate != null && s.lastRate !== "" ? `${s.lastRate} days` : "—" }));

    const sSched = adminData.serviceSchedules || [];
    const sRows = sSched.map(s => ({ Work: s.work || "—", Staff: s.staff || "—", Date: s.date || "—", Department: s.department || "—", Status: s.status || "—", "Response (Days)": s.lastRate != null && s.lastRate !== "" ? `${s.lastRate} days` : "—" }));

    const ok = exportMultiSheet({
      sheets: [
        { name: "All Orders", rows: orderRows },
        { name: "Daily Revenue", rows: allDailyRevRows },
        { name: "Category Sales", rows: allCatRows },
        { name: "Staff Summary", rows: staffRows },
        { name: "Kitchen Schedules", rows: kRows },
        { name: "Service Schedules", rows: sRows },
      ],
      fileName: `dashboard_full_export_${exportDate}.xlsx`,
    });
    if (ok) toast.success("Full dashboard export complete.");
    else toast.warning("No data available to export");
  };

  return (
    <DxLoadCtx.Provider value={dx.loading}>
    <div className="dashboard-page">
      {/* HEADER */}
      <div className="dashboard-header">
        <div className="dashboard-header-left">
          <div className="justify">
            <div className="ae-header-actions">
              <div className="header-title-row">
                <PageBack />
                <button
                  type="button"
                  className="header-collapse-btn"
                  onClick={() => setHeaderCollapsed(prev => !prev)}
                  data-bs-toggle="tooltip" data-bs-placement="top" data-bs-title={headerCollapsed ? "Expand header" : "Collapse header"}
                >
                  <CollapseChevron collapsed={headerCollapsed} />
                </button>
                <h2 className="dashboard-title">Dashboard</h2>
              </div>

              <div className={`app-tab-pills${expanded ? " dx-tabs-locked" : ""}`} ref={tabPillsRef} aria-disabled={!!expanded} title={expanded ? "Shrink the chart to switch tabs" : undefined}>
                <span className="app-tab-pill-liquid" style={tabThumbStyle} />
                <button className={`app-tab-pill ${activeTab === "sales" ? "active" : ""}`} disabled={!!expanded} onClick={() => !expanded && setActiveTab("sales")}>
                  Sales
                </button>
                <button className={`app-tab-pill ${activeTab === "staff" ? "active" : ""}`} disabled={!!expanded} onClick={() => !expanded && setActiveTab("staff")}>
                  Staff
                </button>
                <button className={`app-tab-pill ${activeTab === "memos" ? "active" : ""}`} disabled={!!expanded} onClick={() => !expanded && setActiveTab("memos")}>
                  Complaints & Memos
                </button>
                <button className={`app-tab-pill ${activeTab === "checklist" ? "active" : ""}`} disabled={!!expanded} onClick={() => !expanded && setActiveTab("checklist")}>
                  Checklist
                </button>
                <button className={`app-tab-pill ${activeTab === "closing" ? "active" : ""}`} disabled={!!expanded} onClick={() => !expanded && setActiveTab("closing")}>
                  Closing
                </button>
                <button className={`app-tab-pill ${activeTab === "waste" ? "active" : ""}`} disabled={!!expanded} onClick={() => !expanded && setActiveTab("waste")}>
                  Waste
                </button>
                <button className={`app-tab-pill ${activeTab === "shortage" ? "active" : ""}`} disabled={!!expanded} onClick={() => !expanded && setActiveTab("shortage")}>
                  Money Shortage
                </button>
                <button className={`app-tab-pill ${activeTab === "schedules" ? "active" : ""}`} disabled={!!expanded} onClick={() => !expanded && setActiveTab("schedules")}>
                  Schedules
                </button>
                <button className={`app-tab-pill ${activeTab === "workplan" ? "active" : ""}`} disabled={!!expanded} onClick={() => !expanded && setActiveTab("workplan")}>
                  Work Plan
                </button>
              </div>
              {activeTab !== "workplan" && activeTab !== "checklist" && <Button3D onClick={handleExport}>Export</Button3D>}
            </div>
          </div>
          <CollapseSection collapsed={headerCollapsed || !["sales", "memos", "closing", "waste", "shortage"].includes(activeTab)}>
            <div className="dashboard-filter-date">
              <div className="dash-preset-btns">
                {[["all", "All"], ["today", "Today"], ["weekly", "This Week"], ["monthly", "This Month"], ["lastMonth", "Last Month"]].map(([k, lbl]) => (
                  <button key={k} className={`filter-pill${datePreset === k ? " active" : ""}`} onClick={() => applyPreset(k)}>{lbl}</button>
                ))}
              </div>
              <div className="dashboard-custom-datepickers">
                <CustomDatePicker label="From" value={fromDate} max={toDate} onChange={(s) => { setFromDate(s); if (s > toDate) setToDate(s); setDatePreset("custom"); setRangeTouched(true); }} />
                <CustomDatePicker label="To" value={toDate} min={fromDate} max={today} onChange={(s) => { setToDate(s); setDatePreset("custom"); setRangeTouched(true); }} />
              </div>
            </div>
          </CollapseSection>
        </div>

        {/* ORDER / ITEM KPIs — one row, wraps instead of overflowing */}
        <div className={`dashboard-header-right dx-fold${!headerCollapsed && activeTab === "sales" ? "" : " dx-fold-closed"}`} aria-hidden={headerCollapsed || activeTab !== "sales"}>
          <div className="dashboard-kpi-grid">
            <DxTip className="dx-kpi-cell" tip={(<><div className="dx-tip-title">Orders</div>
              <div className="dx-tip-row"><span>Total orders</span><b>{totalOrders}</b></div>
              <div className="dx-tip-row"><span>Dine in</span><b>{orderModeStats.dineIn} ({share(orderModeStats.dineIn, totalOrders)})</b></div>
              <div className="dx-tip-row"><span>Take away</span><b>{orderModeStats.takeaway} ({share(orderModeStats.takeaway, totalOrders)})</b></div>
              <div className="dx-tip-row"><span>Items ordered</span><b>{itemStats.total}</b></div>
              <div className="dx-tip-row dx-tip-total"><span>Avg order value</span><b>{inr(avgOrder)}</b></div>
              <div className="dx-tip-foot">{rangeLabel}</div></>)}>
              <div className="kpi-card kpi-small"><p>Total Orders</p><h3>{totalOrders}</h3></div>
            </DxTip>
            <DxTip className="dx-kpi-cell" tip={modeTip("dine in", "Dine in")}>
              <div className={`kpi-card kpi-small link ${modeFilters.has("dine in") ? "active" : ""}`} onClick={() => toggleFilter(setModeFilters, "dine in")} onDoubleClick={() => navigate("/orders", { state: { mode: "dine in", fromDate, toDate } })}><p>Dine In</p><h3>{orderModeStats.dineIn}</h3></div>
            </DxTip>
            <DxTip className="dx-kpi-cell" tip={modeTip("take away", "Take away")}>
              <div className={`kpi-card kpi-small link ${modeFilters.has("take away") ? "active" : ""}`} onClick={() => toggleFilter(setModeFilters, "take away")} onDoubleClick={() => navigate("/orders", { state: { mode: "take away", fromDate, toDate } })}><p>Take Away</p><h3>{orderModeStats.takeaway}</h3></div>
            </DxTip>
            <DxTip className="dx-kpi-cell" tip={(<><div className="dx-tip-title">Items by status</div>
              <div className="dx-tip-row"><span>Placed</span><b>{itemStats.placed}</b></div>
              <div className="dx-tip-row"><span>Preparing</span><b>{itemStats.preparing}</b></div>
              <div className="dx-tip-row"><span>Service pickup</span><b>{itemStats.servicePickup}</b></div>
              <div className="dx-tip-row"><span>Completed</span><b>{itemStats.completed} ({share(itemStats.completed, itemStats.total)})</b></div>
              <div className="dx-tip-row dx-tip-total"><span>Total items</span><b>{itemStats.total}</b></div>
              <div className="dx-tip-foot">{rangeLabel}</div></>)}>
              <div className="kpi-card kpi-small"><p>Total Items</p><h3>{itemStats.total}</h3></div>
            </DxTip>
            {[["placed", "Placed", itemStats.placed, "status-placed"], ["preparing", "Preparing", itemStats.preparing, "status-preparing"], ["service pickup", "Service Pickup", itemStats.servicePickup, "status-service-pickup"], ["completed", "Completed", itemStats.completed, "status-completed"]].map(([key, lbl, n, cls]) => (
              <DxTip key={key} className="dx-kpi-cell" tip={statusTip(lbl, n)}>
                <div className={`kpi-card kpi-small ${cls} link`} onClick={() => { toggleFilter(setStatusFilters, key); navigate("/orders", { state: { status: key, fromDate, toDate } }); }}><p>{lbl}</p><h3>{n}</h3></div>
              </DxTip>
            ))}
          </div>
        </div>
      </div>

      {/* BODY — tab content + the expanded chart view, which covers only this area (header and filter bar stay visible) */}
      <div className="dashboard-body" ref={ex.bodyRef}>
      <ExpandCtx.Provider value={{ close: ex.close, leaving: ex.leaving, origin: ex.origin, focus: ex.focus, setFocus: ex.setFocus }}>
      {expanded && renderExpanded()}
      </ExpandCtx.Provider>

      {/* SALES TAB */}
      {activeTab === "sales" && (
        <div className="dashboard-scroll">
          <div className="dashboard-kpis dx-kpi-single">
            <DxTip className="dx-kpi-tip" tip={<SalesSplitTip closings={dx.closings} loading={dx.closings === null} />}>
              <div className="kpi-card"><p>Total Sales</p><h3>₹{totalSales.toLocaleString("en-IN")}</h3></div>
            </DxTip>
            <DxTip className="dx-kpi-tip" tip={(<><div className="dx-tip-title">Orders</div>
              <div className="dx-tip-row"><span>Total orders</span><b>{totalOrders}</b></div>
              <div className="dx-tip-row"><span>Dine in</span><b>{orderModeStats.dineIn} · {inr(modeDetail["dine in"].sales)}</b></div>
              <div className="dx-tip-row"><span>Take away</span><b>{orderModeStats.takeaway} · {inr(modeDetail["take away"].sales)}</b></div>
              <div className="dx-tip-row"><span>Items ordered</span><b>{itemStats.total}</b></div>
              <div className="dx-tip-row dx-tip-total"><span>Avg order value</span><b>{inr(avgOrder)}</b></div>
              <div className="dx-tip-foot">{rangeLabel}</div></>)}>
              <div className="kpi-card"><p>Total Orders</p><h3>{totalOrders}</h3></div>
            </DxTip>
            <DxTip className="dx-kpi-tip" tip={profit ? <><div className="dx-tip-title">Profit</div><div className="dx-tip-row"><span>Sales</span><b>{inr(totalSales)}</b></div><div className="dx-tip-row"><span>Ingredients used</span><b>{inr(dx.cost?.totals?.orderCost)}</b></div><div className="dx-tip-row"><span>Wastage</span><b>{inr(dx.cost?.totals?.wasteCost)}</b></div><div className="dx-tip-row dx-tip-total"><span>Cost of goods</span><b>{inr(profit.goods)}</b></div><div className="dx-tip-row"><span>Profit</span><b className={profit.profit >= 0 ? "dx-good" : "dx-bad"}>{inr(profit.profit)}</b></div><div className="dx-tip-row"><span>Margin</span><b>{profit.margin}%</b></div><div className="dx-tip-foot">Valued from the inventory ledger.{dx.costNote ? ` ${dx.costNote}` : ""}</div></> : <div className="dx-tip-empty">Cost data is not available for these dates (needs inventory items linked to ingredients).</div>}>
              <div className={`kpi-card ${profit ? (profit.profit >= 0 ? "positive" : "negative") : ""}`}><p>Profit{profit ? ` · ${profit.margin}% margin` : ""}</p><h3>{profit ? `₹${profit.profit.toLocaleString("en-IN")}` : "—"}</h3></div>
            </DxTip>
          </div>
          <div className="dashboard-main-layout">
            <div className="dashboard-piechart">
              <div className="chart-card pie">
                <div className="chart-header"><h4>Category-wise Sales (%)</h4><div className="dx-head-right"><span className="dx-period">{rangeLabel}</span><ExpandBtn label="Category-wise Sales" onClick={(e) => ex.open("category", e)} /></div></div>
                {categorySales.length === 0 ? <NoChartData message="No category sales data" loading={loadSales} /> : (
                  <>
                    <div className="dx-chart-fill dx-pie-box">
                      <ResponsiveContainer debounce={200} width="100%" height="100%">
                        <PieChart>
                          <Pie data={categorySales} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius="52%" outerRadius="82%" isAnimationActive animationBegin={100} animationDuration={800} animationEasing="cubic-bezier(0.4,0,0.2,1)" activeIndex={activeIndex} activeShape={renderActiveShape} onMouseEnter={(_, i) => setActiveIndex(i)} onMouseLeave={() => setActiveIndex(null)}
                            onClick={(data, _i, e) => { if (data && data.name) ex.open("category", e, { id: data.name, label: data.name }); }}>
                            {categorySales.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                          </Pie>
                          <Tooltip content={<PieTooltip />} wrapperStyle={{ zIndex: 50, outline: "none" }} allowEscapeViewBox={{ x: true, y: true }} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="dx-legend-list">
                      {categorySales.map((c, i) => (
                        <DxTip key={c.name + i} tip={<TipBox title={c.name} accent={COLORS[i % COLORS.length]} rows={pieRows(c)} foot="Click to expand this category" />}>
                          <div className="dx-legend-row" onClick={(e) => ex.open("category", e, { id: c.name, label: c.name })}>
                            <i style={{ background: COLORS[i % COLORS.length] }} /><span>{c.name}</span><b>{c.value}%</b><em>{inr(c.amount)}</em>
                          </div>
                        </DxTip>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>

            <div className="dashboard-linechart">
              <div className="chart-card line">
                <div className="chart-header"><h4>Revenue Trend</h4><div className="dx-head-right"><span className="dx-period">{rangeLabel}</span><ExpandBtn label="Revenue Trend" onClick={(e) => ex.open("trend", e)} /></div></div>
                {revenueTrendData.length === 0 ? <NoChartData message="No revenue data for selected period" loading={loadSales} /> : (
                  <div className="dx-chart-fill"><ResponsiveContainer debounce={200} width="100%" height="100%">
                    <LineChart data={revenueTrendData} margin={{ top: 10, right: 20, left: 0, bottom: 0 }} style={{ cursor: "pointer" }} onClick={(st, e) => { const d = st && st.activeLabel; if (d) ex.open("trend", e, { id: String(d).slice(0, 7), label: `${MON[Number(String(d).slice(5, 7)) - 1]} ${String(d).slice(0, 4)}`, date: d }); }}>
                      <CartesianGrid vertical={false} stroke="#e3e3e3" />
                      <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: "#777" }} tickFormatter={(d) => sharedFmtDateOnly(d)} />
                      <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: "#777" }} tickFormatter={(v) => `₹${v}`} />
                      <Tooltip content={<TrendTooltip />} wrapperStyle={{ zIndex: 50, outline: "none" }} allowEscapeViewBox={{ x: true, y: true }} />
                      <defs><linearGradient id="trendGradient" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#54a0ff" stopOpacity={0.25} /><stop offset="100%" stopColor="#54a0ff" stopOpacity={0} /></linearGradient></defs>
                      <Area type="monotone" dataKey="dailyRevenue" stroke="none" fill="url(#trendGradient)" isAnimationActive />
                      <Line type="monotone" dataKey="dailyRevenue" stroke="#54a0ff" strokeWidth={3} dot={false} activeDot={{ r: 6, fill: "#54a0ff", stroke: "#fff", strokeWidth: 2 }} isAnimationActive />
                      <Line type="monotone" dataKey="monthlyRevenue" stroke="#ff9f43" strokeWidth={3} dot={false} name="Monthly Revenue" />
                    </LineChart>
                  </ResponsiveContainer></div>
                )}
              </div>
            </div>

            {/* BAR CHART – INGREDIENT STOCK */}
            <div className="dashboard-barchart">
              <div className="chart-card bar">
                <div className="chart-header"><h4>Ingredient Stock</h4><div className="dx-head-right"><span className="dx-period">Current stock</span><ExpandBtn label="Ingredient Stock" onClick={(e) => ex.open("stock", e)} /></div></div>
                <div className="stock-chart-wrapper">
                  {stockData.length === 0 ? (
                    <NoChartData message="No stock data available" loading={loadStock} />
                  ) : (
                    <ResponsiveContainer debounce={200}
                      width="100%"
                      height={Math.max(stockData.length * 22, 100)}
                    >
                      <BarChart
                        data={stockData}
                        layout="vertical"
                        barCategoryGap={4}
                      >
                        <XAxis type="number" domain={[0, 100]} unit="%" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "#aaa" }} />
                        <YAxis
                          dataKey="name"
                          type="category"
                          width={120}
                          axisLine={false}
                          tickLine={false}
                          tick={{ fontSize: 10, fill: "#111" }}
                        />
                        <Tooltip content={<StockTooltip />} wrapperStyle={{ zIndex: 50, outline: "none" }} allowEscapeViewBox={{ x: true, y: true }} cursor={{ fill: "rgba(0,0,0,0.04)" }} />
                        <Bar dataKey="percent" barSize={4} radius={[0, 3, 3, 0]} style={{ cursor: "pointer" }} onClick={(d, _i, e) => { if (d && d.name) ex.open("stock", e, { id: d.name, label: d.name }); }}>
                          {stockData.map((entry, index) => (
                            <Cell
                              key={`cell-${index}`}
                              fill={getStockColor(entry.percent, entry.hasMax)}
                            />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* COMPLAINTS & MEMOS TAB */}
      {activeTab === "memos" && (
        <div className="dashboard-scroll">
          <div className="dx-insights dx-insights-2">
            <MemosCard memos={dx.memos} fromDate={fromDate} toDate={toDate} navigate={navigate} onExpand={(e, f) => ex.open("memos", e, f)} />
            <TicketsCard tickets={dx.tickets} fromDate={fromDate} toDate={toDate} navigate={navigate} onExpand={(e, f) => ex.open("tickets", e, f)} />
          </div>
        </div>
      )}

      {/* CHECKLIST TAB — every opening / closing item, checked vs unchecked */}
      {activeTab === "checklist" && (
        <div className="dashboard-scroll">
          <DashboardChecklist />
        </div>
      )}

      {/* CLOSING TAB */}
      {activeTab === "closing" && (
        <div className="dashboard-scroll">
          <div className="dx-insights dx-insights-2">
            <OpeningCard openings={dx.openings} fromDate={fromDate} toDate={toDate} navigate={navigate} onExpand={(e, f) => ex.open("opening", e, f)} />
            <ClosingCard closings={dx.isToday ? dx.opsClosings : dx.closings} isToday={dx.isToday} opsDay={dx.opsDay} fromDate={fromDate} toDate={toDate} navigate={navigate} onExpand={(e, f) => ex.open("closing", e, f)} />
          </div>
        </div>
      )}

      {/* WASTE TAB — the Waste Report overview */}
      {activeTab === "waste" && (
        <div className="dashboard-scroll">
          <div className="dx-waste-tab">
            <div className="dx-waste-tab-head">
              <h4>Food waste · {rangeLabel}</h4>
              <button type="button" onClick={() => navigate("/waste/report")}>Open Waste Report →</button>
            </div>
            <WasteOverview summary={dx.waste} loading={dx.loading} error={!dx.loading && dx.waste === null ? "Waste data is not available." : ""} onRetry={() => setActiveTab("waste")} />
          </div>
        </div>
      )}

      {/* MONEY SHORTAGE TAB — same look as the Waste Report overview */}
      {activeTab === "shortage" && (
        <div className="dashboard-scroll">
          <div className="dx-waste-tab">
            <div className="dx-waste-tab-head">
              <h4>Money shortage · {rangeLabel}</h4>
              <button type="button" onClick={() => navigate("/waste/shortage")}>Open Money Shortage →</button>
            </div>
            <ShortageOverview closings={dx.loading && !(dx.isToday ? dx.opsClosings : dx.closings) ? null : (dx.isToday ? dx.opsClosings : dx.closings) || []} loading={dx.loading} onOpen={(r) => navigate(`/daily-closing/${r.id}`)} />
          </div>
        </div>
      )}

      {/* STAFF TAB */}
      {activeTab === "staff" && (
        <div className="dashboard-scroll">
          <>
            <div className="staff-section-title">
              <h3>Staff Overview</h3>
              <span className="staff-section-sub">This month · {staffRangeLabel}</span>
            </div>

            {/* STAFF KPIs */}
            <div className="staff-kpi-row">
              {[
                { label: "Total Staff", value: staffSummary.total, nav: "/staffs", state: {}, rows: [["Full-time", staffSummary.fullTime], ["Part-time", staffSummary.partTime], ...Object.entries(staffStats.reduce((m, x) => { m[x.role] = (m[x.role] || 0) + 1; return m; }, {})).sort((a, b) => b[1] - a[1]).slice(0, 5)] },
                { label: "Full-Time", value: staffSummary.fullTime, nav: "/staffs", state: { workType: "full-time" }, rows: [["Salary bill", inr(staffStats.filter(x => x.workType === "Full-time").reduce((t, x) => t + x.salary, 0))], ["Share of staff", share(staffSummary.fullTime, staffSummary.total)]] },
                { label: "Part-Time", value: staffSummary.partTime, nav: "/staffs", state: { workType: "part-time" }, rows: [["Salary bill", inr(staffStats.filter(x => x.workType === "Part-time").reduce((t, x) => t + x.salary, 0))], ["Share of staff", share(staffSummary.partTime, staffSummary.total)]] },
                { label: "Salary Bill", value: `₹${staffSummary.totalSalaryBill.toLocaleString("en-IN")}`, nav: "/staffs", state: {}, rows: [["Per month", inr(staffSummary.totalSalaryBill)], ["Average per staff", inr(staffSummary.total ? staffSummary.totalSalaryBill / staffSummary.total : 0)], ["Highest", staffStats.length ? `${[...staffStats].sort((a, b) => b.salary - a.salary)[0].name.split(" ")[0]} · ${inr(Math.max(...staffStats.map(x => x.salary)))}` : "—"], ["Advance in range", inr(staffSummary.totalAdvance)], ["Deductions in range", inr(staffStats.reduce((t, x) => t + x.deduction, 0))]] },
                { label: "Avg Attendance", value: `${staffSummary.avgAttendance}%`, nav: "/staff-attendance", state: {}, rows: [["Present days", staffStats.reduce((t, x) => t + x.present, 0)], ["Leave days", staffStats.reduce((t, x) => t + x.leave, 0)], ["Absent days", staffStats.reduce((t, x) => t + x.absent, 0)], ["Staff below 50%", staffStats.filter(x => x.tracked > 0 && x.attPct < 50).length]] },
                { label: "Total Advance", value: `₹${staffSummary.totalAdvance.toLocaleString("en-IN")}`, nav: "/staffs", state: {}, rows: [["Staff with advance", staffStats.filter(x => x.advance > 0).length], ["Largest", staffStats.some(x => x.advance > 0) ? `${[...staffStats].sort((a, b) => b.advance - a.advance)[0].name.split(" ")[0]} · ${inr(Math.max(...staffStats.map(x => x.advance)))}` : "—"]] },
              ].map((k, i) => (
                <DxTip key={i} className="dx-kpi-cell" tip={<TipBox title={k.label} subtitle={staffRangeLabel} rows={k.rows} foot="Click to open" />}>
                  <div className="staff-kpi-card" style={{ cursor: "pointer" }} onClick={() => navigate(k.nav, { state: k.state })}>
                    <div><p>{k.label}</p><h3>{k.value}</h3></div>
                  </div>
                </DxTip>
              ))}
            </div>

            {/* STAFF CHARTS */}
            <div className="staff-charts-grid">
              <div className="chart-card sc-card">
                <div className="sc-card-head">
                  <h4>Attendance</h4>
                  <div className="dx-head-right">
                    <div className="sc-legend-pills">
                      <span className="sc-pill" style={{ "--c": "#1dd1a1" }}>Present</span>
                      <span className="sc-pill" style={{ "--c": "#ee5253" }}>Leave</span>
                      <span className="sc-pill" style={{ "--c": "#d1d5db" }}>Absent</span>
                    </div>
                    <span className="dx-period">{staffRangeLabel}</span>
                    <ExpandBtn label="Attendance" onClick={(e) => ex.open("attendance", e)} />
                  </div>
                </div>
                {attendanceBarData.length === 0 ? <NoChartData loading={loadStaff} /> : (
                  <div className="sc-att-rows">
                    {attendanceBarData.map((s, i) => (
                      <DxTip key={i} tip={<TipBox title={s.fullName} subtitle={`${s.role} · ${staffRangeLabel}`} accent={STAFF_PALETTE[i % STAFF_PALETTE.length]} rows={attRows(s)} />}>
                        <div className="sc-att-row" style={{ cursor: "pointer" }} onClick={(e) => ex.open("attendance", e, { id: s.fullName, label: s.fullName })}>
                          <div className="sc-att-dot" style={{ background: STAFF_PALETTE[i % STAFF_PALETTE.length] }}>{s.name.charAt(0)}</div>
                          <span className="sc-att-name">{s.name}</span>
                          <div className="sc-att-track">
                            <div className="sc-att-fill" style={{ width: `${s.pct}%`, background: s.pct >= 75 ? "#1dd1a1" : s.pct >= 50 ? "#ff9f43" : "#ee5253" }} />
                          </div>
                          <span className="sc-att-pct" style={{ color: s.pct >= 75 ? "#1dd1a1" : s.pct >= 50 ? "#ff9f43" : "#ee5253" }}>{s.pct}%</span>
                        </div>
                      </DxTip>
                    ))}
                  </div>
                )}
              </div>

              <div className="chart-card sc-card">
                <div className="sc-card-head">
                  <h4>Salary Distribution</h4>
                  <div className="dx-head-right">
                    <span className="sc-total-badge">₹{staffSummary.totalSalaryBill.toLocaleString("en-IN")}</span>
                    <span className="dx-period">{staffRangeLabel}</span>
                    <ExpandBtn label="Salary Distribution" onClick={(e) => ex.open("salary", e)} />
                  </div>
                </div>
                {salaryPieData.length === 0 ? <NoChartData loading={loadStaff} /> : (
                  <div className="sc-salary-wrap">
                    <div className="sc-salary-pie"><ResponsiveContainer debounce={200} width="100%" height="100%">
                      <PieChart>
                        <Pie data={salaryPieData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={52} outerRadius={82} isAnimationActive animationDuration={700} activeIndex={activeSalIdx} activeShape={<SalaryActiveShape />} style={{ cursor: "pointer" }} onClick={(d, _i, e) => { if (d && d.fullName) ex.open("salary", e, { id: d.fullName, label: d.fullName }); }} onMouseEnter={(_, i) => setActiveSalIdx(i)} onMouseLeave={() => setActiveSalIdx(null)}>
                          {salaryPieData.map((d, i) => <Cell key={i} fill={d.color} />)}
                        </Pie>
                        <Tooltip content={<SalaryTooltip />} wrapperStyle={{ zIndex: 50, outline: "none" }} allowEscapeViewBox={{ x: true, y: true }} />
                      </PieChart>
                    </ResponsiveContainer></div>
                    <div className="sc-salary-legend">
                      <div className="sc-sal-header">
                        <span>Staff</span><span>Salary</span><span>Share</span>
                      </div>
                      <div className="sc-sal-rows">
                        {salaryPieData.map((s, i) => (
                          <DxTip key={i} tip={<TipBox title={s.fullName} subtitle={`${s.role} · ${s.workType}`} accent={s.color} rows={salaryRows(s)} />}>
                            <div className={`sc-sal-row ${activeSalIdx === i ? "sc-sal-active" : ""}`} style={{ cursor: "pointer" }} onClick={(e) => ex.open("salary", e, { id: s.fullName, label: s.fullName })} onMouseEnter={() => setActiveSalIdx(i)} onMouseLeave={() => setActiveSalIdx(null)}>
                              <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
                                <span className="sc-sal-dot" style={{ background: s.color }} />
                                <span className="sc-sal-name">{s.name}</span>
                              </div>
                              <span className="sc-sal-amount">₹{Number(s.value).toLocaleString("en-IN")}</span>
                              <span className="sc-sal-pct-val">{staffSummary.totalSalaryBill > 0 ? Math.round((s.value / staffSummary.totalSalaryBill) * 100) : 0}%</span>
                            </div>
                          </DxTip>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="chart-card sc-card">
                <div className="sc-card-head">
                  <h4>Grooming Compliance</h4>
                  <div className="dx-head-right">
                    <span className="dx-period">Today · {sharedFmtDateOnly(today)}</span>
                    <ExpandBtn label="Grooming Compliance" onClick={(e) => ex.open("grooming", e)} />
                  </div>
                </div>
                {groomBarData.length === 0 ? <NoChartData loading={loadStaff} /> : (
                  <div className="sc-groom-list">
                    {groomBarData.map((g, i) => (
                      <DxTip key={i} tip={<TipBox title={g.fullName} subtitle={`${g.role} · Today ${sharedFmtDateOnly(today)}`} accent={g.color} rows={[["Checks passed", g.total ? `${g.passed} of ${g.total}` : "Not checked today"], ["Compliance", `${g.value}%`, g.value >= 80 ? "good" : g.value < 50 ? "bad" : undefined]]} foot="Passed = uniform, shoes and grooming all OK" />}>
                        <div className="sc-groom-row" style={{ cursor: "pointer" }} onClick={(e) => ex.open("grooming", e, { id: g.fullName, label: g.fullName })}>
                          <div className="sc-groom-avatar" style={{ background: g.color }}>{g.name.charAt(0)}</div>
                          <span className="sc-groom-name">{g.name}</span>
                          <div className="sc-groom-track">
                            <div className="sc-groom-fill" style={{ width: `${g.value}%`, background: g.value >= 80 ? "#1dd1a1" : g.value >= 50 ? "#ff9f43" : "#ee5253" }} />
                          </div>
                          <div className="sc-groom-badge" style={{ background: g.value >= 80 ? "#dcfce7" : g.value >= 50 ? "#fff7e0" : "#fee2e2", color: g.value >= 80 ? "#16a34a" : g.value >= 50 ? "#d97706" : "#dc2626" }}>
                            {g.value}%
                          </div>
                        </div>
                      </DxTip>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </>
        </div>
      )}

      {/* SCHEDULES TAB */}
      {activeTab === "schedules" && (
        <div className="dashboard-scroll">
          <div className="schedule-charts-grid">
            <div className="chart-card sc-card sc-schedules-card">
              <div className="sc-card-head">
                <h4>Schedules Overview</h4>
              </div>
              <ScheduleSection adminData={adminData} navigate={navigate} onExpand={ex.open} />
            </div>
          </div>
        </div>
      )}

      {/* WORK PLAN TAB — Super Admin only (this whole component is only
          reachable by Super Admin via Dashboard.js's routing) */}
      {activeTab === "workplan" && (
        <div className="dashboard-scroll">
          <WorkPlan adminData={adminData} setAdminData={setAdminData} />
        </div>
      )}
      </div>
    </div>
    </DxLoadCtx.Provider>
  );
};

export default SalesDashboard;