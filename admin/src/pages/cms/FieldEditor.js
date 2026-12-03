/**
 * FieldEditor — renders a form from a schema ([{key,label,type,items?,max?,itemLabel?}]) and edits a plain object.
 * Types: text, textarea, url, image (URL or upload), color, select, list (repeatable group of fields).
 * Used by the Website and Email template editors, so every template is edited the same way.
 */
import React, { useEffect, useRef, useState } from "react";
import { useImageTools } from "./ImageTools";
import { Mat, Mini, Select, assetSrc } from "./ui";

const reorder = (arr, i, d) => { const j = i + d; if (j < 0 || j >= arr.length) return arr; const c = arr.slice(); [c[i], c[j]] = [c[j], c[i]]; return c; };

export function ImageField({ value, onChange, onUpload }) {
  const ref = useRef(null);
  const tools = useImageTools();
  const [busy, setBusy] = useState(false);
  const pick = async (e) => {
    const file = e.target.files && e.target.files[0]; e.target.value = "";
    if (!file) return;
    setBusy(true);
    try { onChange(await (tools ? tools.upload(file) : onUpload(file))); } catch { /* cancelled or failed — already reported */ } finally { setBusy(false); }
  };
  return (
    <div className="cms-image">
      {value ? <img src={assetSrc(value)} alt="" /> : <div className="cms-image-empty">No image</div>}
      <div className="cms-image-ctl">
        <Mat label="Image link (or upload)" type="text" value={value || ""} onChange={(e) => onChange(e.target.value)} />
        <div className="cms-image-btns">
          <Mini onClick={() => ref.current && ref.current.click()} disabled={busy}>{busy ? "Uploading…" : "Upload"}</Mini>
          {tools && <Mini onClick={() => tools.openLibrary(onChange)}>Library</Mini>}
          {value ? <Mini variant="danger" onClick={() => onChange("")}>Remove</Mini> : null}
        </div>
        <input ref={ref} type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden data-no-crop="1" onChange={pick} />
      </div>
    </div>
  );
}

function ListField({ field, value, onChange, onUpload, focus }) {
  const rows = Array.isArray(value) ? value : [];
  const [open, setOpen] = useState(0);
  useEffect(() => { if (focus && focus.key === field.key && focus.index >= 0) setOpen(focus.index); }, [focus && focus.n]); // eslint-disable-line react-hooks/exhaustive-deps
  const blank = () => Object.fromEntries(field.items.map((f) => [f.key, f.type === "list" ? [] : f.type === "select" ? (f.def || f.options[0].value) : f.type === "range" ? f.def : ""]));
  const typeLabel = (row) => { const o = (field.items.find((f) => f.key === "type") || {}).options; const t = o && o.find((x) => x.value === row.type); return t ? t.label : ""; };
  const title = (row, i) => { const l = (field.itemLabel && row[field.itemLabel]) || ""; const t = typeLabel(row); return (t && l ? `${t}: ${l}` : t || l) || `${field.label.replace(/s$/, "")} ${i + 1}`; };
  return (
    <div className="cms-list">
      {rows.map((row, i) => (
        <div className={`cms-item${open === i ? " open" : ""}`} key={i}>
          <div className="cms-item-head" onClick={() => setOpen(open === i ? -1 : i)}>
            <b>{title(row, i)}</b>
            <span className="cms-item-actions" onClick={(e) => e.stopPropagation()}>
              <button type="button" title="Move up" onClick={() => onChange(reorder(rows, i, -1))} disabled={i === 0}>Up</button>
              <button type="button" title="Move down" onClick={() => onChange(reorder(rows, i, 1))} disabled={i === rows.length - 1}>Down</button>
              <button type="button" title="Duplicate" disabled={rows.length >= (field.max || 10)} onClick={() => onChange([...rows.slice(0, i + 1), JSON.parse(JSON.stringify(row)), ...rows.slice(i + 1)])}>Copy</button>
              <button type="button" title="Remove" className="del" onClick={() => onChange(rows.filter((_, k) => k !== i))}>Delete</button>
            </span>
          </div>
          {open === i && <div className="cms-item-body"><FieldEditor fields={field.items} value={row} onChange={(r) => onChange(rows.map((x, k) => (k === i ? r : x)))} onUpload={onUpload} focus={focus} /></div>}
        </div>
      ))}
      {rows.length < (field.max || 10) && <Mini className="wide" onClick={() => { onChange([...rows, blank()]); setOpen(rows.length); }}>+ Add {field.label.replace(/s$/, "").toLowerCase()}</Mini>}
    </div>
  );
}

