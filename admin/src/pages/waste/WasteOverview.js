/**
 * WasteOverview.js — the Waste Report "Overview" view (KPI cards, cost per day, by reason / stage / type, most wasted items).
 * Used by the Waste Report page and by the Dashboard's Waste & Shortage tab, so both look the same.
 * `summary` is the response of GET /waste/summary.
 */
import React from "react";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import PageLoader from "../../components/PageLoader";
import Button3D from "../../components/Button3D";
import { dateDMY, money, qty } from "./wasteShared";
import "./WasteManagement.css";

const COLORS = ["#ee5253", "#ff9f43", "#f6c945", "#1dd1a1", "#54a0ff", "#a78bfa", "#ec4899", "#06b6d4", "#84cc16", "#9ca3af"];

const Tip = ({ active, payload, label, fmt = money }) => (active && payload && payload.length ? (
  <div className="waste-tip"><b>{label ?? payload[0].payload.label ?? payload[0].name}</b>{payload.map((p) => <div key={p.dataKey || p.name}>{p.name}: {fmt(p.value)}</div>)}</div>
) : null);

/* ── overview ─────────────────────────────────────────────────── */
export default function WasteOverview({ summary: s, loading, error, onRetry }) {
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
              <ResponsiveContainer debounce={200} width="100%" height={240}>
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
              <ResponsiveContainer debounce={200} width="100%" height={240}>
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
                <ResponsiveContainer debounce={200} width="100%" height={200}>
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

