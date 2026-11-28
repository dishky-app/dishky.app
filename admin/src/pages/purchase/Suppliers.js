/** Suppliers.js — supplier master (list, create/edit, block/deactivate). */
import React, { useEffect, useState } from "react";
import api from "../../api";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../useToast";
import { compressImage } from "../../utils/imageCompress";
import { ReasonDialog } from "../pi-shared/PurchUi";
import { Badge, Btn, DataTable, Field, Modal, PageHead, SearchBox, Select, Toolbar, dateShort, errText, money, useDebounced, usePagedList, useOpenParam, ExportBtn } from "../pi-shared/InvUi";

import { usePageState } from "../../utils/pageState";
const TONE = { active: "green", inactive: "grey", blocked: "red" };
const TYPES = ["manufacturer", "wholesaler", "distributor", "retailer", "farmer", "service", "other"];
const EMPTY = {
  name: "", code: "", type: "wholesaler", typeOther: "", contactPerson: "", phone: "", whatsapp: "", email: "", gstin: "", pan: "", otherTaxes: [],
  billingAddress: "", deliveryAddress: "", city: "", state: "", pincode: "", paymentTerms: "", creditLimit: "", creditEnabled: false, creditGraceDays: "5",
  leadTimeDays: "", minOrderValue: "", notes: "", bank: { accountName: "", bankName: "", branch: "", ifsc: "", accountType: "", upi: "", accountNumber: "" },
};

const MAX_PASSBOOK_BYTES = 5 * 1024 * 1024; // the server rejects larger files

const readAsDataUrl = (file) => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(r.result);
  r.onerror = () => reject(new Error("Could not read the file"));
  r.readAsDataURL(file);
});

