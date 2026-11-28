/** SupplierInvoices.js — record supplier invoices, see the three-way match, approve, dispute, apply credit notes. */
import React, { useCallback, useState } from "react";
import api from "../../api";
import { useAuth } from "../../context/AuthContext";
import { useVenue } from "../../context/VenueContext";
import { useToast } from "../../useToast";
import { Badge, Btn, DataTable, DateInput, Field, Modal, PageHead, SearchBox, Select, Toolbar, dateShort, errText, money, qty, useDebounced, usePagedList, useOpenParam, useRowFilters, useRef_, ExportBtn } from "../pi-shared/InvUi";
import { History, KeyVals, LineEditor, ReasonDialog, StatusBadge, linesPayload, statusLabel, unitsFor } from "../pi-shared/PurchUi";
import { DocAutofill, bestMatch, similarity, pickUnit, numStr } from "../pi-shared/docExtract";
import { downloadInvoicePdf } from "../pi-shared/docPdf";

import { usePageState } from "../../utils/pageState";
const MATCH_TONE = { matched: "green", variance: "amber", unmatched: "red" };
const LINE_TEXT = { ok: "OK", not_on_po: "Not on the order", not_received: "Nothing received yet", over_billed: "Billed more than received", price_high: "Price above the order", tax_mismatch: "GST rate differs from the order" };
const FLAG_TEXT = { no_purchase_order: "Not linked to a purchase order", line_variance: "One or more lines differ from the order or receipts", stated_total_mismatch: "Total on the paper invoice differs from the calculated total" };
const today = () => new Date().toISOString().slice(0, 10);

