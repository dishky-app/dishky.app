/**
 * SupplierMemoDesk.js — the Supplier Memos register (/purchase/memos).
 * A memo is the written record of anything to be settled with a supplier outside the normal order → receipt → invoice flow:
 * debit / credit notes, price or quantity disputes, quality complaints, late deliveries, billing errors, agreed terms.
 * It links to the order / receipt / invoice / return it is about, tracks what was claimed and what was finally settled, and
 * keeps a discussion trail. Everything is stored and calculated on the server (/receiving/memos); this page only displays it.
 * Reached with ?open=<id> (a memo from the supplier page) or ?new=<supplierId> (start a memo for that supplier).
 */
import React, { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import api from "../../api";
import { useAuth } from "../../context/AuthContext";
import { useVenue } from "../../context/VenueContext";
import { useToast } from "../../useToast";
import { Badge, Btn, DataTable, DateInput, ExportBtn, Field, Modal, PageHead, SearchBox, Select, Toolbar, dateShort, errText, money, useDebounced, usePagedList, useOpenParam, useRef_, useRowFilters } from "../pi-shared/InvUi";
import { History, KeyVals, ReasonDialog, StatusBadge, statusLabel } from "../pi-shared/PurchUi";

import { usePageState } from "../../utils/pageState";
export const MEMO_TYPES = [
  ["debit_note", "Debit note"], ["credit_note", "Credit note"], ["price_dispute", "Price dispute"], ["quantity_dispute", "Quantity dispute"],
  ["quality_complaint", "Quality complaint"], ["late_delivery", "Late delivery"], ["billing_error", "Billing error"], ["contract_note", "Agreed terms / contract note"], ["general", "General note"],
];
export const memoTypeLabel = (t) => (MEMO_TYPES.find(([k]) => k === t) || [0, statusLabel(t)])[1];
const PRIORITIES = ["low", "normal", "high", "urgent"];
const SETTLEMENTS = [["credit_note", "Credit note issued by supplier"], ["debit_note", "Debit note raised against supplier"], ["refund", "Refund received"], ["replacement", "Goods replaced"], ["price_adjustment", "Price adjusted"], ["payment_adjustment", "Adjusted against next payment"], ["no_action", "No action needed"]];
const PRIORITY_TONE = { low: "grey", normal: "blue", high: "amber", urgent: "red" };
const OPEN = ["open", "under_review", "awaiting_supplier"];
const blank = (supplierId = "") => ({ supplierId, memoType: "general", priority: "normal", subject: "", description: "", poId: "", grnId: "", invoiceId: "", returnId: "", supplierRef: "", supplierContact: "", ownerName: "", claimAmount: "", incidentDate: "", dueDate: "", err: "" });

export function MemoPriority({ priority }) { return <Badge tone={PRIORITY_TONE[priority] || "grey"}>{priority}</Badge>; }

/** Linked documents of a memo, as short "PO-00012 · INV-…" text. */
const linked = (m) => [m.poNo, m.grnNo, m.invoiceNo, m.returnNo].filter(Boolean);

export default function SupplierMemoDesk() {
  const { hasModulePermission } = useAuth();
  const { venueId, venueParam } = useVenue();
  const { toast } = useToast();
  const [sp, setSp] = useSearchParams();
  const canWrite = hasModulePermission("purchaseMemos", "write");
  const [status, setStatus] = usePageState("status", "");
  const [type, setType] = usePageState("type", "");
  const [priority, setPriority] = useState("");
  const [search, setSearch] = usePageState("search", "");
  const dSearch = useDebounced(search);
  const list = usePagedList("/receiving/memos", { status, memoType: type, priority, search: dSearch });
  const rf = useRowFilters(list.rows, { supplier: "supplierName", date: "createdAt", dateLabel: "Raised" });
  const suppliers = useRef_("/inventory/suppliers", { limit: 200 }, (d) => d.data);
  const [summary, setSummary] = useState(null);
  const [form, setForm] = useState(null); // { id? , ...fields }
  const [docs, setDocs] = useState({ orders: [], receipts: [], invoices: [], returns: [] });
  const [detail, setDetail] = useState(null);
  const [ask, setAsk] = useState(null);
  const [resolve, setResolve] = useState(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const loadSummary = useCallback(async () => {
    try { setSummary((await api.get("/receiving/memos/summary", { params: venueParam() })).data); } catch { setSummary(null); }
  }, [venueParam]);
  useEffect(() => { loadSummary(); }, [loadSummary, venueId]);

  const refresh = useCallback(() => { list.reload(); loadSummary(); }, [list.reload, loadSummary]); // eslint-disable-line react-hooks/exhaustive-deps
  const run = useCallback(async (fn, msg) => {
    setBusy(true);
    try { const r = await fn(); if (msg) toast.success(msg); refresh(); return r; }
    catch (e) { toast.error(errText(e)); return null; }
    finally { setBusy(false); }
  }, [refresh, toast]);

  const open = useCallback(async (id) => { try { setDetail((await api.get(`/receiving/memos/${id}`)).data); } catch (e) { toast.error(errText(e, "Could not open the memo")); } }, [toast]);
  useOpenParam(open);

  // documents of the chosen supplier that the memo can point at
  const loadDocs = useCallback(async (supplierId) => {
    if (!supplierId) { setDocs({ orders: [], receipts: [], invoices: [], returns: [] }); return; }
    const p = { params: { ...venueParam(), supplierId, limit: 100 } };
    const pull = (path) => api.get(path, p).then((r) => r.data.data || r.data).catch(() => []);
    const [orders, receipts, invoices, returns] = await Promise.all([pull("/purchase/orders"), pull("/receiving/grns"), pull("/finance/invoices"), pull("/receiving/returns")]);
    setDocs({ orders, receipts, invoices, returns });
  }, [venueParam]);
  const startForm = useCallback((base) => { setForm(base); loadDocs(base.supplierId); }, [loadDocs]);
  useEffect(() => {
    const sid = sp.get("new");
    if (!sid || !canWrite) return;
    startForm(blank(sid));
    const next = new URLSearchParams(sp); next.delete("new"); setSp(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const editFrom = (m) => startForm({ id: m.id, supplierId: m.supplierId, supplierName: m.supplierName, memoType: m.memoType, priority: m.priority, subject: m.subject, description: m.description || "", poId: m.poId || "", grnId: m.grnId || "", invoiceId: m.invoiceId || "", returnId: m.returnId || "", supplierRef: m.supplierRef || "", supplierContact: m.supplierContact || "", ownerName: m.ownerName || "", claimAmount: m.claimAmount ? String(m.claimAmount) : "", incidentDate: m.incidentDate ? m.incidentDate.slice(0, 10) : "", dueDate: m.dueDate ? m.dueDate.slice(0, 10) : "", err: "" });

  const save = async (ev) => {
    ev.preventDefault();
    if (!form.supplierId) { setForm({ ...form, err: "Choose the supplier" }); toast.warning("Choose the supplier for this memo"); return; }
    if (!form.subject.trim()) { setForm({ ...form, err: "Give the memo a subject" }); toast.warning("Give the memo a subject"); return; }
    const body = { memoType: form.memoType, priority: form.priority, subject: form.subject.trim(), description: form.description, poId: form.poId, grnId: form.grnId, invoiceId: form.invoiceId, returnId: form.returnId, supplierRef: form.supplierRef, supplierContact: form.supplierContact, ownerName: form.ownerName, claimAmount: form.claimAmount, incidentDate: form.incidentDate || null, dueDate: form.dueDate || null };
    const r = await run(() => (form.id ? api.patch(`/receiving/memos/${form.id}`, body) : api.post("/receiving/memos", { ...body, supplierId: form.supplierId }, { params: { venueId } })), form.id ? "Memo updated" : "Memo raised");
    if (r) { setForm(null); setDetail(r.data); }
  };
  const act = async (path, body = {}, msg) => { const r = await run(() => api.post(`/receiving/memos/${detail.id}/${path}`, body), msg); if (r) { setAsk(null); setResolve(null); setNote(""); setDetail(r.data); } };

  const done = (m) => ["resolved", "closed"].includes(m.status);
  const columns = [
    { key: "memoNo", label: "Memo no.", exp: (m) => m.memoNo, render: (m) => <><button type="button" className="clickable" style={{ background: "none", border: 0, padding: 0, font: "inherit", cursor: "pointer" }} onClick={() => open(m.id)}>{m.memoNo}</button><div className="inv-muted">{dateShort(m.createdAt)}</div></> },
    { key: "supplierName", label: "Supplier" },
    { key: "memoType", label: "Type", exp: (m) => `${memoTypeLabel(m.memoType)} (${m.priority})`, render: (m) => <>{memoTypeLabel(m.memoType)}<div><MemoPriority priority={m.priority} /></div></> },
    { key: "subject", label: "Subject", exp: (m) => m.subject, render: (m) => <span title={m.subject}>{m.subject}{linked(m).length > 0 && <div className="inv-muted">{linked(m).join(" · ")}</div>}</span> },
    { key: "claimAmount", label: "Amount", num: true, exp: (m) => (m.claimAmount ? `Claimed ${money(m.claimAmount)}${done(m) ? `; settled ${money(m.settledAmount)}` : ""}` : ""),
      render: (m) => (m.claimAmount || done(m) ? <>{m.claimAmount ? <div>{money(m.claimAmount)}</div> : null}{done(m) && <div className="inv-muted">settled {money(m.settledAmount)}</div>}</> : "—") },
    { key: "dueDate", label: "Settle by", render: (m) => (m.dueDate ? <span style={m.overdue ? { color: "#dc2626", fontWeight: 600 } : undefined}>{dateShort(m.dueDate)}{m.overdue && <div style={{ fontSize: 12 }}>overdue</div>}</span> : "—") },
    { key: "status", label: "Status", render: (m) => <StatusBadge status={m.status} /> },
  ];

  const kpis = summary ? [
    ["Open memos", summary.open, summary.open ? "#b45309" : undefined],
    ["Overdue", summary.overdue, summary.overdue ? "#dc2626" : undefined],
    ["Awaiting supplier", summary.byStatus.awaiting_supplier || 0],
    ["Open claims", money(summary.openClaim)],
    ["Settled to date", money(summary.settled)],
  ] : [];
  const dropdown = (value, set, all, options, aria) => <Select aria-label={aria} value={value} onChange={(e) => set(e.target.value)}><option value="">{all}</option>{options.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select>;
  const docSelect = (key, label, rows, nameKey) => (
    <Field label={label}><Select value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })}><option value="">— None —</option>{rows.map((d) => <option key={d.id} value={d.id}>{d[nameKey]}</option>)}</Select></Field>
  );

  return (
    <div className="inner-page inv-page">
      <PageHead title="Supplier memos" count={`${list.total} memo(s)`}>
        <ExportBtn list={list} apply={rf.apply} columns={columns} name="supplier_memos" sheet="Supplier memos" />
        {canWrite && <Btn type="button" kind="primary" onClick={() => startForm(blank())}>+ New memo</Btn>}
      </PageHead>
      <div className="inv-stack">
        <Toolbar>
          <SearchBox placeholder=" Search memo no., subject or supplier ref." aria-label="Search memos" value={search} onChange={(e) => setSearch(e.target.value)} />
          {dropdown(status, setStatus, "All statuses", ["open", "under_review", "awaiting_supplier", "resolved", "closed", "cancelled"].map((s) => [s, statusLabel(s)]), "Status")}
          {dropdown(type, setType, "All types", MEMO_TYPES, "Type")}
          {dropdown(priority, setPriority, "All priorities", PRIORITIES.map((p) => [p, p]), "Priority")}
          {rf.controls}
        </Toolbar>
        {summary && <div className="inv-kpis">{kpis.map(([label, v, color]) => <div key={label} className="inv-card inv-kpi"><span title={label}>{label}</span><b style={{ color }}>{v}</b></div>)}</div>}
        <DataTable columns={columns} rows={rf.filtered} loading={list.loading} error={list.error} onRetry={list.reload} empty="No supplier memos." more={list} />
      </div>

      {form && (
        <Modal wide title={form.id ? "Edit memo" : "New supplier memo"} onClose={() => setForm(null)}
          footer={<><Btn type="button" kind="plain" onClick={() => setForm(null)}>Cancel</Btn><Btn type="submit" form="memo-form" kind="primary" disabled={busy}>{form.id ? "Save changes" : "Raise memo"}</Btn></>}>
          <form id="memo-form" onSubmit={save}>
            {form.err && <div className="inv-banner" role="alert">{form.err}</div>}
            <div className="inv-grid">
              <Field label="Supplier" required>
                {form.id ? <input className="inv-input" value={form.supplierName || ""} disabled readOnly />
                  : <Select value={form.supplierId} onChange={(e) => { setForm({ ...form, supplierId: e.target.value, poId: "", grnId: "", invoiceId: "", returnId: "", err: "" }); loadDocs(e.target.value); }}><option value="">Choose supplier</option>{(suppliers.data || []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>}
              </Field>
              <Field label="Memo type"><Select value={form.memoType} onChange={(e) => setForm({ ...form, memoType: e.target.value })}>{MEMO_TYPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
              <Field label="Subject" required full><input className="inv-input" maxLength={200} value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value, err: "" })} /></Field>
              <Field label="Details" full hint="What happened, what was agreed, what you expect the supplier to do."><textarea className="inv-textarea" maxLength={4000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
              {docSelect("poId", "Purchase order", docs.orders, "poNo")}
              {docSelect("grnId", "Goods receipt", docs.receipts, "grnNo")}
              {docSelect("invoiceId", "Supplier invoice", docs.invoices, "invoiceNo")}
              {docSelect("returnId", "Supplier return", docs.returns, "returnNo")}
              <Field label="Amount claimed (₹)" hint="Leave empty when no money is involved."><input className="inv-input" inputMode="decimal" value={form.claimAmount} onChange={(e) => setForm({ ...form, claimAmount: e.target.value })} /></Field>
              <Field label="Priority"><Select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>{PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}</Select></Field>
              <Field label="Date of incident"><DateInput max={new Date().toISOString().slice(0, 10)} value={form.incidentDate} onChange={(e) => setForm({ ...form, incidentDate: e.target.value })} /></Field>
              <Field label="Settle by"><DateInput value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} /></Field>
              <Field label="Supplier's reference"><input className="inv-input" maxLength={80} value={form.supplierRef} onChange={(e) => setForm({ ...form, supplierRef: e.target.value })} /></Field>
              <Field label="Supplier contact"><input className="inv-input" maxLength={120} value={form.supplierContact} onChange={(e) => setForm({ ...form, supplierContact: e.target.value })} /></Field>
              <Field label="Followed up by"><input className="inv-input" maxLength={80} value={form.ownerName} onChange={(e) => setForm({ ...form, ownerName: e.target.value })} /></Field>
            </div>
          </form>
        </Modal>
      )}

      {detail && !form && (
        <Modal wide title={`${detail.memoNo} — ${memoTypeLabel(detail.memoType)}`} onClose={() => setDetail(null)}
          footer={canWrite && <div className="inv-btnrow">
            {OPEN.includes(detail.status) && <Btn type="button" kind="primary" disabled={busy} onClick={() => setResolve({ resolution: "", settlementMode: "credit_note", settledAmount: detail.claimAmount ? String(detail.claimAmount) : "", settlementRef: "", err: "" })}>Resolve</Btn>}
            {["open", "awaiting_supplier"].includes(detail.status) && <Btn type="button" kind="plain" disabled={busy} onClick={() => act("review", {}, "Marked under review")}>Start review</Btn>}
            {["open", "under_review"].includes(detail.status) && <Btn type="button" kind="plain" disabled={busy} onClick={() => act("await-supplier", {}, "Waiting for the supplier")}>Waiting for supplier</Btn>}
            {OPEN.includes(detail.status) && <Btn type="button" kind="plain" onClick={() => editFrom(detail)}>Edit</Btn>}
            {detail.status === "resolved" && <Btn type="button" kind="primary" disabled={busy} onClick={() => act("close", {}, "Memo closed")}>Close memo</Btn>}
            {detail.status === "resolved" && <Btn type="button" kind="plain" onClick={() => setAsk({ title: "Reopen memo", path: "reopen", label: "Why is it being reopened?" })}>Reopen</Btn>}
            {OPEN.includes(detail.status) && <Btn type="button" kind="danger" onClick={() => setAsk({ title: "Cancel memo", path: "cancel", label: "Reason for cancelling", danger: true })}>Cancel memo</Btn>}
          </div>}>
          <div className="inv-banner" style={{ background: "transparent", color: "inherit", border: 0, padding: 0, margin: "0 0 8px", fontWeight: 600, fontSize: 16 }}>{detail.subject}</div>
          <KeyVals rows={[
            ["Status", <StatusBadge key="s" status={detail.status} />], ["Priority", <MemoPriority key="p" priority={detail.priority} />],
            ["Supplier", detail.supplierName], ["Supplier contact", detail.supplierContact], ["Supplier's reference", detail.supplierRef],
            ["Purchase order", detail.poNo], ["Goods receipt", detail.grnNo], ["Supplier invoice", detail.invoiceNo], ["Supplier return", detail.returnNo],
            ["Incident date", detail.incidentDate ? dateShort(detail.incidentDate) : undefined],
            ["Settle by", detail.dueDate ? <span key="d" style={detail.overdue ? { color: "#dc2626", fontWeight: 600 } : undefined}>{dateShort(detail.dueDate)}{detail.overdue ? " — overdue" : ""}</span> : undefined],
            ["Followed up by", detail.ownerName], ["Raised by", `${detail.createdByName || "—"} on ${dateShort(detail.createdAt)}`], ["Age", `${detail.ageDays} day(s)${OPEN.includes(detail.status) ? " and open" : ""}`],
            ["Amount claimed", detail.claimAmount ? money(detail.claimAmount) : undefined],
          ]} />
          {detail.description && <><div className="inv-section">Details</div><div style={{ whiteSpace: "pre-wrap" }}>{detail.description}</div></>}
          {["resolved", "closed"].includes(detail.status) && (
            <><div className="inv-section">Resolution</div>
              <KeyVals rows={[["How it was settled", (SETTLEMENTS.find(([k]) => k === detail.settlementMode) || [0, ""])[1]], ["Settled amount", detail.settledAmount ? money(detail.settledAmount) : undefined], ["Reference", detail.settlementRef], ["Resolved on", dateShort(detail.resolvedAt)], ["Difference from claim", detail.claimAmount ? money(detail.settledAmount - detail.claimAmount) : undefined]]} />
              <div style={{ whiteSpace: "pre-wrap" }}>{detail.resolution}</div></>
          )}
          <History entries={detail.history} />
          {canWrite && detail.status !== "cancelled" && (
            <form onSubmit={(e) => { e.preventDefault(); if (!note.trim()) { toast.warning("Write a comment first"); return; } act("comment", { comment: note.trim() }, "Comment added"); }}>
              <Field label="Add a comment" full><textarea className="inv-textarea" maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
              <Btn type="submit" kind="plain" sm disabled={busy}>Post comment</Btn>
            </form>
          )}
        </Modal>
      )}
      {ask && <ReasonDialog {...ask} busy={busy} onClose={() => setAsk(null)} onSubmit={(t) => act(ask.path, { reason: t }, ask.path === "cancel" ? "Memo cancelled" : "Memo reopened")} />}
      {resolve && (
        <Modal title={`Resolve ${detail ? detail.memoNo : "memo"}`} onClose={() => setResolve(null)}
          footer={<><Btn type="button" kind="plain" onClick={() => setResolve(null)}>Back</Btn>
            <Btn type="button" kind="primary" disabled={busy} onClick={() => { if (!resolve.resolution.trim()) { setResolve({ ...resolve, err: "Describe how it was resolved" }); toast.warning("Describe how the memo was resolved"); return; } act("resolve", { resolution: resolve.resolution.trim(), settlementMode: resolve.settlementMode, settledAmount: Number(resolve.settledAmount) || 0, settlementRef: resolve.settlementRef }, "Memo resolved"); }}>Mark resolved</Btn></>}>
          <Field label="How was it resolved?" required error={resolve.err} full><textarea className="inv-textarea" maxLength={2000} value={resolve.resolution} onChange={(e) => setResolve({ ...resolve, resolution: e.target.value, err: "" })} /></Field>
          <Field label="Settlement"><Select value={resolve.settlementMode} onChange={(e) => setResolve({ ...resolve, settlementMode: e.target.value })}>{SETTLEMENTS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
          {resolve.settlementMode !== "no_action" && <Field label="Amount settled (₹)"><input className="inv-input" inputMode="decimal" value={resolve.settledAmount} onChange={(e) => setResolve({ ...resolve, settledAmount: e.target.value })} /></Field>}
          <Field label="Reference (credit note no., etc.)"><input className="inv-input" maxLength={80} value={resolve.settlementRef} onChange={(e) => setResolve({ ...resolve, settlementRef: e.target.value })} /></Field>
        </Modal>
      )}
    </div>
  );
}
