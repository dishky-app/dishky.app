/**
 * DashboardScheduleSection.js  —  Dishky Admin Panel
 * Dashboard — staff schedule sub-section
 */

import React, { useMemo, useState } from "react";

import { PieChart, Pie, Cell, Sector, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";
import { ChartExpand, ExpandBtn, NoData, Pill, ChartLoader, useFocus, useLoadGrace } from "./DashboardExpand";
import { ChartTip, TipBox } from "./DashboardInsights";

const EMPTY_ARR = []; // stable fallback, so `x || EMPTY_ARR` keeps the same identity between renders (hook dependencies)

/* ── Palette ── */
const STATUS_COLORS = {
  scheduled: "#2563eb",
  completed: "#1dd1a1",
  pending: "#ff9f43",
  cancelled: "#ee5253",
};
const FALLBACK_COLORS = ["#4361ee", "#06d6a0", "#ffd166", "#ef476f", "#7209b7", "#4cc9f0"];

/* ── Helper: build pie slices from a schedule list ── */
function buildPieData(list = []) {
  const map = {};
  (list).forEach(item => {
    const s = (item.status || "pending").toLowerCase();
    map[s] = (map[s] || 0) + 1;
  });
  return Object.entries(map).map(([status, count], i) => ({
    name: status.charAt(0).toUpperCase() + status.slice(1),
    rawStatus: status,
    value: count,
    color: STATUS_COLORS[status] || FALLBACK_COLORS[i % FALLBACK_COLORS.length],
  }));
}

/* ── Active (expanded) sector shape ── */
const ActiveShape = (props) => {
  const { cx, cy, innerRadius, outerRadius, startAngle, endAngle, fill, payload, value } = props;
  return (
    <g>
      <Sector
        cx={cx} cy={cy}
        innerRadius={innerRadius - 5}
        outerRadius={outerRadius + 10}
        startAngle={startAngle}
        endAngle={endAngle}
        fill={fill}
        style={{ filter: `drop-shadow(0 6px 14px ${fill}66)`, cursor: "pointer" }}
      />
      <text x={cx} y={cy - 9} textAnchor="middle" fontSize={12} fontWeight={700} fill="#111">
        {payload.name}
      </text>
      <text x={cx} y={cy + 9} textAnchor="middle" fontSize={11} fill="#666">
        {value} task{value !== 1 ? "s" : ""}
      </text>
    </g>
  );
};

/* ── Single Donut Card ── */
function SchedulePieCard({ title, icon, data, total, route, navigate, onExpand, loading }) {
  const [activeIdx, setActiveIdx] = useState(null);

  // a click on a slice (or its legend row) expands the card to that status
  const handleClick = (entry, e) => {
    if (!onExpand || !entry || entry.rawStatus == null) return;
    onExpand(e, { id: entry.rawStatus, label: entry.name, src: "status" });
  };

  if (data.length === 0) {
    return (
      <div className="chart-card pie" style={{ justifyContent: "center", alignItems: "center", minHeight: 260 }}>
        <div style={{ fontSize: 13, color: "#aaa" }}>No schedule data</div>
      </div>
    );
  }

  return (
    <div className="chart-card pie" style={{ minHeight: 280 }}>
      {/* Header */}
      <div className="chart-header" style={{ marginBottom: 4 }}>
        <h4 style={{ fontSize: 13, fontWeight: 700, color: "#222", margin: 0, display: "flex", alignItems: "center", gap: 6 }}>
          <span>{icon}</span>{title}
        </h4>
        <div className="dx-head-right"><span className="dx-period">Current</span><span className="sc-total-badge">{total} tasks</span>{onExpand && <ExpandBtn label={title} onClick={onExpand} />}</div>
      </div>

      {/* Hint */}
      <p style={{ fontSize: 10, color: "#bbb", margin: "0 0 6px", textAlign: "right" }}>
        Click a slice to expand it →
      </p>

      {/* Pie */}
      {loading ? <div style={{ height: 170 }}><ChartLoader /></div> : <ResponsiveContainer debounce={200} width="100%" height={170}>
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            cx="50%"
            cy="50%"
            innerRadius={48}
            outerRadius={72}
            isAnimationActive
            animationBegin={100}
            animationDuration={800}
            activeIndex={activeIdx}
            activeShape={<ActiveShape />}
            onMouseEnter={(_, i) => setActiveIdx(i)}
            onMouseLeave={() => setActiveIdx(null)}
            onClick={(entry, _i, e) => handleClick(entry, e)}
            style={{ cursor: "pointer" }}
          >
            {data.map((d, i) => (
              <Cell key={i} fill={d.color} />
            ))}
          </Pie>
        </PieChart>
      </ResponsiveContainer>}

      {/* Legend table */}
      <div style={{ display: "flex", flexDirection: "column", gap: 5, marginTop: 6 }}>
        {data.map((d, i) => (
          <div
            key={i}
            style={{
              display: "flex", alignItems: "center", justifyContent: "space-between",
              padding: "4px 8px", borderRadius: 8, cursor: "pointer",
              background: activeIdx === i ? "#f5f5f5" : "transparent",
              transition: "background 0.15s",
            }}
            onMouseEnter={() => setActiveIdx(i)}
            onMouseLeave={() => setActiveIdx(null)}
            onClick={(e) => handleClick(d, e)}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <div style={{ width: 10, height: 10, borderRadius: "50%", background: d.color, flexShrink: 0 }} />
              <span style={{ fontSize: 12, fontWeight: 500, color: "#444" }}>{d.name}</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span style={{ fontSize: 12, fontWeight: 700, color: "#111" }}>{d.value}</span>
              <span style={{ fontSize: 11, color: "#999", minWidth: 32, textAlign: "right" }}>
                {total > 0 ? Math.round((d.value / total) * 100) : 0}%
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── Section (exported) ── */
export default function ScheduleSection({ adminData, navigate, onExpand }) {
  const kitchenData = useMemo(
    () => buildPieData(adminData?.kitchenSchedules || []),
    [adminData?.kitchenSchedules]
  );
  const serviceData = useMemo(
    () => buildPieData(adminData?.serviceSchedules || []),
    [adminData?.serviceSchedules]
  );

  const kitchenTotal = kitchenData.reduce((s, d) => s + d.value, 0);
  const serviceTotal = serviceData.reduce((s, d) => s + d.value, 0);

  const loadK = useLoadGrace(Array.isArray(adminData?.kitchenSchedules));
  const loadS = useLoadGrace(Array.isArray(adminData?.serviceSchedules));

  return (
    <>
      {/* Two-column pie grid */}
      <div className="horizontal-form-group">
        <SchedulePieCard
          title="Kitchen Schedules"
          data={kitchenData}
          total={kitchenTotal}
          route="/kitchen-schedules"
          loading={loadK}
          navigate={navigate}
          onExpand={onExpand ? (e, f) => onExpand("kitchen", e, f) : undefined}
        />
        <SchedulePieCard
          title="Service Schedules"
          data={serviceData}
          total={serviceTotal}
          route="/service-schedules"
          loading={loadS}
          navigate={navigate}
          onExpand={onExpand ? (e, f) => onExpand("service", e, f) : undefined}
        />
      </div>
    </>
  );
}

/* ── Expanded view of one schedule card (kitchen | service) ── */
export function ScheduleExpand({ kind, adminData }) {
  const isKitchen = kind === "kitchen";
  const [focus, setFocus] = useFocus();
  const list = (isKitchen ? adminData?.kitchenSchedules : adminData?.serviceSchedules) || EMPTY_ARR;
  const data = useMemo(() => buildPieData(list), [list]);
  const total = list.length;
  const count = (s) => list.filter((x) => (x.status || "pending").toLowerCase() === s).length;
  const rates = list.filter((x) => x.lastRate != null && x.lastRate !== "").map((x) => Number(x.lastRate)).filter((n) => Number.isFinite(n));
  const byDept = useMemo(() => {
    const m = new Map();
    list.forEach((x) => { const k = x.department || "—"; m.set(k, (m.get(k) || 0) + 1); });
    return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([name, value]) => ({ name, value }));
  }, [list]);
  const pct = (n) => (total ? `${Math.round((n / total) * 100)}%` : "0%");
  const color = (s) => STATUS_COLORS[(s || "pending").toLowerCase()] || "#9ca3af";
  const hit = (x) => !focus || (focus.src === "status" ? (x.status || "pending").toLowerCase() === String(focus.id).toLowerCase() : focus.src === "dept" ? (x.department || "—") === focus.id : true);
  const dim = (src, id) => !!focus && focus.src === src && String(focus.id).toLowerCase() !== String(id).toLowerCase();
  const rows = [...list].filter(hit).sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
  return (
    <ChartExpand title={isKitchen ? "Kitchen Schedules" : "Service Schedules"} subtitle={`${total} task${total === 1 ? "" : "s"}`}
      stats={[["Total tasks", total], ["Completed", count("completed"), "good", pct(count("completed"))], ["Scheduled", count("scheduled"), undefined, pct(count("scheduled"))], ["Pending", count("pending"), count("pending") ? "bad" : "good", pct(count("pending"))],
        ["Cancelled", count("cancelled"), undefined, pct(count("cancelled"))], ["Avg response", rates.length ? `${(rates.reduce((a, b) => a + b, 0) / rates.length).toFixed(1)} days` : "—", undefined, `${byDept.length} department${byDept.length === 1 ? "" : "s"}`]]}
      columns={[
        { label: "Work", render: (x) => <span className="dx-expand-strong">{x.work || "—"}</span> },
        { label: "Staff", render: (x) => x.staff || "—" },
        { label: "Department", render: (x) => x.department || "—" },
        { label: "Date", render: (x) => x.date || "—" },
        { label: "Status", render: (x) => <Pill color={color(x.status)}>{(x.status || "pending").replace(/^\w/, (c) => c.toUpperCase())}</Pill> },
        { label: "Response", num: true, render: (x) => (x.lastRate != null && x.lastRate !== "" ? `${x.lastRate} days` : "—") },
      ]} rows={rows}>
      {!total ? <NoData message="No schedule data" /> : (
        <div className="dx-expand-multi">
          <div className="dx-expand-pane"><h6>By status</h6><div className="dx-expand-pane-fill">
            <div className="dx-expand-donut">
              <div className="dx-expand-donut-chart">
                <ResponsiveContainer debounce={200} width="100%" height="100%">
                  <PieChart>
                    <Pie data={data} dataKey="value" nameKey="name" innerRadius="58%" outerRadius="94%" paddingAngle={data.length > 1 ? 2 : 0} stroke="none" isAnimationActive animationDuration={700} style={{ cursor: "pointer" }} onClick={(d) => { const x = d && d.payload ? d.payload : d; if (x && x.rawStatus != null) setFocus({ id: x.rawStatus, label: x.name, src: "status" }); }}>
                      {data.map((d, i) => <Cell key={i} fill={d.color} fillOpacity={dim("status", d.rawStatus) ? 0.25 : 1} />)}
                    </Pie>
                    <Tooltip wrapperStyle={{ zIndex: 50, outline: "none" }} allowEscapeViewBox={{ x: true, y: true }}
                      content={({ active, payload }) => (active && payload && payload.length ? <ChartTip active><TipBox title={payload[0].payload.name} accent={payload[0].payload.color} rows={[["Tasks", payload[0].payload.value], ["Share", pct(payload[0].payload.value)]]} /></ChartTip> : null)} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="dx-donut-center"><b>{total}</b><span>tasks</span></div>
              </div>
              <ul className="dx-donut-legend dx-expand-donut-legend">
                {data.map((d) => <li key={d.rawStatus} style={{ cursor: "pointer", opacity: dim("status", d.rawStatus) ? 0.4 : 1 }} onClick={() => setFocus({ id: d.rawStatus, label: d.name, src: "status" })}><i style={{ background: d.color }} /><span>{d.name}</span><b>{d.value}</b></li>)}
              </ul>
            </div>
          </div></div>
          <div className="dx-expand-pane"><h6>Tasks by department</h6><div className="dx-expand-pane-fill">
            <ResponsiveContainer debounce={200} width="100%" height="100%">
              <BarChart data={byDept} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="#eef0f3" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: "#6b7280" }} interval={0} />
                <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: "#6b7280" }} width={32} />
                <Tooltip cursor={{ fill: "rgba(17,24,39,.04)" }} wrapperStyle={{ zIndex: 50, outline: "none" }} allowEscapeViewBox={{ x: true, y: true }}
                  content={({ active, payload }) => (active && payload && payload.length ? <ChartTip active><TipBox title={payload[0].payload.name} accent="#54a0ff" rows={[["Tasks", payload[0].payload.value], ["Share", pct(payload[0].payload.value)]]} /></ChartTip> : null)} />
                <Bar dataKey="value" fill="#54a0ff" radius={[4, 4, 0, 0]} maxBarSize={40} isAnimationActive animationDuration={700} style={{ cursor: "pointer" }} onClick={(d) => { const x = d && d.payload ? d.payload : d; if (x && x.name) setFocus({ id: x.name, label: x.name, src: "dept" }); }}>
                  {byDept.map((d) => <Cell key={d.name} fill="#54a0ff" fillOpacity={dim("dept", d.name) ? 0.25 : 1} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div></div>
        </div>
      )}
    </ChartExpand>
  );
}
