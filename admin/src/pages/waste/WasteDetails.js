/**
 * WasteDetails.js — Dishky Admin Panel
 * Single waste entry: details, photo, review trail. Edit in place like IngredientDetails / DishDetails.
 * Live: refreshes when this entry changes on another screen.
 */
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../../api";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../useToast";
import { compressImage } from "../../utils/imageCompress";
import { allowTextInput } from "../../App";
import Button3D from "../../components/Button3D";
import PageLoader from "../../components/PageLoader";
import CustomDropdown from "../../components/CustomDropdown";
import { CustomDatePicker } from "../../components/CustomDatePicker";
import { CustomTimePicker } from "../../components/CustomTimePicker";
import editIcon from "../../icon/edit-icon.png";
import deleteIcon from "../../icon/delete-icon.png";
import { ItemPicker, LiveDot, OtherInput, dateDMY, errText, localToday, money, qty, r2, useItemOptions, useWasteLive, useWasteMeta, withOther } from "./wasteShared";
import "../IngredientDetails.css";
import "../ModalCSS.css";
import "./WasteManagement.css";
import { goBack } from "../../utils/goBack";

const stamp = (iso) => {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  const p = (n) => String(n).padStart(2, "0");
  return `${p(d.getDate())}-${p(d.getMonth() + 1)}-${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`;
};