export function SupplierForm({ supplier, onClose, onSaved, inline = false }) {
  const { toast } = useToast();
  const editing = !!supplier;
  const [f, setF] = useState(() => supplier
    ? { ...EMPTY, ...supplier, otherTaxes: (supplier.otherTaxes || []).map((t) => ({ name: t.name, pct: String(t.pct) })), creditLimit: supplier.creditLimit || "", creditEnabled: !!supplier.creditEnabled, creditGraceDays: String(supplier.creditGraceDays ?? 5), minOrderValue: supplier.minOrderValue || "", leadTimeDays: supplier.leadTimeDays || "", bank: { ...EMPTY.bank, ...supplier.bank, accountNumber: "" } }
    : EMPTY);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [showNo, setShowNo] = useState(false);
  // Passbook copy: { name, type, data (data URL) } or null. Only sent to the server when it was changed here.
  const [passbook, setPassbook] = useState(null);
  const [passbookChanged, setPassbookChanged] = useState(false);
  // The full account number and the passbook are kept server-side with the bank details; fetch them only when editing a supplier that has either.
  useEffect(() => {
    if (!editing || !(supplier.bank?.hasAccountNumber || supplier.bank?.hasPassbook)) return;
    let live = true;
    api.get(`/inventory/suppliers/${supplier.id}/bank`)
      .then(({ data }) => { if (live) { setF((p) => ({ ...p, bank: { ...p.bank, accountNumber: data.accountNumber } })); setPassbook(data.passbook || null); } })
      .catch(() => {});
    return () => { live = false; };
  }, [editing, supplier]);

  const pickPassbook = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const isImage = file.type.startsWith("image/");
    if (!isImage && file.type !== "application/pdf") { toast.error("Passbook must be an image or a PDF"); return; }
    try {
      let data;
      if (isImage) data = await compressImage(file, { maxSide: 1600, quality: 0.85 });
      else {
        if (file.size > MAX_PASSBOOK_BYTES) { toast.error("Passbook file is too large (max 5 MB)"); return; }
        data = await readAsDataUrl(file);
      }
      setPassbook({ name: file.name, type: isImage ? "image/jpeg" : file.type, data });
      setPassbookChanged(true);
    } catch (err) { toast.error(errText(err, "Could not read the file")); }
  };
  const removePassbook = () => { setPassbook(null); setPassbookChanged(true); };
  const set = (k) => (e) => { setF((p) => ({ ...p, [k]: e.target.value })); setErrors((p) => ({ ...p, [k]: "" })); };
  const setBank = (k) => (e) => setF((p) => ({ ...p, bank: { ...p.bank, [k]: e.target.value } }));
  // account number: digits only, as typed or pasted
  const setAccountNo = (e) => { const v = e.target.value.replace(/\D/g, "").slice(0, 18); setF((p) => ({ ...p, bank: { ...p.bank, accountNumber: v } })); setErrors((p) => ({ ...p, accountNumber: "" })); };

  const validate = () => {
    const e = {};
    if (!f.name.trim()) e.name = "Name is required";
    if (f.gstin && !/^\d{2}[A-Za-z]{5}\d{4}[A-Za-z][1-9A-Za-z]Z[0-9A-Za-z]$/.test(f.gstin)) e.gstin = "Not a valid GSTIN";
    if (f.pan && !/^[A-Za-z]{5}\d{4}[A-Za-z]$/.test(f.pan)) e.pan = "Not a valid PAN";
    if (f.type === "other" && !f.typeOther.trim()) e.typeOther = "Say what kind of supplier this is";
    if (f.bank.accountNumber && !/^\d{9,18}$/.test(f.bank.accountNumber)) e.accountNumber = "Account number must be numbers only, 9 to 18 digits";
    if (f.bank.ifsc && !/^[A-Za-z]{4}0[A-Za-z0-9]{6}$/.test(f.bank.ifsc)) e.ifsc = "IFSC looks like SBIN0001234";
    const badTax = f.otherTaxes.findIndex((t) => (t.name.trim() || t.pct !== "") && (!t.name.trim() || !(Number(t.pct) >= 0 && Number(t.pct) <= 100) || t.pct === ""));
    if (badTax >= 0) e.otherTaxes = `Tax ${badTax + 1}: give a name and a % between 0 and 100`;
    if (f.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email)) e.email = "Not a valid email";
    if (f.creditEnabled && !(Number(f.creditLimit) > 0)) e.creditLimit = "Set a credit limit greater than zero";
    if (f.creditEnabled && (!/^\d{1,2}$/.test(String(f.creditGraceDays)) || Number(f.creditGraceDays) > 30)) e.creditGraceDays = "0 to 30 days";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = async (ev) => {
    ev.preventDefault();
    if (!validate()) return;
    setBusy(true);
    try {
      const body = { ...f };
      if (!editing && !body.code) delete body.code;
      delete body.id; delete body.status; delete body.createdAt; delete body.updatedAt; delete body.statusReason;
      body.creditGraceDays = Number(body.creditGraceDays) || 0;
      body.otherTaxes = f.otherTaxes.filter((t) => t.name.trim()).map((t) => ({ name: t.name.trim(), pct: Number(t.pct) }));
      if (body.type !== "other") body.typeOther = "";
      body.bank = { ...body.bank };
      delete body.bank.accountLast4; delete body.bank.hasAccountNumber; delete body.bank.hasPassbook; delete body.bank.passbookName;
      if (passbookChanged) body.bank.passbook = passbook ? { name: passbook.name, data: passbook.data } : null;
      if (!body.bank.accountNumber) delete body.bank.accountNumber;
      const { data } = editing ? await api.patch(`/inventory/suppliers/${supplier.id}`, body) : await api.post("/inventory/suppliers", body);
      toast.success(editing ? "Supplier updated" : `Supplier ${data.code} created`);
      onSaved();
    } catch (e) { toast.error(errText(e)); } finally { setBusy(false); }
  };

  return (
    <Modal title={editing ? `Edit ${supplier.name}` : "New supplier"} onClose={onClose} wide inline={inline}
      footer={<>
        <Btn type="button" kind="plain" onClick={onClose}>Cancel</Btn>
        <Btn type="submit" form="inv-supplier-form" kind="primary" disabled={busy}>{busy ? "Saving…" : "Save supplier"}</Btn>
      </>}>
      <form id="inv-supplier-form" onSubmit={submit} noValidate>
        <div className="inv-grid">
          <Field label="Supplier name" required error={errors.name} full><input className={`inv-input${errors.name ? " inv-invalid" : ""}`} value={f.name} onChange={set("name")} maxLength={200} /></Field>
          <Field label="Supplier code" hint={editing ? "Cannot be changed" : "Leave blank to auto-generate"}><input className="inv-input" value={f.code} onChange={set("code")} disabled={editing} maxLength={20} /></Field>
          <Field label="Type"><Select value={f.type} onChange={set("type")}>{TYPES.map((t) => <option key={t} value={t}>{t}</option>)}</Select></Field>
          {f.type === "other" && <Field label="Specify supplier type" required error={errors.typeOther}><input className={`inv-input${errors.typeOther ? " inv-invalid" : ""}`} value={f.typeOther} onChange={set("typeOther")} maxLength={60} /></Field>}
          <Field label="Contact person"><input className="inv-input" value={f.contactPerson} onChange={set("contactPerson")} /></Field>
          <Field label="Phone"><input className="inv-input" inputMode="tel" value={f.phone} onChange={set("phone")} /></Field>
          <Field label="WhatsApp number"><input className="inv-input" inputMode="tel" value={f.whatsapp} onChange={set("whatsapp")} /></Field>
          <Field label="Email" error={errors.email}><input className={`inv-input${errors.email ? " inv-invalid" : ""}`} type="email" value={f.email} onChange={set("email")} /></Field>
          <Field label="GSTIN" error={errors.gstin}><input className={`inv-input${errors.gstin ? " inv-invalid" : ""}`} value={f.gstin} onChange={set("gstin")} maxLength={15} /></Field>
          <Field label="PAN" error={errors.pan}><input className={`inv-input${errors.pan ? " inv-invalid" : ""}`} value={f.pan} onChange={set("pan")} maxLength={10} /></Field>
          <Field label="Billing address" full><textarea className="inv-textarea" value={f.billingAddress} onChange={set("billingAddress")} /></Field>
          <Field label="Delivery address" full><textarea className="inv-textarea" value={f.deliveryAddress} onChange={set("deliveryAddress")} /></Field>
          <Field label="City"><input className="inv-input" value={f.city} onChange={set("city")} /></Field>
          <Field label="State"><input className="inv-input" value={f.state} onChange={set("state")} /></Field>
          <Field label="PIN code"><input className="inv-input" inputMode="numeric" value={f.pincode} onChange={set("pincode")} maxLength={12} /></Field>
          <Field label="Payment terms"><input className="inv-input" placeholder="e.g. Net 15" value={f.paymentTerms} onChange={set("paymentTerms")} /></Field>
          <div className="inv-section inv-full">Other taxes</div>
          <div className="inv-full">
            {f.otherTaxes.map((t, i) => (
              <div key={i} className="inv-row inv-tax-row">
                <Field label={`Tax name ${i + 1}`}><input className="inv-input" placeholder="e.g. Cess, TCS" maxLength={60} value={t.name} onChange={(e) => setF((p) => ({ ...p, otherTaxes: p.otherTaxes.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) }))} /></Field>
                <Field label="Tax %"><input className="inv-input inv-w90" inputMode="decimal" placeholder="0" value={t.pct} onChange={(e) => { const v = e.target.value.replace(/[^\d.]/g, ""); setF((p) => ({ ...p, otherTaxes: p.otherTaxes.map((x, j) => (j === i ? { ...x, pct: v } : x)) })); }} /></Field>
                <Btn type="button" kind="danger" sm onClick={() => setF((p) => ({ ...p, otherTaxes: p.otherTaxes.filter((_, j) => j !== i) }))}>Remove</Btn>
              </div>
            ))}
            {errors.otherTaxes && <div className="inv-error" role="alert">{errors.otherTaxes}</div>}
            <Btn type="button" kind="plain" sm onClick={() => setF((p) => ({ ...p, otherTaxes: [...p.otherTaxes, { name: "", pct: "" }] }))}>+ Add tax</Btn>
          </div>
          <div className="inv-section inv-full">Credit purchases</div>
          <Field label="Buy on credit" hint="Orders marked “credit” draw on the fund limit below and are repaid by a monthly settlement."><label className="checkbox-item inv-check"><input type="checkbox" checked={f.creditEnabled} onChange={(e) => setF((p) => ({ ...p, creditEnabled: e.target.checked }))} /> Allow purchases on credit</label></Field>
          {f.creditEnabled && <>
            <Field label="Credit fund limit (₹)" error={errors.creditLimit} hint="Most this supplier may be owed at any time. Settlement is due when it is reached."><input className="inv-input" inputMode="decimal" value={f.creditLimit} onChange={set("creditLimit")} /></Field>
            <Field label="Grace days after month end" error={errors.creditGraceDays} hint="Settlement for a month is overdue this many days after it ends."><input className="inv-input" inputMode="numeric" value={f.creditGraceDays} onChange={set("creditGraceDays")} maxLength={2} /></Field>
          </>}
          <div className="inv-section inv-full">Other terms</div>
          <Field label="Lead time (days)"><input className="inv-input" inputMode="numeric" value={f.leadTimeDays} onChange={set("leadTimeDays")} /></Field>
          <Field label="Minimum order value (₹)"><input className="inv-input" inputMode="decimal" value={f.minOrderValue} onChange={set("minOrderValue")} /></Field>
          <div className="inv-section inv-full">Bank details</div>
          <Field label="Account holder name"><input className="inv-input" value={f.bank.accountName} onChange={setBank("accountName")} /></Field>
          <Field label="Account number" error={errors.accountNumber} hint="Numbers only, 9 to 18 digits. Stored encrypted. Shown only to people who can edit suppliers.">
            <div className="inv-row">
              <input className={`inv-input${errors.accountNumber ? " inv-invalid" : ""}`} type={showNo ? "text" : "password"} inputMode="numeric" autoComplete="off" value={f.bank.accountNumber} onChange={setAccountNo} maxLength={18} />
              <Btn type="button" kind="plain" sm onClick={() => setShowNo((v) => !v)}>{showNo ? "Hide" : "Show"}</Btn>
            </div>
          </Field>
          <Field label="Bank name"><input className="inv-input" value={f.bank.bankName} onChange={setBank("bankName")} /></Field>
          <Field label="Branch"><input className="inv-input" value={f.bank.branch} onChange={setBank("branch")} /></Field>
          <Field label="IFSC code" error={errors.ifsc}><input className={`inv-input${errors.ifsc ? " inv-invalid" : ""}`} value={f.bank.ifsc} onChange={setBank("ifsc")} maxLength={11} /></Field>
          <Field label="Account type"><Select value={f.bank.accountType} onChange={setBank("accountType")}><option value="">—</option><option value="savings">Savings</option><option value="current">Current</option><option value="cc">Cash credit</option><option value="other">Other</option></Select></Field>
          <Field label="UPI ID" full><input className="inv-input" value={f.bank.upi} onChange={setBank("upi")} placeholder="name@bank" /></Field>
          <Field label="Passbook" full hint="Passbook page or cancelled cheque — image or PDF, up to 5 MB. Kept with the bank details.">
            <div>
              <div className="file-wrap">
                <input type="file" accept="image/*,application/pdf" className="file-input" aria-label="Choose passbook file" onChange={pickPassbook} />
                <div className="file-label">{passbook ? `✔ ${passbook.name}` : "Choose passbook file"}</div>
              </div>
              {passbook && (
                <div className="inv-file-preview">
                  {passbook.type.startsWith("image/") || passbook.data.startsWith("data:image/") ? <img src={passbook.data} alt="Passbook preview" /> : <span className="inv-file-chip">PDF · {passbook.name}</span>}
                  <Btn type="button" kind="danger" sm onClick={removePassbook}>Remove</Btn>
                </div>
              )}
            </div>
          </Field>
          <Field label="Internal notes" full><textarea className="inv-textarea" value={f.notes} onChange={set("notes")} /></Field>
        </div>
      </form>
    </Modal>
  );
}

