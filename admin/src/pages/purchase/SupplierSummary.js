/**
 * SupplierSummary.js — what we bought from one supplier THIS YEAR (1 January → today), for the supplier details page.
 * Every figure comes from GET /finance/suppliers/:id/summary; nothing is calculated here except the "purchasing since" length.
 *   Total amount purchased = value of placed purchase orders · Expenditure = what was actually paid (completed payments)
 *   Net purchases = value of goods received − returns sent back
 */
import React, { useEffect, useState } from "react";
import api from "../../api";
import { useVenue } from "../../context/VenueContext";
import { dateShort, errText, localToday, money, qty } from "../pi-shared/InvUi";

/** "2 yr 3 mo 5 d" from a start date up to today. */
export function sinceText(from, now = new Date()) {
  if (!from) return "";
  const a = new Date(from);
  if (isNaN(a) || a > now) return "";
  let y = now.getFullYear() - a.getFullYear();
  let m = now.getMonth() - a.getMonth();
  let d = now.getDate() - a.getDate();
  if (d < 0) { m -= 1; d += new Date(now.getFullYear(), now.getMonth(), 0).getDate(); }
  if (m < 0) { y -= 1; m += 12; }
  const parts = [y && `${y} yr`, m && `${m} mo`, d && `${d} d`].filter(Boolean);
  return parts.length ? parts.join(" ") : "today";
}

const monthLabel = (ym) => { const [y, m] = ym.split("-"); return new Date(Number(y), Number(m) - 1, 1).toLocaleDateString("en-IN", { month: "short", year: "numeric" }); };

function Kpi({ label, value, sub }) {
  return <div className="inv-card inv-kpi"><span>{label}</span><b>{value}</b>{sub ? <small>{sub}</small> : null}</div>;
}

export default function SupplierSummary({ supplier }) {
  const { venueParam, venueId } = useVenue();
  const [s, setS] = useState(null);
  const [error, setError] = useState("");
  const today = localToday();
  const from = `${today.slice(0, 4)}-01-01`;

  useEffect(() => {
    let live = true;
    setError("");
    api.get(`/finance/suppliers/${supplier.id}/summary`, { params: { ...venueParam(), from, to: today } })
      .then(({ data }) => { if (live) setS(data); })
      .catch((e) => { if (live) { setS(null); setError(errText(e, "Could not load this year's summary")); } });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supplier.id, from, today, venueId]);

  const title = `This year so far · ${dateShort(from)} – ${dateShort(today)}`;
  if (error) return <div className="horizontal-form-group"><div className="section"><div className="section-title"><span>{title}</span></div><div className="inv-error" role="alert">{error}</div></div></div>;
  if (!s) return <div className="horizontal-form-group"><div className="section"><div className="section-title"><span>{title}</span></div><div className="inv-muted" style={{ padding: 12 }}>Loading…</div></div></div>;

  const since = s.firstOrderDate ? sinceText(s.firstOrderDate) : "";
  const o = s.orders;
  return (
    <>
      <div className="horizontal-form-group">
        <div className="section">
          <div className="section-title"><span>{title}</span></div>
          {o.count === 0 && <div className="inv-muted" style={{ padding: "0 0 8px" }}>No orders were placed with this supplier this year.</div>}
          <div className="inv-kpis">
            <Kpi label="Total amount purchased" value={money(o.value)} sub={`${money(o.creditValue)} on credit · ${money(o.cashValue)} cash`} />
            <Kpi label="Total orders" value={o.count} sub={`${o.open} open${o.cancelled ? ` · ${o.cancelled} cancelled` : ""}`} />
            <Kpi label="Total items" value={s.items.distinct} sub={`${s.items.lines} order line${s.items.lines === 1 ? "" : "s"}`} />
            <Kpi label="Total returns" value={s.returns.count} sub={`${money(s.returns.value)} · ${s.returns.ratePct}% of goods received`} />
            <Kpi label="Expenditure (paid)" value={money(s.expenditure)} sub={`${s.payments.count} payment${s.payments.count === 1 ? "" : "s"}`} />
            <Kpi label="Net purchases" value={money(s.netPurchases)} sub="Goods received − returns" />
            <Kpi label="Goods received" value={money(s.receipts.value)} sub={`${s.receipts.count} receipt${s.receipts.count === 1 ? "" : "s"} · ${s.receipts.onTimePct}% on time`} />
            <Kpi label="Invoiced" value={money(s.invoices.value)} sub={`${s.invoices.count} approved invoice${s.invoices.count === 1 ? "" : "s"}`} />
            <Kpi label="Average order" value={money(o.average)} sub={`Largest ${money(o.largest)}`} />
            <Kpi label="Purchasing since" value={since || "—"} sub={s.firstOrderDate ? `First order ${dateShort(s.firstOrderDate)}` : "No orders yet"} />
            <Kpi label="Last order" value={s.lastOrderDateEver ? dateShort(s.lastOrderDateEver) : "—"} sub={s.lastOrderDateEver ? `${sinceText(s.lastOrderDateEver) || "today"} ago` : ""} />
          </div>
        </div>
      </div>

      <div className="horizontal-form-group">
        <div className="section">
          <div className="section-title"><span>Top items this year</span></div>
          {s.items.top.length === 0 ? <div className="inv-muted" style={{ padding: "0 0 8px" }}>Nothing ordered yet.</div> : (
            <div className="inv-tablewrap">
              <table className="data-table">
                <thead><tr><th>Item</th><th className="inv-num">Ordered</th><th className="inv-num">Orders</th><th className="inv-num">Value</th></tr></thead>
                <tbody>{s.items.top.map((i) => <tr key={i.itemId}><td>{i.name}</td><td className="inv-num">{qty(i.qty)} {i.unit}</td><td className="inv-num">{i.orders}</td><td className="inv-num">{money(i.value)}</td></tr>)}</tbody>
              </table>
            </div>
          )}
        </div>
        <div className="section">
          <div className="section-title"><span>Purchases by month</span></div>
          <div className="inv-tablewrap">
            <table className="data-table">
              <thead><tr><th>Month</th><th className="inv-num">Orders</th><th className="inv-num">Purchased</th></tr></thead>
              <tbody>{s.monthly.map((m) => <tr key={m.month}><td>{monthLabel(m.month)}</td><td className="inv-num">{m.orders}</td><td className="inv-num">{money(m.value)}</td></tr>)}</tbody>
            </table>
          </div>
        </div>
      </div>
    </>
  );
}
