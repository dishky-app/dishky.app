/**
 * StockAudits.js — physical stock counts. Count (blind by default) -> submit -> a second person approves ->
 * the differences are posted to the stock ledger as adjustments. Nothing changes stock until the final step.
 */
import React, { useState } from "react";
import PageLoader from "../../components/PageLoader";
import api from "../../api";
import { useAuth } from "../../context/AuthContext";
import { useVenue } from "../../context/VenueContext";
import { useToast } from "../../useToast";
import { Badge, Btn, DataTable, Field, Modal, PageHead, Select, Toolbar, dateTime, errText, money, qty, usePagedList, useOpenParam, useRowFilters, useRef_, ExportBtn } from "../pi-shared/InvUi";
import { History, ReasonDialog, StatusBadge } from "../pi-shared/PurchUi";

import { usePageState } from "../../utils/pageState";
function NewAudit({ locations, onClose, onDone }) {
  const { venueParam } = useVenue();
  const { toast } = useToast();
  const cats = useRef_("/inventory/categories", {});
  const [f, setF] = useState({ title: "", locationId: "", categoryId: "", blind: true });
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); setBusy(true);
    try { const { data } = await api.post("/automation/audits", { ...f, locationId: f.locationId || undefined, categoryId: f.categoryId || undefined }, { params: venueParam() }); toast.success(`${data.auditNo} opened with ${data.lineCount} lines`); onDone(data.id); }
    catch (err) { toast.error(errText(err)); } finally { setBusy(false); }
  };
  return (
    <Modal title="New stock audit" onClose={onClose} footer={<><Btn type="button" kind="plain" onClick={onClose}>Cancel</Btn><Btn type="submit" form="aud-new" kind="primary" disabled={busy}>{busy ? "Opening…" : "Open audit"}</Btn></>}>
      <form id="aud-new" onSubmit={submit}>
        <div className="inv-grid">
          <Field label="Title" full><input className="inv-input" maxLength={120} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="e.g. Weekly dry store count" /></Field>
          <Field label="Storage location" hint="Leave empty to count the whole branch"><Select value={f.locationId} onChange={(e) => setF({ ...f, locationId: e.target.value })}><option value="">All locations</option>{locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</Select></Field>
          <Field label="Category"><Select value={f.categoryId} onChange={(e) => setF({ ...f, categoryId: e.target.value })}><option value="">All categories</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
          <Field label="Blind count" full hint="Counters do not see the system quantity until the counts are submitted."><label><input type="checkbox" checked={f.blind} onChange={(e) => setF({ ...f, blind: e.target.checked })} /> Hide system quantities while counting</label></Field>
        </div>
        <div className="inv-muted">The audit takes a snapshot of today's stock. Movements after it opens are not hidden: variances are measured against the snapshot.</div>
      </form>
    </Modal>
  );
}