export default function SupplierInvoices() {
  const { hasModulePermission } = useAuth();
  const { venueId } = useVenue();
  const { toast } = useToast();
  const canWrite = hasModulePermission("purchaseInvoices", "write");
  const canApprove = hasModulePermission("purchaseApprovals", "write");
  const canPay = hasModulePermission("purchasePayments", "write");
  const [status, setStatus] = usePageState("status", "");
  const [match, setMatch] = useState("");
  const [overdue, setOverdue] = useState(false);
  const [search, setSearch] = usePageState("search", "");
  const dSearch = useDebounced(search);
  const list = usePagedList("/finance/invoices", { status, match, search: dSearch, ...(overdue ? { overdue: "true" } : {}) });
  const rf = useRowFilters(list.rows, { supplier: "supplierName", date: "invoiceDate", dateLabel: "Invoice" });
  const items = useRef_("/inventory/items", { limit: 200 }, (d) => d.data);
  const suppliers = useRef_("/inventory/suppliers", { limit: 200 }, (d) => d.data);
  const [pos, setPos] = useState([]);
  const [form, setForm] = useState(null);
  const [detail, setDetail] = useState(null);
  const [ask, setAsk] = useState(null);
  const [credits, setCredits] = useState(null);
  const [busy, setBusy] = useState(false);
  const [docNotes, setDocNotes] = useState([]);

  const run = useCallback(async (fn, msg) => {
    setBusy(true);
    try { const r = await fn(); if (msg) toast.success(msg); list.reload(); return r; }
    catch (e) { toast.error(errText(e)); return null; }
    finally { setBusy(false); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list.reload, toast]);
  const open = useCallback(async (id) => { try { setDetail((await api.get(`/finance/invoices/${id}`)).data); } catch (e) { toast.error(errText(e)); } }, [toast]);
  const act = async (path, body = {}, msg) => { const r = await run(() => api.post(`/finance/invoices/${detail.id}/${path}`, body), msg); if (r) { setAsk(null); setCredits(null); open(detail.id); } };

  const openNew = async () => {
    try {
      const rows = (await api.get("/purchase/orders", { params: { limit: 200, ...(venueId ? { venueId } : {}) } })).data.data;
      setPos(rows.filter((p) => ["sent", "partially_received", "received", "closed"].includes(p.status)));
      setDocNotes([]);
      setForm({ poId: "", supplierId: "", invoiceNo: "", invoiceDate: today(), dueDate: "", freight: "", otherCharges: "", statedTotal: "", notes: "", lines: [] });
    } catch (e) { toast.error(errText(e)); }
  };
  const pickPo = async (poId) => {
    setForm((f) => ({ ...f, poId, lines: [] }));
    if (!poId) return;
    try {
      const b = (await api.get(`/finance/orders/${poId}/billable`)).data;
      setForm((f) => ({ ...f, poId, supplierId: b.supplierId, lines: b.lines.map((l) => ({ itemId: l.itemId, qty: String(l.billable), unit: l.unit, unitPrice: String(l.unitPrice), discountPct: l.discountPct ? String(l.discountPct) : "", gstRate: String(l.gstRate) })) }));
      if (!b.lines.length) toast.info?.("Nothing received on this order is left to invoice.");
    } catch (e) { toast.error(errText(e)); }
  };
  // Fill the form from an uploaded supplier invoice. Matches the supplier, then (when possible) the purchase order and its
  // received-not-yet-billed lines; products that are not in Inventory Items are listed for manual entry, never invented.
  const applyDoc = async (x) => {
    const notes = [];
    const sup = bestMatch(x.supplierName, suppliers, (s) => s.name, 0.6);
    if (x.supplierName && !sup) notes.push(`Supplier "${x.supplierName}" was not found — choose the supplier, or add them in Suppliers first.`);
    // a purchase order: the one printed on the invoice, else the best open order of this supplier whose lines match
    const mine = sup ? pos.filter((p) => p.supplierId === sup.id || similarity(p.supplierName, sup.name) > 0.8) : [];
    const scored = mine.map((p) => ({ p, score: (x.poNo && String(p.poNo).toLowerCase() === x.poNo.toLowerCase() ? 100 : 0) + x.lines.filter((l) => bestMatch(l.description, p.lines || [], (pl) => pl.itemName, 0.6)).length })).sort((a, b) => b.score - a.score);
    let poId = form.poId || (scored[0] && scored[0].score >= 1 ? scored[0].p.id : "");
    let lines = [];
    let supplierId = sup ? sup.id : form.supplierId;
    if (poId) {
      try {
        const b = (await api.get(`/finance/orders/${poId}/billable`)).data;
        supplierId = b.supplierId;
        lines = b.lines.map((l) => ({ itemId: l.itemId, qty: "", unit: l.unit, unitPrice: String(l.unitPrice), discountPct: l.discountPct ? String(l.discountPct) : "", gstRate: String(l.gstRate), _name: l.itemName }));
        if (!lines.length) { poId = ""; lines = []; notes.push("Nothing on that purchase order is left to invoice, so it was not linked."); }
      } catch { poId = ""; lines = []; }
    }
    const out = []; const taken = new Set();
    x.lines.forEach((dl) => {
      let line = null;
      if (poId) {
        const m = bestMatch(dl.description, lines.filter((l) => !taken.has(l.itemId)), (l) => l._name || (items.find((i) => i.id === l.itemId) || {}).name, 0.6);
        if (m) line = { ...m };
      }
      if (!line) {
        const it = bestMatch(dl.description, items.filter((i) => !taken.has(i.id)), (i) => i.name, 0.6);
        if (!it) { notes.push(`"${dl.description}"${dl.qty ? ` (${dl.qty}${dl.unit ? " " + dl.unit : ""})` : ""} is a new product — add it in Inventory Items, then add this line by hand.`); return; }
        line = { itemId: it.id, unit: it.purchaseUnit || it.baseUnit, gstRate: it.gstRate ?? "", unitPrice: "", discountPct: "" };
      }
      const item = items.find((i) => i.id === line.itemId);
      taken.add(line.itemId);
      out.push({ itemId: line.itemId, qty: numStr(dl.qty), unit: pickUnit(dl.unit, unitsFor(item), line.unit), unitPrice: dl.unitPrice != null ? numStr(dl.unitPrice) : line.unitPrice, discountPct: dl.discountPct != null ? numStr(dl.discountPct) : line.discountPct, gstRate: dl.gstRate != null ? numStr(dl.gstRate) : line.gstRate });
    });
    setForm((f) => ({ ...f, poId, supplierId: supplierId || f.supplierId, invoiceNo: x.invoiceNo || f.invoiceNo, invoiceDate: x.date || f.invoiceDate, dueDate: x.dueDate || f.dueDate, freight: x.freight != null ? numStr(x.freight) : f.freight, otherCharges: x.otherCharges != null ? numStr(x.otherCharges) : f.otherCharges, statedTotal: x.totalAmount != null ? numStr(x.totalAmount) : f.statedTotal, lines: out.length ? out : f.lines }));
    setDocNotes(notes);
    toast.success("Form filled from the invoice — please check every line before saving.");
  };
  const save = async (ev) => {
    ev.preventDefault();
    let lines;
    try { lines = linesPayload(form.lines, { price: true }); } catch (e) { toast.error(e.message); return; }
    if (!form.invoiceNo.trim()) { toast.error("Enter the supplier's invoice number"); return; }
    if (!form.poId && !form.supplierId) { toast.error("Choose a supplier or a purchase order"); return; }
    const body = { poId: form.poId || undefined, supplierId: form.supplierId, invoiceNo: form.invoiceNo, invoiceDate: form.invoiceDate, dueDate: form.dueDate || undefined, freight: Number(form.freight) || 0, otherCharges: Number(form.otherCharges) || 0, statedTotal: form.statedTotal === "" ? undefined : Number(form.statedTotal), notes: form.notes, lines };
    const r = await run(() => api.post("/finance/invoices", body, { params: { venueId } }), "Invoice recorded as a draft");
    if (r) { r.data.warnings?.forEach((w) => toast.error(w)); setForm(null); open(r.data.id); }
  };
  const tryApprove = async () => {
    setBusy(true);
    try { await api.post(`/finance/invoices/${detail.id}/approve`, {}); toast.success("Approved"); list.reload(); open(detail.id); }
    catch (e) {
      if (e?.response?.data?.code === "MATCH_VARIANCE") setAsk({ title: "Approve despite differences", path: "approve", label: "Why is it right to pay this invoice as it is?", confirmLabel: "Approve anyway", override: true });
      else toast.error(errText(e));
    } finally { setBusy(false); }
  };
  const loadCredits = async () => {
    try {
      const rows = (await api.get("/receiving/returns", { params: { status: "credited", supplierId: detail.supplierId, limit: 100, venueId: detail.venueId } })).data.data;
      setCredits(rows.filter((r) => !r.appliedInvoiceId));
    } catch (e) { toast.error(errText(e)); }
  };

  const columns = [
    { key: "docNo", label: "Ref", render: (r) => <>{r.docNo}</> },
    { key: "invoiceNo", label: "Supplier invoice" }, { key: "supplierName", label: "Supplier" },
    { key: "invoiceDate", label: "Date", render: (r) => dateShort(r.invoiceDate) },
    { key: "dueDate", label: "Due", render: (r) => <>{dateShort(r.dueDate)} {r.overdue && <Badge tone="red">overdue</Badge>}</> },
    { key: "payable", label: "Payable", num: true, render: (r) => money(r.payable) },
    { key: "outstanding", label: "Outstanding", num: true, render: (r) => (r.status === "approved" ? money(r.outstanding) : "—") },
    { key: "match", label: "Match", render: (r) => r.match ? <Badge tone={MATCH_TONE[r.match.status]}>{r.match.status}</Badge> : "—" },
    { key: "status", label: "Status", render: (r) => <><StatusBadge status={r.status} />{r.paymentStatus && <> <Badge tone={r.paymentStatus === "paid" ? "green" : r.paymentStatus === "partially_paid" ? "amber" : "grey"}>{statusLabel(r.paymentStatus)}</Badge></>}</> },
  ];

  useOpenParam(open);
  return (
    <div className="inner-page inv-page">
      <PageHead title="Supplier invoices" count={`${list.total} invoice(s)`}>
        <ExportBtn list={list} apply={rf.apply} columns={columns} name="supplier_invoices" sheet="Supplier invoices" />
        {canWrite && <Btn type="button" kind="primary" onClick={openNew}>+ Record invoice</Btn>}
      </PageHead>
      <div className="inv-stack">
        <Toolbar>
          <SearchBox placeholder=" Search ref, invoice no. or supplier" aria-label="Search" value={search} onChange={(e) => setSearch(e.target.value)} />
          <Select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All statuses</option>{["draft", "pending_approval", "approved", "rejected", "disputed", "cancelled"].map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}</Select>
          <Select aria-label="Match" value={match} onChange={(e) => setMatch(e.target.value)}><option value="">Any match</option><option value="matched">Matched</option><option value="variance">Variance</option><option value="unmatched">No order</option></Select>
          <label className="checkbox-item inv-check"><input type="checkbox" checked={overdue} onChange={(e) => setOverdue(e.target.checked)} />Overdue only</label>
          {rf.controls}
        </Toolbar>
        <DataTable detail="purchase/invoices" columns={columns} rows={rf.filtered} loading={list.loading} error={list.error} onRetry={list.reload} empty="No supplier invoices yet." more={list} />
      </div>

      {form && (
        <Modal wide title="Record supplier invoice" onClose={() => setForm(null)}
          footer={<><Btn type="button" kind="plain" onClick={() => setForm(null)}>Cancel</Btn><Btn type="submit" form="sinv-form" kind="primary" disabled={busy}>Save draft</Btn></>}>
          <form id="sinv-form" onSubmit={save}>
            <DocAutofill kind="invoice" toast={toast} disabled={busy} onExtracted={applyDoc} />
            {docNotes.length > 0 && <div className="inv-banner" role="status">{docNotes.map((n, i) => <div key={i}>{n}</div>)}</div>}
            <div className="inv-grid">
              <Field label="Purchase order" hint="Pick the order to prefill what was received and not yet invoiced."><Select value={form.poId} onChange={(e) => pickPo(e.target.value)}><option value="">No order (will show as unmatched)</option>{pos.map((p) => <option key={p.id} value={p.id}>{p.poNo} — {p.supplierName}</option>)}</Select></Field>
              <Field label="Supplier" required={!form.poId}><Select disabled={!!form.poId} value={form.supplierId} onChange={(e) => setForm({ ...form, supplierId: e.target.value })}><option value="">Choose supplier</option>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>
              <Field label="Supplier's invoice no." required><input className="inv-input" maxLength={60} value={form.invoiceNo} onChange={(e) => setForm({ ...form, invoiceNo: e.target.value })} /></Field>
              <Field label="Invoice date" required><DateInput value={form.invoiceDate} onChange={(e) => setForm({ ...form, invoiceDate: e.target.value })} /></Field>
              <Field label="Due date" hint="Leave blank to use the payment terms (e.g. Net 30)."><DateInput value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} /></Field>
              <Field label="Total printed on the invoice (₹)" hint="Optional cross-check against the calculated total."><input className="inv-input" inputMode="decimal" value={form.statedTotal} onChange={(e) => setForm({ ...form, statedTotal: e.target.value })} /></Field>
            </div>
            <div className="inv-section">Items (price per selected unit, before discount and GST)</div>
            <LineEditor items={items} value={form.lines} price onChange={(lines) => setForm({ ...form, lines })} />
            <div className="inv-grid">
              <Field label="Freight (₹)"><input className="inv-input" inputMode="decimal" value={form.freight} onChange={(e) => setForm({ ...form, freight: e.target.value })} /></Field>
              <Field label="Other charges (₹)"><input className="inv-input" inputMode="decimal" value={form.otherCharges} onChange={(e) => setForm({ ...form, otherCharges: e.target.value })} /></Field>
            </div>
            <div className="inv-hint">The server calculates tax, round-off and the total, then matches it against the order and receipts.</div>
          </form>
        </Modal>
      )}

      {detail && !form && (
        <Modal wide title={`${detail.docNo} — ${detail.invoiceNo}`} onClose={() => setDetail(null)}
          footer={<div className="inv-btnrow">
            <Btn type="button" kind="plain" onClick={() => downloadInvoicePdf(detail).catch((e) => toast.error(errText(e, "Could not create the PDF")))}>Download PDF</Btn>
            {["draft", "rejected", "disputed"].includes(detail.status) && canWrite && <Btn type="button" kind="primary" disabled={busy} onClick={() => act("submit", {}, "Submitted for approval")}>Submit for approval</Btn>}
            {detail.status === "pending_approval" && canApprove && <>
              <Btn type="button" kind="primary" disabled={busy} onClick={tryApprove}>Approve</Btn>
              <Btn type="button" kind="plain" onClick={() => setAsk({ title: "Mark as disputed", path: "dispute", label: "What is disputed with the supplier?" })}>Dispute</Btn>
              <Btn type="button" kind="danger" onClick={() => setAsk({ title: "Reject invoice", path: "reject", label: "Reason for rejection", danger: true })}>Reject</Btn></>}
            {detail.status === "approved" && canWrite && detail.outstanding > 0 && <Btn type="button" kind="plain" onClick={loadCredits}>Apply credit note</Btn>}
            {detail.status === "approved" && canPay && detail.payableNow > 0 && <span className="inv-muted">Record the payment under Supplier Payments.</span>}
            {["draft", "pending_approval", "rejected", "disputed", "approved"].includes(detail.status) && canWrite && <Btn type="button" kind="danger" onClick={() => setAsk({ title: "Cancel invoice", path: "cancel", label: "Reason for cancelling", danger: true })}>Cancel</Btn>}
          </div>}>
          <KeyVals rows={[["Status", <StatusBadge key="s" status={detail.status} />], ["Supplier", `${detail.supplierName}${detail.supplierGstin ? ` · ${detail.supplierGstin}` : ""}`], ["Order", detail.poNo || "None"], ["Invoice date", dateShort(detail.invoiceDate)], ["Due", dateShort(detail.dueDate)], ["Recorded by", detail.createdByName], ["Notes", detail.notes], ["Override reason", detail.overrideReason]]} />
          {detail.match && <div>
            <div className="inv-section">Three-way match: <Badge tone={MATCH_TONE[detail.match.status]}>{detail.match.status}</Badge></div>
            {detail.match.flags.map((f) => <div key={f} className="inv-banner" style={{ marginTop: 6 }}>{FLAG_TEXT[f] || f}</div>)}
            {detail.match.lines.length > 0 && <div className="inv-tablewrap"><table className="inv-table">
              <thead><tr><th>Item</th><th className="inv-num">Received, not yet billed</th><th className="inv-num">Invoiced</th><th className="inv-num">Order price</th><th className="inv-num">Invoice price</th><th>Result</th></tr></thead>
              <tbody>{detail.match.lines.map((l) => (<tr key={l.itemId}><td>{detail.lines.find((x) => x.itemId === l.itemId)?.itemName || l.itemId}</td><td className="inv-num">{qty(l.billable)} {detail.lines.find((x) => x.itemId === l.itemId)?.unit}</td><td className="inv-num">{qty(l.invoiced)} {detail.lines.find((x) => x.itemId === l.itemId)?.unit}</td><td className="inv-num">{money(l.poNetPrice)}</td><td className="inv-num">{money(l.invoiceNetPrice)}</td><td><Badge tone={l.status === "ok" ? "green" : "amber"}>{LINE_TEXT[l.status] || l.status}</Badge></td></tr>))}</tbody>
            </table></div>}
            <div className="inv-hint">Prices are per base unit after discount, before GST. Quantities are the order's received quantity minus what other invoices already bill.</div>
          </div>}
          <div className="inv-tablewrap"><table className="inv-table">
            <thead><tr><th>Item</th><th className="inv-num">Qty</th><th className="inv-num">Price</th><th className="inv-num">Disc</th><th className="inv-num">GST</th><th className="inv-num">Total</th></tr></thead>
            <tbody>{detail.lines.map((l) => (<tr key={l.itemId}><td>{l.itemName}</td><td className="inv-num">{qty(l.qty)} {l.unit}</td><td className="inv-num">{money(l.unitPrice)}</td><td className="inv-num">{l.discountPct}%</td><td className="inv-num">{l.gstRate}%</td><td className="inv-num">{money(l.total)}</td></tr>))}</tbody>
          </table></div>
          <div className="inv-totals">
            <div><span>Taxable value</span><span>{money(detail.totals.taxable)}</span></div>
            {detail.taxSplit?.type === "intra" ? <><div><span>CGST</span><span>{money(detail.taxSplit.cgst)}</span></div><div><span>SGST</span><span>{money(detail.taxSplit.sgst)}</span></div></> : detail.taxSplit?.type === "inter" ? <div><span>IGST</span><span>{money(detail.taxSplit.igst)}</span></div> : <div><span>GST</span><span>{money(detail.totals.tax)}</span></div>}
            {detail.totals.freight > 0 && <div><span>Freight</span><span>{money(detail.totals.freight)}</span></div>}
            {detail.totals.other > 0 && <div><span>Other charges</span><span>{money(detail.totals.other)}</span></div>}
            <div><span>Round-off</span><span>{money(detail.totals.roundOff)}</span></div>
            <div className="inv-grand"><span>Invoice total</span><span>{money(detail.totals.grandTotal)}</span></div>
            {detail.statedTotal !== null && <div><span>Printed total</span><span>{money(detail.statedTotal)}</span></div>}
            {detail.creditsApplied > 0 && <div><span>Credit notes</span><span>−{money(detail.creditsApplied)}</span></div>}
            {detail.status === "approved" && <><div><span>Paid</span><span>{money(detail.paid)}</span></div><div className="inv-grand"><span>Outstanding</span><span>{money(detail.outstanding)}</span></div></>}
          </div>
          {detail.payments?.length > 0 && <div><div className="inv-section">Payments</div><ul className="inv-history">{detail.payments.map((p) => <li key={p.id}>{p.payNo} — {money(p.amount)} by {statusLabel(p.method)}{p.reference ? ` (${p.reference})` : ""} · <StatusBadge status={p.status} /></li>)}</ul></div>}
          {detail.credits?.length > 0 && <div><div className="inv-section">Credit notes applied</div><ul className="inv-history">{detail.credits.map((c) => <li key={c.id}>{c.creditNoteNo} ({c.returnNo}) — {money(c.amount)}</li>)}</ul></div>}
          <History entries={detail.history} />
        </Modal>
      )}

      {ask && <ReasonDialog title={ask.title} label={ask.label} danger={ask.danger} confirmLabel={ask.confirmLabel} busy={busy} onClose={() => setAsk(null)}
        onSubmit={(t) => act(ask.path, ask.override ? { overrideReason: t } : { reason: t }, "Done")} />}
      {credits && (
        <Modal title="Apply a supplier credit note" onClose={() => setCredits(null)} footer={<Btn type="button" kind="plain" onClick={() => setCredits(null)}>Close</Btn>}>
          {credits.length === 0 ? <div className="inv-muted">No unapplied credit notes from this supplier. Record one on a dispatched supplier return first.</div> : credits.map((r) => (
            <div key={r.id} className="inv-row" style={{ justifyContent: "space-between", alignItems: "center" }}>
              <span>{r.creditNoteNo} — {r.returnNo} — {money(r.creditAmount)}</span>
              <Btn type="button" kind="primary" sm disabled={busy} onClick={async () => { const x = await run(() => api.post(`/finance/invoices/${detail.id}/apply-credit`, { returnId: r.id }), "Credit applied"); if (x) { setCredits(null); open(detail.id); } }}>Apply</Btn>
            </div>))}
        </Modal>
      )}
    </div>
  );
}
