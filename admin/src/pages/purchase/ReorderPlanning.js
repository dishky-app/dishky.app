/** ReorderPlanning.js — items at or below their reorder level, turned into draft purchase requests. */
import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../api";
import { useAuth } from "../../context/AuthContext";
import { useVenue } from "../../context/VenueContext";
import { useToast } from "../../useToast";
import { Badge, Btn, DataTable, PageHead, SearchBox, Select, Toolbar, errText, money, qty, ExportBtn } from "../pi-shared/InvUi";

import { usePageState } from "../../utils/pageState";
export default function ReorderPlanning() {
  const { hasModulePermission } = useAuth();
  const { venueId, venueParam } = useVenue();
  const { toast } = useToast();
  const nav = useNavigate();
  const canWrite = hasModulePermission("purchaseRequests", "write");
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState(null);
  const [sel, setSel] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const { data } = await api.get("/purchase/reorder/suggestions", { params: venueParam() });
      setRows(data.data); setMeta(data); setSel(Object.fromEntries(data.data.map((r) => [r.itemId, r.suggestedQty])));
    } catch (e) { setError(errText(e, "Could not load suggestions")); setRows([]); }
    finally { setLoading(false); }
  }, [venueParam]);
  useEffect(() => { load(); }, [load, venueId]);

  const picked = rows.filter((r) => sel[r.itemId] !== undefined && sel[r.itemId] !== "" && Number(sel[r.itemId]) > 0 && sel[`on_${r.itemId}`] !== false);
  const create = async () => {
    setBusy(true);
    try {
      const lines = picked.map((r) => ({ itemId: r.itemId, qty: Number(sel[r.itemId]), unit: r.unit }));
      const { data } = await api.post("/purchase/reorder/create-requests", { lines }, { params: venueParam() });
      toast.success(`${data.data.length} draft request(s) created: ${data.data.map((d) => d.prNo).join(", ")}`, "medium");
      nav("/purchase/requests");
    } catch (e) { toast.error(errText(e)); } finally { setBusy(false); }
  };

  const columns = [
    ...(canWrite ? [{ key: "pick", label: "", render: (r) => <input type="checkbox" aria-label={`Include ${r.name}`} checked={sel[`on_${r.itemId}`] !== false} onChange={(e) => setSel({ ...sel, [`on_${r.itemId}`]: e.target.checked })} /> }] : []),
    { key: "name", label: "Item", render: (r) => <><span className="inv-strong">{r.name}</span><div className="inv-muted">{r.sku}</div></> },
    { key: "priority", label: "Priority", render: (r) => <Badge tone={r.priority === "urgent" ? "red" : r.priority === "high" ? "amber" : "blue"}>{r.priority}</Badge> },
    { key: "available", label: "Available", num: true, render: (r) => `${qty(r.available)} ${r.unit}` },
    { key: "onOrder", label: "On order", num: true, render: (r) => `${qty(r.onOrder)} ${r.unit}` },
    { key: "onRequest", label: "Requested", num: true, render: (r) => `${qty(r.onRequest)} ${r.unit}` },
    { key: "reorderLevel", label: "Reorder level", num: true, render: (r) => `${qty(r.reorderLevel)} ${r.unit}` },
    { key: "avgDailyUse", label: "Avg daily use", num: true, render: (r) => `${qty(r.avgDailyUse)} ${r.unit}` },
    { key: "supplier", label: "Supplier", render: (r) => r.supplier ? `${r.supplier.name} (${r.supplier.leadTimeDays}d)` : <span className="inv-muted">{r.supplierWarning}</span> },
    { key: "suggestedQty", label: `Order qty`, num: true, exp: (r) => `${qty(Number(sel[r.itemId] ?? r.suggestedQty) || 0)} ${r.unit}`, render: (r) => canWrite
      ? <><input className="inv-input inv-w90" aria-label={`Quantity for ${r.name}`} inputMode="decimal" value={sel[r.itemId] ?? ""} onChange={(e) => setSel({ ...sel, [r.itemId]: e.target.value })} /> <span className="inv-muted">{r.unit}</span></>
      : `${qty(r.suggestedQty)} ${r.unit}` },
    { key: "estTotal", label: "Est. value", num: true, render: (r) => money(Number(sel[r.itemId] || 0) * r.estUnitCost) },
  ];

  const [search, setSearch] = usePageState("search", "");
  const [prio, setPrio] = useState("");
  const [supF, setSupF] = usePageState("supF", "");
  const supOptions = [...new Set(rows.map((r) => r.supplier).filter(Boolean))].sort();
  const shown = rows.filter((r) => (!prio || r.priority === prio) && (!supF || r.supplier === supF) &&
    (!search.trim() || String(r.name || "").toLowerCase().includes(search.trim().toLowerCase())));

  return (
    <div className="inner-page inv-page">
      <PageHead title="Reorder planning" count={`${shown.length} item(s)`}>
        <ExportBtn rows={shown} columns={columns} name="reorder_planning" sheet="Reorder planning" />
        {canWrite && <Btn type="button" kind="primary" disabled={busy || picked.length === 0} onClick={create}>Create draft requests ({picked.length})</Btn>}
      </PageHead>
      {meta && <div className="inv-banner">{meta.note} Average daily use is taken from the last {meta.lookbackDays} days of consumption. Suggested quantities are rounded up to whole packs.</div>}
      <div className="inv-stack">
        <Toolbar>
          <SearchBox placeholder=" Search item" aria-label="Search items" value={search} onChange={(e) => setSearch(e.target.value)} />
          <Select aria-label="Priority" value={prio} onChange={(e) => setPrio(e.target.value)}><option value="">All priorities</option>{[...new Set(rows.map((r) => r.priority).filter(Boolean))].map((p) => <option key={p} value={p}>{String(p).replace(/_/g, " ")}</option>)}</Select>
          <Select aria-label="Supplier" value={supF} onChange={(e) => setSupF(e.target.value)}><option value="">All suppliers</option>{supOptions.map((n) => <option key={n} value={n}>{n}</option>)}</Select>
        </Toolbar>
        <DataTable columns={columns} rows={shown} loading={loading} error={error} onRetry={load} rowKey={(r) => r.itemId} empty="Nothing needs reordering. Items appear here when stock plus open orders falls to the reorder level." />
      </div>
    </div>
  );
}
