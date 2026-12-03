/**
 * ShortageOverview.js — money shortage drawn in the Waste Report's overview style (KPI cards, bar chart per day, split donut, worst days).
 * Used by the Dashboard's "Money Shortage" tab. `closings` = Daily Closing records (cash.variance, tally.difference).
 *   Cash variance = counted − expected cash, Tally diff. = collected − POS sales (negative = short).
 */
import React, { useMemo } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import PageLoader from "../../components/PageLoader";
import { dateDMY, money, r2 } from "./wasteShared";
import "./WasteManagement.css";

const n = (v) => Number(v) || 0;
const Tip = ({ active, payload, label }) => (active && payload && payload.length ? (
  <div className="waste-tip"><b>{label ? dateDMY(label) : payload[0].name}</b>{payload.map((p) => <div key={p.dataKey || p.name}>{p.name}: {money(p.value)}</div>)}</div>
) : null);

export default function ShortageOverview({ closings, loading, onOpen }) {
  const d = useMemo(() => {
    const rows = (closings || []).map((c) => {
      const cv = n(c.cash && c.cash.variance), td = n(c.tally && c.tally.difference);
      return { id: c.id, date: c.date, cashVariance: cv, tallyDiff: td, cashShort: Math.max(0, -cv), tallyShort: Math.max(0, -td) };
    }).sort((a, b) => String(a.date).localeCompare(String(b.date)));
    const cash = r2(rows.reduce((t, r) => t + r.cashShort, 0));
    const tally = r2(rows.reduce((t, r) => t + r.tallyShort, 0));
    const surplus = r2(rows.reduce((t, r) => t + Math.max(0, r.cashVariance), 0));
    const shortRows = rows.filter((r) => r.cashShort > 0 || r.tallyShort > 0);
    const worst = [...shortRows].sort((a, b) => (b.cashShort + b.tallyShort) - (a.cashShort + a.tallyShort)).slice(0, 8);
    return { rows, cash, tally, surplus, shortRows, worst, total: r2(cash + tally) };
  }, [closings]);

  if (!closings) return <PageLoader page label="Loading shortage…" />;
  const split = [{ name: "Cash", value: d.cash, color: "#ee5253" }, { name: "Tally", value: d.tally, color: "#ff9f43" }].filter((x) => x.value > 0);
  return (
    <div className={`waste-overview${loading ? " is-loading" : ""}`}>
      <div className="waste-kpis">
        <div className="waste-card waste-kpi"><span>Total shortage</span><b>{money(d.total)}</b><small className={d.total > 0 ? "waste-bad" : "waste-good"}>{d.total > 0 ? "Cash + tally short" : "No shortage"}</small></div>
        <div className="waste-card waste-kpi"><span>Cash short</span><b>{money(d.cash)}</b><small>Counted below expected</small></div>
        <div className="waste-card waste-kpi"><span>Tally short</span><b>{money(d.tally)}</b><small>Collected below POS sales</small></div>
        <div className="waste-card waste-kpi"><span>Short days</span><b>{d.shortRows.length}</b><small>of {d.rows.length} closing{d.rows.length === 1 ? "" : "s"} · surplus {money(d.surplus)}</small></div>
      </div>

      {!d.shortRows.length ? <div className="waste-card waste-empty">No money shortage in this period.</div> : (
        <div className="waste-grid">
          <div className="waste-card waste-chart wide">
            <h4>Shortage per day</h4>
            <ResponsiveContainer debounce={200} width="100%" height={240}>
              <BarChart data={d.rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="#f0f1f3" />
                <XAxis dataKey="date" tickFormatter={(x) => `${String(x).slice(8, 10)}-${String(x).slice(5, 7)}`} tick={{ fontSize: 11 }} interval="preserveStartEnd" minTickGap={18} />
                <YAxis tick={{ fontSize: 11 }} width={48} tickFormatter={(v) => (v >= 1000 ? `${v / 1000}k` : v)} />
                <Tooltip content={<Tip />} cursor={{ fill: "rgba(0,0,0,0.04)" }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="cashShort" name="Cash short" stackId="s" fill="#ee5253" isAnimationActive animationDuration={500} />
                <Bar dataKey="tallyShort" name="Tally short" stackId="s" fill="#ff9f43" radius={[4, 4, 0, 0]} isAnimationActive animationDuration={500} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="waste-card waste-chart">
            <h4>Cash vs tally</h4>
            <ResponsiveContainer debounce={200} width="100%" height={200}>
              <PieChart><Pie data={split} dataKey="value" nameKey="name" innerRadius={48} outerRadius={80} paddingAngle={2} isAnimationActive animationDuration={500}>{split.map((x) => <Cell key={x.name} fill={x.color} />)}</Pie><Tooltip content={<Tip />} /></PieChart>
            </ResponsiveContainer>
            <ul className="waste-legend">{split.map((x) => <li key={x.name}><i style={{ background: x.color }} />{x.name}<b>{money(x.value)}</b></li>)}</ul>
          </div>
          <div className="waste-card waste-chart wide">
            <h4>Worst days</h4>
            <table className="waste-top"><thead><tr><th>Date</th><th className="num">Cash</th><th className="num">Tally</th><th className="num">Total</th></tr></thead>
              <tbody>{d.worst.map((r) => (
                <tr key={r.id || r.date} style={{ cursor: onOpen && r.id ? "pointer" : undefined }} onClick={() => onOpen && r.id && onOpen(r)}>
                  <td>{dateDMY(r.date)}</td><td className="num">{money(r.cashShort)}</td><td className="num">{money(r.tallyShort)}</td><td className="num">{money(r.cashShort + r.tallyShort)}</td>
                </tr>))}</tbody></table>
          </div>
        </div>
      )}
    </div>
  );
}