function AuditSheet({ id, onClose, onChanged }) {
  const { hasModulePermission } = useAuth();
  const { venueParam } = useVenue();
  const { toast } = useToast();
  const canWrite = hasModulePermission("stockAudits", "write");
  const canApprove = hasModulePermission("purchaseApprovals", "write");
  const [a, setA] = useState(null);
  const [err, setErr] = useState("");
  const [edits, setEdits] = useState({});
  const [busy, setBusy] = useState(false);
  const [dlg, setDlg] = useState(null);
  const load = React.useCallback(async () => {
    try { const { data } = await api.get(`/automation/audits/${id}`, { params: venueParam() }); setA(data); setEdits({}); } catch (e) { setErr(errText(e)); }
  }, [id, venueParam]);
  React.useEffect(() => { load(); }, [load]);

  const act = async (path, body = {}, msg) => {
    setBusy(true);
    try { await api.post(`/automation/audits/${id}/${path}`, body, { params: venueParam() }); if (msg) toast.success(msg); await load(); onChanged(); }
    catch (e) { toast.error(errText(e)); } finally { setBusy(false); setDlg(null); }
  };
  const saveCounts = async () => {
    const counts = Object.entries(edits).map(([index, v]) => ({ index: Number(index), qty: v.qty === "" ? null : v.qty, reason: v.reason }));
    if (!counts.length) return true;
    try { await api.put(`/automation/audits/${id}/counts`, { counts }, { params: venueParam() }); await load(); return true; }
    catch (e) { toast.error(errText(e)); return false; }
  };
  const save = async () => { setBusy(true); if (await saveCounts()) toast.success("Counts saved"); setBusy(false); };
  const submit = async () => { setBusy(true); if (await saveCounts()) await act("submit", {}, "Submitted for approval"); setBusy(false); };
  const setE = (i, k, v) => setEdits((p) => ({ ...p, [i]: { ...(p[i] || {}), [k]: v } }));

  if (err) return <Modal title="Stock audit" onClose={onClose}><div className="inv-banner">{err}</div></Modal>;
  if (!a) return <Modal title="Stock audit" onClose={onClose}><PageLoader block label="Loading audit…" /></Modal>;
  const counting = a.status === "counting";
  const showVar = !counting || !a.blind;
  const cols = [
    { key: "itemName", label: "Item", render: (l) => <><span className="inv-strong">{l.itemName}</span><div className="inv-muted">{l.batchNo ? `Batch ${l.batchNo}` : l.sku}</div></> },
    ...(showVar ? [{ key: "system", label: "System", num: true, render: (l) => `${qty(l.system)} ${l.unit}` }] : []),
    { key: "counted", label: `Counted (${a.lines[0]?.unit || ""})`, num: true, render: (l) => counting && canWrite
      ? <input className="inv-input inv-w90" aria-label={`Count for ${l.itemName}`} inputMode="decimal" value={edits[l.index]?.qty ?? (l.counted ?? "")} onChange={(e) => setE(l.index, "qty", e.target.value)} />
      : (l.counted === null ? "—" : `${qty(l.counted)} ${l.unit}`) },
    ...(showVar ? [
      { key: "variance", label: "Difference", num: true, render: (l) => (l.variance === null ? "—" : <span style={{ color: l.variance < 0 ? "#dc2626" : l.variance > 0 ? "#15803d" : undefined }}>{l.variance > 0 ? "+" : ""}{qty(l.variance)} {l.unit}</span>) },
      { key: "varianceValue", label: "Value", num: true, render: (l) => (l.varianceValue ? money(l.varianceValue) : "—") },
    ] : []),
    { key: "reason", label: "Reason", render: (l) => counting && canWrite
      ? <input className="inv-input" aria-label={`Reason for ${l.itemName}`} maxLength={300} value={edits[l.index]?.reason ?? l.reason} onChange={(e) => setE(l.index, "reason", e.target.value)} placeholder="Needed if different" />
      : l.reason },
    ...(a.status === "posted" ? [{ key: "posted", label: "", render: (l) => (l.posted ? <Badge tone="green">posted</Badge> : "") }] : []),
  ];
  return (
    <Modal wide title={`${a.auditNo}${a.title ? ` — ${a.title}` : ""}`} onClose={onClose}
      footer={<>
        <Btn type="button" kind="plain" onClick={onClose}>Close</Btn>
        {counting && canWrite && <><Btn type="button" kind="plain" disabled={busy || !Object.keys(edits).length} onClick={save}>Save counts</Btn><Btn type="button" kind="primary" disabled={busy} onClick={submit}>Submit for approval</Btn></>}
        {a.status === "pending_approval" && canApprove && <><Btn type="button" kind="danger" disabled={busy} onClick={() => setDlg("reject")}>Send back for recount</Btn><Btn type="button" kind="primary" disabled={busy} onClick={() => act("approve", {}, "Approved")}>Approve</Btn></>}
        {a.status === "approved" && canApprove && <Btn type="button" kind="primary" disabled={busy} onClick={() => act("post", {}, "Adjustments posted to the stock ledger")}>Post adjustments</Btn>}
        {["counting", "pending_approval", "approved"].includes(a.status) && canWrite && <Btn type="button" kind="danger" disabled={busy} onClick={() => setDlg("cancel")}>Cancel audit</Btn>}
      </>}>
      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        <StatusBadge status={a.status} /> <span className="inv-muted">{a.counted}/{a.lineCount} counted · opened by {a.createdByName}</span>
        {a.status !== "counting" && <span>Shrinkage <b>{money(a.shrink)}</b> · surplus <b>{money(a.surplus)}</b></span>}
      </div>
      {counting && a.blind && <div className="inv-banner" style={{ margin: "10px 0" }}>Blind count: system quantities are hidden. Enter 0 for anything not on the shelf. Counts are in each item's base unit.</div>}
      <DataTable columns={cols} rows={a.lines} rowKey={(l) => l.index} />
      <History entries={a.history} />
      {dlg && <ReasonDialog title={dlg === "reject" ? "Send back for recount" : "Cancel this audit"} busy={busy} danger confirmLabel="Confirm" onClose={() => setDlg(null)} onSubmit={(r) => act(dlg === "reject" ? "reject" : "cancel", { reason: r }, dlg === "reject" ? "Sent back for recount" : "Audit cancelled")} />}
    </Modal>
  );
}

export default function StockAudits() {
  const { hasModulePermission } = useAuth();
  const canWrite = hasModulePermission("stockAudits", "write");
  const [status, setStatus] = usePageState("status", "");
  const list = usePagedList("/automation/audits", { status });
  const rf = useRowFilters(list.rows, { date: "createdAt", dateLabel: "Opened" });
  const locations = useRef_("/inventory/locations", {});
  const [creating, setCreating] = useState(false);
  const [open, setOpen] = useState(null);
  const cols = [
    { key: "auditNo", label: "Audit", render: (r) => <>{r.auditNo}</> },
    { key: "title", label: "Title" },
    { key: "status", label: "Status", render: (r) => <StatusBadge status={r.status} /> },
    { key: "progress", label: "Counted", num: true, render: (r) => `${r.counted}/${r.lineCount}` },
    { key: "totalVariance", label: "Net difference", num: true, render: (r) => (r.status === "counting" ? "—" : money(r.totalVariance)) },
    { key: "createdByName", label: "Opened by" },
    { key: "createdAt", label: "Opened", render: (r) => dateTime(r.createdAt) },
  ];
  useOpenParam(setOpen);
  return (
    <div className="inner-page inv-page">
      <PageHead title="Stock audits" count={`${list.total} audit(s)`}>
        <ExportBtn list={list} apply={rf.apply} columns={cols} name="stock_audits" sheet="Stock audits" />
        {canWrite && <Btn type="button" kind="primary" onClick={() => setCreating(true)}>New audit</Btn>}
      </PageHead>
      <div className="inv-stack">
        <Toolbar>
          <Select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All statuses</option>{["counting", "pending_approval", "approved", "posted", "cancelled"].map((s) => <option key={s} value={s}>{s.replace(/_/g, " ")}</option>)}
          </Select>
          {rf.controls}
        </Toolbar>
        <DataTable detail="inventory/audits" columns={cols} rows={rf.filtered} loading={list.loading} error={list.error} onRetry={list.reload} rowKey={(r) => r.id} empty="No audits yet. Open one to count what is physically on the shelves." more={list} />
      </div>
      {creating && <NewAudit locations={locations.filter((l) => l.status === "active")} onClose={() => setCreating(false)} onDone={(id) => { setCreating(false); list.reload(); setOpen(id); }} />}
      {open && <AuditSheet id={open} onClose={() => setOpen(null)} onChanged={list.reload} />}
    </div>
  );
}