export default function Suppliers() {
  const { hasModulePermission } = useAuth();
  const { toast } = useToast();
  const canWrite = hasModulePermission("suppliers", "write");
  const [search, setSearch] = usePageState("search", "");
  const [status, setStatus] = usePageState("status", "");
  const q = useDebounced(search);
  const list = usePagedList("/inventory/suppliers", { search: q, status });
  const [editing, setEditing] = useState(null); // null | {} (new) | supplier
  const [credit, setCredit] = useState({}); // supplierId -> credit position (for the Credit column tooltip)
  const loadCredit = () => api.get("/finance/credit/accounts")
    .then(({ data }) => setCredit(Object.fromEntries((data.data || []).map((a) => [a.supplierId, a]))))
    .catch(() => setCredit({}));
  useEffect(() => { loadCredit(); }, []);

  const [blocking, setBlocking] = useState(null); // supplier waiting for its block reason (popup)
  const setSupplierStatus = async (s, next, reason = "") => {
    if (next === "blocked" && !reason) { setBlocking(s); return; }
    try {
      await api.post(`/inventory/suppliers/${s.id}/status`, { status: next, reason });
      toast.success(`${s.name} is now ${next}`);
      setBlocking(null);
      list.reload();
    } catch (e) { toast.error(errText(e)); }
  };

  // Every credit detail of a supplier, shown when hovering its Credit cell. Owed / available / settle-by come from the
  // credit accounts report (needs payments access; when that is not available only the supplier's own terms show).
  const creditTip = (s) => {
    if (!s.creditEnabled) return null;
    const a = credit[s.id];
    const rows = [["Credit", "Allowed"], ["Credit fund limit", money(s.creditLimit)], ["Grace days after month end", `${s.creditGraceDays ?? 5} day(s)`]];
    if (s.paymentTerms) rows.push(["Payment terms", s.paymentTerms]);
    if (a) {
      rows.push(["Owed now", money(a.outstanding)], ["Available", money(a.available)], ["Limit used", `${a.utilizationPct ?? 0}%`], ["Settle by", a.dueDate ? dateShort(a.dueDate) : "—"]);
      if (a.settleNow) rows.push(["Settlement", "Due now"]);
    }
    return rows;
  };

  const columns = [
    { key: "code", label: "Code", render: (s) => <span className="inv-strong">{s.code}</span> },
    { key: "name", label: "Supplier", render: (s) => <div><div className="inv-strong">{s.name}</div><div className="inv-muted">{s.contactPerson || (s.type === "other" && s.typeOther ? s.typeOther : s.type)}</div></div> },
    { key: "phone", label: "Phone", render: (s) => s.phone || "—" },
    { key: "gstin", label: "GSTIN", render: (s) => s.gstin || "—" },
    { key: "terms", label: "Terms", render: (s) => s.paymentTerms || "—" },
    { key: "credit", label: "Credit", num: true, render: (s) => (s.creditEnabled ? money(s.creditLimit) : <span className="inv-muted">Cash only</span>), sortValue: (s) => (s.creditEnabled ? s.creditLimit : -1), tip: creditTip },
    { key: "status", label: "Status", render: (s) => <Badge tone={TONE[s.status]}>{s.status}</Badge> },
    ...(canWrite ? [{ key: "act", label: "", render: (s) => (
      <span style={{ display: "flex", gap: 6 }}>
        <Btn type="button" kind="plain" sm onClick={() => setEditing(s)}>Edit</Btn>
        {s.status !== "active" && <Btn type="button" kind="plain" sm onClick={() => setSupplierStatus(s, "active")}>Activate</Btn>}
        {s.status === "active" && <Btn type="button" kind="plain" sm onClick={() => setSupplierStatus(s, "inactive")}>Deactivate</Btn>}
        {s.status !== "blocked" && <Btn type="button" kind="danger" sm onClick={() => setSupplierStatus(s, "blocked")}>Block</Btn>}
      </span>) }] : []),
  ];

  useOpenParam(async (id) => { try { setEditing((await api.get(`/inventory/suppliers/${id}`)).data); } catch { /* record not found */ } });
  return (
    <div className="inner-page inv-page">
      <PageHead title="Suppliers" count={`${list.total} supplier(s)`}>
        <ExportBtn list={list} columns={columns} name="suppliers" sheet="Suppliers" />
        {canWrite && <Btn type="button" kind="primary" onClick={() => setEditing({})}>+ New supplier</Btn>}
      </PageHead>
      <div className="inv-stack">
        <Toolbar>
          <SearchBox placeholder=" Search name, code, phone, GSTIN" aria-label="Search suppliers" value={search} onChange={(e) => setSearch(e.target.value)} />
          <Select aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option><option value="blocked">Blocked</option>
          </Select>
        </Toolbar>
        <DataTable detail="purchase/suppliers" columns={columns} rows={list.rows} loading={list.loading} error={list.error} onRetry={list.reload} empty="No suppliers yet. Add your first supplier to start purchasing." more={list} />
      </div>
      {blocking && <ReasonDialog title={`Block ${blocking.name}?`} label="Reason for blocking" confirmLabel="Block supplier" danger onClose={() => setBlocking(null)} onSubmit={(t) => setSupplierStatus(blocking, "blocked", t)} />}
      {editing && <SupplierForm supplier={editing.id ? editing : null} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); list.reload(); loadCredit(); }} />}
    </div>
  );
}
