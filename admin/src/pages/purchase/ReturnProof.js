/** ReturnProof.js — proof of return (photos of the goods, dispatch slip …) + the in-page editor of a draft return. */
import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../api";
import { useToast } from "../../useToast";
import { compressImage } from "../../utils/imageCompress";
import FilePreviewLink from "../../components/FilePreviewLink";
import { Btn, Field, Modal, Select, errText, qty } from "../pi-shared/InvUi";
import { statusLabel } from "../pi-shared/PurchUi";

export const MAX_PROOFS = 5;
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const CATS = ["damaged", "expired", "quality", "wrong_item", "short_shelf_life", "excess", "other"];

const readAsDataUrl = (file) => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(r.result);
  r.onerror = () => reject(new Error("Could not read the file"));
  r.readAsDataURL(file);
});

/** Controlled multi-file picker: value = [{ name, type, data }], images are compressed, PDFs up to 5 MB. */
export function ProofPicker({ value, onChange, disabled = false }) {
  const { toast } = useToast();
  const pick = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    const next = [...value];
    for (const file of files) {
      if (next.length >= MAX_PROOFS) { toast.error(`At most ${MAX_PROOFS} proof files`); break; }
      const isImage = file.type.startsWith("image/");
      if (!isImage && file.type !== "application/pdf") { toast.error(`${file.name}: proof must be an image or a PDF`); continue; }
      try {
        let data;
        if (isImage) data = await compressImage(file, { maxSide: 1600, quality: 0.85 });
        else if (file.size > MAX_FILE_BYTES) { toast.error(`${file.name} is too large (max 5 MB)`); continue; }
        else data = await readAsDataUrl(file);
        next.push({ name: file.name, type: isImage ? "image/jpeg" : file.type, data });
      } catch (err) { toast.error(errText(err, "Could not read the file")); }
    }
    onChange(next);
  };
  return (
    <div>
      <div className="file-wrap">
        <input type="file" multiple accept="image/*,application/pdf" className="file-input" aria-label="Choose proof of return" onChange={pick} disabled={disabled || value.length >= MAX_PROOFS} />
        <div className="file-label">{value.length ? `${value.length} file(s) chosen — add more` : "Choose proof of return (photos / PDF)"}</div>
      </div>
      {value.length > 0 && (
        <div className="inv-file-preview">
          {value.map((p, i) => (
            <div key={`${p.name}-${i}`} className="inv-proof-item">
              {(p.type || "").startsWith("image/") || String(p.data).startsWith("data:image/") ? <img src={p.data} alt={`Proof ${i + 1}`} /> : <span className="inv-file-chip">PDF · {p.name}</span>}
              <Btn type="button" kind="danger" sm onClick={() => onChange(value.filter((_, j) => j !== i))}>Remove</Btn>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** Details-page section: the saved proof files, and (with write access) add / remove and save them. */
export function ReturnProofs({ ret, onSaved, canWrite = true }) {
  const { toast } = useToast();
  const saved = ret.proofs || [];
  const [files, setFiles] = useState(saved);
  const [busy, setBusy] = useState(false);
  useEffect(() => { setFiles(ret.proofs || []); }, [ret]);
  const dirty = JSON.stringify(files.map((f) => f.name + (f.data || "").length)) !== JSON.stringify(saved.map((f) => f.name + (f.data || "").length));
  const save = async () => {
    setBusy(true);
    try { await api.put(`/receiving/returns/${ret.id}/proofs`, { proofs: files.map((f) => ({ name: f.name, data: f.data })) }); toast.success("Proof saved"); onSaved && onSaved(); }
    catch (e) { toast.error(errText(e)); } finally { setBusy(false); }
  };
  const editable = canWrite && ret.status !== "cancelled";
  if (!editable && !saved.length) return null;
  return (
    <div className="horizontal-form-group">
      <div className="section">
        <div className="section-title"><span>Proof of return</span></div>
        {editable ? (
          <>
            <ProofPicker value={files} onChange={setFiles} disabled={busy} />
            {dirty && <div className="inv-btnrow" style={{ marginTop: 10 }}><Btn type="button" kind="primary" disabled={busy} onClick={save}>{busy ? "Saving…" : "Save proof"}</Btn><Btn type="button" kind="plain" disabled={busy} onClick={() => setFiles(saved)}>Discard changes</Btn></div>}
          </>
        ) : (
          <div className="inv-file-preview">{saved.map((p, i) => <FilePreviewLink key={i} href={p.data} download={p.name} label={p.name} />)}</div>
        )}
      </div>
    </div>
  );
}

/** Header button on the details page: approvals / dispatch / credit note still happen on the Returns screen. */
export function ReturnHeader({ doc }) {
  const navigate = useNavigate();
  if (["credited", "cancelled"].includes(doc.status)) return null;
  return <Btn type="button" kind="plain" onClick={() => navigate(`/purchase/returns?open=${doc.id}`)}>Workflow actions</Btn>;
}

/** In-page editor for a draft / rejected return (reason, notes, quantities, proof). Same layout as the other edit screens. */
export function ReturnEditor({ ret, onClose, onSaved }) {
  const { toast } = useToast();
  const [f, setF] = useState({ reasonCategory: ret.reasonCategory, returnReason: ret.returnReason || "", notes: ret.notes || "", vehicleNo: ret.vehicleNo || "" });
  const [lines, setLines] = useState(() => ret.lines.map((l) => ({ ...l, qty: String(l.qty) })));
  const [proofs, setProofs] = useState(ret.proofs || []);
  const [caps, setCaps] = useState({});
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const loadCaps = useCallback(async () => {
    if (!ret.poId) return;
    try { setCaps(Object.fromEntries((await api.get("/receiving/returns/returnable", { params: { poId: ret.poId, excludeReturnId: ret.id } })).data.map((c) => [c.itemId, c]))); } catch { /* limits are enforced on the server too */ }
  }, [ret.poId, ret.id]);
  useEffect(() => { loadCaps(); }, [loadCaps]);

  const submit = async (ev) => {
    ev.preventDefault();
    if (!f.returnReason.trim()) { setErr("Say why the goods are being returned"); return; }
    const out = lines.filter((l) => Number(l.qty) > 0).map((l) => ({ itemId: l.itemId, qty: Number(l.qty), unit: l.unit, source: l.source, locationId: l.locationId, batchNo: l.batchNo, reason: l.reason }));
    if (!out.length) { toast.error("Enter a quantity to return"); return; }
    setBusy(true);
    try {
      await api.patch(`/receiving/returns/${ret.id}`, { ...f, returnReason: f.returnReason.trim(), lines: out, proofs: proofs.map((p) => ({ name: p.name, data: p.data })) });
      toast.success("Return updated");
      onSaved();
    } catch (e) { toast.error(errText(e)); } finally { setBusy(false); }
  };

  return (
    <Modal inline title={`Edit ${ret.returnNo}`} onClose={onClose}
      footer={<><Btn type="button" kind="plain" onClick={onClose}>Cancel</Btn><Btn type="submit" form="ret-edit-form" kind="primary" disabled={busy}>{busy ? "Saving…" : "Save changes"}</Btn></>}>
      <form id="ret-edit-form" onSubmit={submit} noValidate>
        <div className="inv-grid">
          <Field label="Supplier"><div className="inv-muted" style={{ paddingTop: 8 }}><b>{ret.supplierName}</b>{ret.poNo ? ` · ${ret.poNo}` : ""}</div></Field>
          <Field label="Reason"><Select value={f.reasonCategory} onChange={(e) => setF({ ...f, reasonCategory: e.target.value })}>{CATS.map((c) => <option key={c} value={c}>{statusLabel(c)}</option>)}</Select></Field>
          <Field label="Reason for returning" required error={err} full><textarea className="inv-textarea" maxLength={1000} value={f.returnReason} onChange={(e) => { setF({ ...f, returnReason: e.target.value }); setErr(""); }} /></Field>
          <Field label="Vehicle no."><input className="inv-input" maxLength={40} value={f.vehicleNo} onChange={(e) => setF({ ...f, vehicleNo: e.target.value })} /></Field>
          <div className="inv-section inv-full">Items</div>
          <div className="inv-full">
            {lines.map((l, i) => (
              <div key={i} className="inv-row">
                <Field label="Item"><div className="inv-muted" style={{ paddingTop: 8 }}><b>{l.itemName}</b></div></Field>
                <Field label={`Qty (${l.unit})`} hint={caps[l.itemId] ? `Max ${qty(caps[l.itemId].max)} ${l.unit}` : undefined}>
                  <input className="inv-input inv-w90" inputMode="decimal" value={l.qty} onChange={(e) => {
                    let v = e.target.value.replace(/[^\d.]/g, ""); const m = caps[l.itemId] ? caps[l.itemId].max : null;
                    if (m != null && Number(v) > m) { v = String(m); toast.error(`Only ${qty(m)} ${l.unit} of ${l.itemName} can be returned on this order`); }
                    setLines(lines.map((x, j) => (j === i ? { ...x, qty: v } : x)));
                  }} />
                </Field>
              </div>
            ))}
          </div>
          <Field label="Proof of return" full hint={`Photos of the goods or the dispatch slip — images or PDF, up to ${MAX_PROOFS} files of 5 MB.`}><ProofPicker value={proofs} onChange={setProofs} /></Field>
          <Field label="Notes" full><textarea className="inv-textarea" maxLength={2000} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
        </div>
      </form>
    </Modal>
  );
}