export default function FieldEditor({ fields, value, onChange, onUpload, defaults, focus }) {
  const v = value || {};
  const set = (key, val) => onChange({ ...v, [key]: val });
  // text elements that were deleted (empty) can be added back with one click
  const shown = (f) => !f.hidden && (!f.when || f.when.in.includes(v[f.when.key] || ((fields.find((x) => x.key === f.when.key) || {}).def) || ""));
  const removed = fields.filter(shown).filter((f) => (f.type === "text" || f.type === "textarea") && !String(v[f.key] || "").trim() && !["subject", "preheader"].includes(f.key));
  return (
    <div className="cms-fields">
      {removed.length > 0 && (
        <div className="cms-addrow"><span className="cms-ctl-label">Add an element</span><div>{removed.map((f) => <Mini key={f.key} onClick={() => set(f.key, (defaults && defaults[f.key]) || f.label)}>+ {f.label}</Mini>)}</div></div>
      )}
      {fields.filter(shown).map((f) => f.type === "image" || f.type === "list" || f.type === "color" ? (
        <div className={`cms-field cms-${f.type}`} key={f.key}>
          <span className="cms-label">{f.label}</span>
          {f.type === "image" ? <ImageField value={v[f.key]} onChange={(x) => set(f.key, x)} onUpload={onUpload} />
            : f.type === "list" ? <ListField field={f} value={v[f.key]} onChange={(x) => set(f.key, x)} onUpload={onUpload} focus={focus} />
            : <span className="cms-color"><input type="color" value={/^#[0-9a-f]{6}$/i.test(v[f.key] || "") ? v[f.key] : "#c0392b"} onChange={(e) => set(f.key, e.target.value)} /><Mat label="Hex colour" type="text" value={v[f.key] || ""} onChange={(e) => set(f.key, e.target.value)} /></span>}
        </div>
      ) : f.type === "range" ? (
        <div className="cms-field cms-range" key={f.key}>
          <span className="cms-label">{f.label}</span>
          <div><input type="range" min={f.min} max={f.max} step={f.step || 1} value={v[f.key] === undefined || v[f.key] === "" ? f.def : v[f.key]} onChange={(e) => set(f.key, Number(e.target.value))} />
            <output>{v[f.key] === undefined || v[f.key] === "" ? f.def : v[f.key]}{f.unit || ""}</output></div>
        </div>
      ) : f.type === "select" ? (
        <Select key={f.key} label={f.label} value={v[f.key] || f.def || f.options[0].value} onChange={(e) => set(f.key, e && e.target ? e.target.value : e)} options={f.options} />
      ) : f.type === "textarea"
        ? <Mat key={f.key} textarea rows={3} label={f.label} maxLength={f.max || 800} value={v[f.key] || ""} onChange={(e) => set(f.key, e.target.value)} />
        : <Mat key={f.key} type={f.type === "url" ? "url" : "text"} label={f.label} maxLength={f.max || 300} value={v[f.key] || ""} onChange={(e) => set(f.key, e.target.value)} />)}
    </div>
  );
}

/** reads a file as a data URL and uploads it; returns the public image URL */
export const makeUploader = (api, toast) => async (file) => {
  if (file.size > 1.5 * 1024 * 1024) { toast.error("Image must be under 1.5 MB"); throw new Error("too big"); }
  const data = await new Promise((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(r.result); r.onerror = reject; r.readAsDataURL(file); });
  try { const res = await api.post("/cms-admin/assets", { image: data }, { silent: true }); return res.data.url; }
  catch (e) { toast.error((e.response && e.response.data && e.response.data.error) || "Upload failed"); throw e; }
};