export default function WasteDetails() {
  const { wasteId } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { isSuperAdmin, admin: authAdmin } = useAuth();
  const canManage = isSuperAdmin || authAdmin?.roleGroup === "Manager";
  const { meta, reasonLabel, stageLabel, typeLabel } = useWasteMeta();

  const [entry, setEntry] = useState(null);
  const [local, setLocal] = useState(null);
  const [missing, setMissing] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const items = useItemOptions();
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState({});

  const load = useCallback(async () => {
    try {
      const d = (await api.get(`/waste/${wasteId}`)).data;
      setEntry(d);
      setLocal((cur) => (cur && isEditingRef.current ? cur : { ...d, quantity: String(d.quantity), unitCost: String(d.unitCost) }));
    } catch (e) {
      if (e && e.response && e.response.status === 404) setMissing(true); else toast.error(errText(e, "Could not load this entry"));
    }
  }, [wasteId]); // eslint-disable-line react-hooks/exhaustive-deps
  const isEditingRef = React.useRef(false);
  useEffect(() => { isEditingRef.current = isEditing; }, [isEditing]);
  useEffect(() => { load(); }, [load]);
  const { live, pulse } = useWasteLive((e) => { if (e && e.action === "deleted" && e.payload && e.payload.id === wasteId) setMissing(true); else load(); });

  const canEdit = !!entry && (canManage || entry.recordedBy === authAdmin?.id);
  const cost = useMemo(() => (local ? r2((Number(local.quantity) || 0) * (Number(local.unitCost) || 0)) : 0), [local]);

  if (missing) {
    return (
      <div className="details-container">
        <div className="details-header"><button className="back-btn" onClick={() => goBack(navigate, "/waste/all")} /><h2>Waste entry not found</h2></div>
        <div className="details-body"><p>This entry no longer exists. It may have been deleted.</p></div>
      </div>
    );
  }
  if (!entry || !local) return <PageLoader fill label="Loading waste entry…" />;

  const set = (k, v) => { setLocal((p) => ({ ...p, [k]: v })); setErrors((p) => ({ ...p, [k]: false })); };
  const cancelEdit = () => { setIsEditing(false); setErrors({}); setLocal({ ...entry, quantity: String(entry.quantity), unitCost: String(entry.unitCost) }); };

  const save = async () => {
    const err = {};
    if (!local.itemName.trim()) err.itemName = true;
    if (!(Number(local.quantity) > 0)) err.quantity = true;
    if (!local.reason) err.reason = true;
    if (local.reason === "other" && !(local.reasonOther || "").trim()) err.reasonOther = true;
    if (local.stage === "other" && !(local.stageOther || "").trim()) err.stageOther = true;
    if (Object.keys(err).length) { setErrors(err); toast.error("Please fill the highlighted fields"); return; }
    setBusy(true);
    try {
      const d = (await api.put(`/waste/${entry.id}`, { ...local, quantity: Number(local.quantity), unitCost: Number(local.unitCost) || 0 })).data;
      setEntry(d); setLocal({ ...d, quantity: String(d.quantity), unitCost: String(d.unitCost) });
      setIsEditing(false); toast.success("Entry updated");
    } catch (e) { toast.error(errText(e, "Update failed")); } finally { setBusy(false); }
  };
  const remove = () => toast.confirm(`Delete "${entry.itemName}" entry?`, async () => {
    try { await api.delete(`/waste/${entry.id}`); toast.success("Entry deleted"); navigate("/waste/all"); } catch (e) { toast.error(errText(e, "Failed to delete entry")); }
  });
  const pickPhoto = async (e) => {
    const file = e.target.files && e.target.files[0]; e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) { toast.error("The photo must be an image"); return; }
    try { set("photo", await compressImage(file, { maxSide: 1280, quality: 0.8 })); } catch (err) { toast.error(errText(err, "Could not read the photo")); }
  };
  const num = (k) => (ev) => set(k, ev.target.value.replace(/[^\d.]/g, ""));
  const opts = (list) => (list || []).map((x) => ({ value: x.key, label: x.label }));

  const Row = ({ label, children }) => <div className="waste-detail-row"><span>{label}</span><div>{children}</div></div>;

  return (
    <div className="details-container">
      <div className="details-header">
        <button className="back-btn" onClick={() => { cancelEdit(); navigate(-1); }} />
        <h2>{entry.itemName}</h2>
        <LiveDot live={live} pulse={pulse} />
        {!isEditing && (
          <div className="waste-header-actions">
            {canEdit && <Button3D variant="cancel" onClick={() => setIsEditing(true)}><img src={editIcon} alt="edit" />Edit</Button3D>}
            {canManage && <Button3D variant="cancel" iconOnly onClick={remove}><img alt="Delete" src={deleteIcon} /></Button3D>}
          </div>
        )}
      </div>

      <div className="details-body">
        <div className="section">
          <div className="section-title"><span>Item</span></div>
          {isEditing ? (
            <div className="waste-edit-grid">
              <div className="admin-form-group"><CustomDropdown label="Type" value={local.itemType} onChange={(v) => setLocal((p) => ({ ...p, itemType: v || "ingredient", itemId: "", itemName: "" }))} options={opts(meta.types)} placeholder={null} /></div>
              <div className="admin-form-group"><ItemPicker type={local.itemType} itemName={local.itemName} itemId={local.itemId} unit={local.unit} items={items} error={errors.itemName} onPick={(p) => { setLocal((cur) => ({ ...cur, ...p })); setErrors((e) => ({ ...e, itemName: false })); }} /></div>
            </div>
          ) : (
            <>
              <Row label="Item">{entry.itemName}</Row>
              <Row label="Type">{typeLabel[entry.itemType] || entry.itemType}</Row>
            </>
          )}
        </div>

        <div className="section">
          <div className="section-title"><span>Quantity & Cost</span></div>
          {isEditing ? (
            <div className="waste-edit-grid">
              <div className="admin-form-group">
                <div className="mat">
                  <input className={`mat-input${errors.quantity ? " mat-error" : ""}`} placeholder=" " inputMode="decimal" value={local.quantity} onChange={num("quantity")} />
                  <label className={`mat-label${errors.quantity ? " mat-label-error" : ""}`}>Quantity<span className="rf-req">*</span></label>
                  <span className={`mat-bar${errors.quantity ? " mat-bar-error" : ""}`} />
                </div>
              </div>
              <div className="admin-form-group"><CustomDropdown label="Unit" value={local.unit} onChange={(v) => set("unit", v || "kg")} options={meta.units} placeholder={null} /></div>
              <div className="admin-form-group">
                <div className="mat">
                  <input className="mat-input" placeholder=" " inputMode="decimal" value={local.unitCost} onChange={num("unitCost")} />
                  <label className="mat-label">Cost per unit (₹)</label><span className="mat-bar" />
                </div>
              </div>
              <div className="admin-form-group"><label>Total cost</label><div className="waste-total">{money(cost)}</div></div>
            </div>
          ) : (
            <>
              <Row label="Quantity">{qty(entry.quantity)} {entry.unit}</Row>
              <Row label="Cost per unit">{money(entry.unitCost)}</Row>
              <Row label="Total cost"><b>{money(entry.cost)}</b></Row>
            </>
          )}
        </div>

        <div className="section">
          <div className="section-title"><span>Reason & Stage</span></div>
          {isEditing ? (
            <div className="waste-edit-grid">
              <div className="admin-form-group"><CustomDropdown label="Reason" required value={local.reason} onChange={(v) => setLocal((p) => ({ ...p, reason: v, reasonOther: v === "other" ? p.reasonOther : "" }))} options={opts(meta.reasons)} placeholder="Select reason" hasError={!!errors.reason} /></div>
              <div className="admin-form-group"><CustomDropdown label="Where did it happen" value={local.stage} onChange={(v) => setLocal((p) => ({ ...p, stage: v || "preparation", stageOther: v === "other" ? p.stageOther : "" }))} options={opts(meta.stages)} placeholder={null} /></div>
              {local.reason === "other" && <div className="admin-form-group"><OtherInput label="Other reason" value={local.reasonOther} error={errors.reasonOther} onChange={(v) => set("reasonOther", v)} /></div>}
              {local.stage === "other" && <div className="admin-form-group"><OtherInput label="Other place" value={local.stageOther} error={errors.stageOther} onChange={(v) => set("stageOther", v)} /></div>}
            </div>
          ) : (
            <>
              <Row label="Reason">{withOther(reasonLabel[entry.reason] || entry.reason, entry.reasonOther)}</Row>
              <Row label="Stage">{withOther(stageLabel[entry.stage] || entry.stage, entry.stageOther)}</Row>
            </>
          )}
        </div>

        <div className="section">
          <div className="section-title"><span>When</span></div>
          {isEditing ? (
            <div className="waste-edit-grid">
              <div className="admin-form-group"><CustomDatePicker label="Date" value={local.date} max={localToday()} onChange={(v) => set("date", v)} /></div>
              <div className="admin-form-group"><CustomTimePicker label="Time" value={local.time} onChange={(v) => set("time", v)} /></div>
            </div>
          ) : (
            <>
              <Row label="Date">{dateDMY(entry.date)}</Row>
              <Row label="Time">{entry.time || "—"}</Row>
            </>
          )}
        </div>

        <div className="section">
          <div className="section-title"><span>Notes</span></div>
          {isEditing ? (
            <div className="admin-form-group">
              <div className="mat">
                <textarea className="mat-input mat-textarea" placeholder=" " maxLength={500} value={local.notes || ""} onChange={(e) => set("notes", allowTextInput(local.notes || "", e.target.value, 500, 100000))} />
                <label className="mat-label">Notes</label><span className="mat-bar" />
              </div>
            </div>
          ) : (
            <p>{entry.notes || "—"}</p>
          )}
        </div>

        <div className="section">
          <div className="section-title"><span>Photo</span></div>
          {local.photo ? <img className="waste-photo" src={local.photo} alt="Waste evidence" /> : <p>No photo attached.</p>}
          {isEditing && (
            <div className="admin-form-group">
              <div className="file-wrap">
                <input type="file" accept="image/*" className="file-input" aria-label="Choose a photo" onChange={pickPhoto} />
                <div className="file-label">{local.photo ? "Change Photo" : "Choose Photo"}</div>
              </div>
              {local.photo && <Button3D variant="cancel" onClick={() => set("photo", "")}>Remove Photo</Button3D>}
            </div>
          )}
        </div>

        <div className="section">
          <div className="section-title"><span>Record</span></div>
          <Row label="Logged by">{entry.recordedByName || "—"}</Row>
          <Row label="Logged at">{stamp(entry.createdAt)}</Row>
          {entry.updatedByName && <Row label="Last edited by">{entry.updatedByName} · {stamp(entry.updatedAt)}</Row>}
        </div>
      </div>

      {isEditing && (
        <div className="details-footer">
          <Button3D variant="cancel" onClick={cancelEdit}>Cancel</Button3D>
          <Button3D onClick={save} disabled={busy}>{busy ? "Saving…" : "Save"}</Button3D>
        </div>
      )}
    </div>
  );
}
