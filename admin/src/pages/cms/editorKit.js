/**
 * editorKit — shared pieces of the website / e-mail editors (Canva-style: canvas on the left, tools on the right).
 *   path helpers      getAt / setAt / fieldDefAt / listContext — the canvas reports which text was clicked as "hero.title" or
 *                     "contact.hours.2.time"; these turn that into the value, the field definition and the surrounding list.
 *   useHistory        undo / redo with coalescing of fast typing
 *   Canvas            two stacked iframes: a fresh render loads in the hidden one and is swapped in when ready (no flash, scroll kept);
 *                     text and colour changes are also patched live into the visible page
 *   SelectedPanel     text, colour, font of the clicked text, plus add / move / delete when it sits in a list (e.g. working hours)
 *   CmsModal          modal in the same look as the rest of the admin panel
 */
import { ImageField } from "./FieldEditor";
import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import Button3D from "../../components/Button3D";
import PageLoader from "../../components/PageLoader";
import closeIcon from "../../icon/close-icon.png";
import { DeviceFrame } from "./DeviceFrame";
import { Check, Mat, Mini, Select } from "./ui";

/* ── path helpers ─────────────────────────────────────────── */
const segs = (p) => String(p || "").split(".").filter(Boolean);
export const getAt = (obj, path) => segs(path).reduce((o, k) => (o == null ? undefined : o[k]), obj);
export function setAt(obj, path, value) {
  const [k, ...rest] = segs(path);
  if (k === undefined) return value;
  const isArr = Array.isArray(obj);
  const copy = isArr ? obj.slice() : { ...(obj || {}) };
  copy[isArr ? Number(k) : k] = rest.length ? setAt(copy[isArr ? Number(k) : k], rest.join("."), value) : value;
  return copy;
}
/** field definition for a path. `root` is the schema: an array of fields (e-mail) or of sections {key, fields} (website). */
export function fieldDefAt(root, path, sectioned) {
  const parts = segs(path);
  let fields = root, def = null;
  if (sectioned) { const sec = root.find((s) => s.key === parts[0]); if (!sec) return null; fields = sec.fields; parts.shift(); }
  for (const seg of parts) {
    if (/^\d+$/.test(seg)) continue;
    def = (fields || []).find((f) => f.key === seg);
    if (!def) return null;
    if (def.type === "list") fields = def.items;
  }
  return def;
}
/** nearest list that contains the clicked text → { listPath, index, label, max, blank, length } */
export function listContext(content, root, path, sectioned) {
  const parts = segs(path);
  let found = null;
  for (let i = 1; i < parts.length; i++) {
    if (!/^\d+$/.test(parts[i])) continue;
    const listPath = parts.slice(0, i).join(".");
    const arr = getAt(content, listPath);
    if (!Array.isArray(arr)) continue;
    const def = fieldDefAt(root, listPath, sectioned);
    if (def && def.type === "list") found = { listPath, index: Number(parts[i]), label: def.label, max: def.max || 10, items: def.items, length: arr.length };
  }
  return found;
}
export const blankItem = (items) => Object.fromEntries(items.map((f) => [f.key, f.type === "list" ? [] : f.type === "image" || f.type === "url" ? "" : f.key === "rating" ? "5" : f.label || "New"]));

/* ── undo / redo ──────────────────────────────────────────── */
export function useHistory(initial) {
  const [h, setH] = useState({ past: [], present: initial, future: [], key: null, at: 0 });
  const set = useCallback((next, key = null) => setH((s) => {
    const value = typeof next === "function" ? next(s.present) : next;
    const now = Date.now();
    const coalesce = key && s.key === key && now - s.at < 900;
    return { past: coalesce ? s.past : [...s.past.slice(-59), s.present], present: value, future: [], key, at: now };
  }), []);
  const undo = useCallback(() => setH((s) => (s.past.length ? { past: s.past.slice(0, -1), present: s.past[s.past.length - 1], future: [s.present, ...s.future], key: null, at: 0 } : s)), []);
  const redo = useCallback(() => setH((s) => (s.future.length ? { past: [...s.past, s.present], present: s.future[0], future: s.future.slice(1), key: null, at: 0 } : s)), []);
  const reset = useCallback((v) => setH({ past: [], present: v, future: [], key: null, at: 0 }), []);
  return { state: h.present, set, undo, redo, reset, canUndo: h.past.length > 0, canRedo: h.future.length > 0 };
}

/* ── canvas ───────────────────────────────────────────────── */
export const Canvas = forwardRef(function Canvas({ fetchHtml, deps, device, selected, onSelect, onPage, onMove, onList, onLayer, sandbox = "allow-scripts" }, ref) {
  const frames = [useRef(null), useRef(null)];
  const [active, setActive] = useState(0);
  const [ready, setReady] = useState(false);
  const scroll = useRef(0);
  const activeRef = useRef(0);
  const selectedRef = useRef(selected);
  selectedRef.current = selected;
  const seq = useRef(0);

  const post = (i, msg) => { const f = frames[i].current; if (f && f.contentWindow) f.contentWindow.postMessage(msg, "*"); };
  useImperativeHandle(ref, () => ({ patch: (patch) => post(activeRef.current, { cmsPatch: patch }) }));

  useEffect(() => {
    const t = setTimeout(async () => {
      const n = ++seq.current;
      let html; try { html = await fetchHtml(scroll.current); } catch { return; }
      if (n !== seq.current) return;
      const next = 1 - activeRef.current;
      if (frames[next].current) frames[next].current.srcdoc = html;
    }, 420);
    return () => clearTimeout(t);
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps

  const swap = (i) => {
    if (i === activeRef.current) { post(i, { cmsHighlight: selectedRef.current || "" }); return; }
    activeRef.current = i; setActive(i); setReady(true);
    post(i, { cmsHighlight: selectedRef.current || "" });
  };

  useEffect(() => {
    const h = (e) => {
      const i = frames.findIndex((f) => f.current && f.current.contentWindow === e.source);
      if (i < 0 || !e.data) return;
      if (e.data.cmsSelect) onSelect(e.data.cmsSelect);
      else if (e.data.cmsLayer) { const l = e.data.cmsLayer; if (l.select) onSelect(l.select); else if (onLayer) onLayer(l); }
      else if (e.data.cmsPage && onPage) onPage(e.data.cmsPage);
      else if (e.data.cmsMove && onMove) onMove(e.data.cmsMove);
      else if (e.data.cmsList && onList) onList(e.data.cmsList);
      else if (e.data.cmsScroll !== undefined && i === activeRef.current) scroll.current = e.data.cmsScroll;
      else if (e.data.cmsReady) swap(i);
    };
    window.addEventListener("message", h);
    return () => window.removeEventListener("message", h);
  }); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { post(activeRef.current, { cmsHighlight: selected || "", scroll: true }); }, [selected]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="cms-canvas-stage">
      <DeviceFrame device={device}>
        {!ready && <PageLoader fill label="Loading preview…" />}
        {[0, 1].map((i) => <iframe key={i} ref={frames[i]} title={`Canvas ${i}`} sandbox={sandbox} className={`cms-canvas-frame${active === i && ready ? " on" : ""}`} />)}
      </DeviceFrame>
    </div>
  );
});

/* ── modal ────────────────────────────────────────────────── */
export function CmsModal({ title, onClose, children, footer, wide }) {
  useEffect(() => { const k = (e) => e.key === "Escape" && onClose(); document.addEventListener("keydown", k); return () => document.removeEventListener("keydown", k); }, [onClose]);
  return (
    <div className="modal-overlay modal-anim-in" style={{ zIndex: 3000 }} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="admin-modal modal-anim-in" style={wide ? { width: "min(1100px, 96vw)", maxWidth: "96vw" } : undefined} role="dialog" aria-label={title}>
        <div className="admin-modal-header"><h3>{title}</h3><Button3D variant="cancel" iconOnly aria-label="Close" onClick={onClose}><img src={closeIcon} alt="" /></Button3D></div>
        <div className="admin-modal-body">{children}</div>
        {footer && <div className="admin-modal-footer">{footer}</div>}
      </div>
    </div>
  );
}

/* ── colour + font controls ───────────────────────────────── */
export function ColorField({ label, value, onChange, fallback = "#111111", onReset }) {
  const ok = /^#[0-9a-f]{6}$/i.test(value || "");
  return (
    <div className="cms-ctl">
      <span className="cms-ctl-label">{label}</span>
      <div className="cms-color">
        <input type="color" value={ok ? value : fallback} onChange={(e) => onChange(e.target.value)} />
        <Mat label={`Hex (${fallback})`} type="text" maxLength={7} value={value || ""} onChange={(e) => { const v = e.target.value; if (v === "" || /^#?[0-9a-f]{0,6}$/i.test(v)) onChange(v === "" ? "" : v.startsWith("#") ? v : `#${v}`); }} />
        {(value || onReset) && <Mini onClick={() => (onReset ? onReset() : onChange(""))}>Reset</Mini>}
      </div>
    </div>
  );
}
export function FontSelect({ label, value, onChange, fonts, placeholder = "Template default" }) {
  return <Select label={label} value={value || ""} onChange={onChange} placeholder={placeholder} options={fonts.map((f) => ({ value: f.id, label: f.label }))} />;
}

/** the right-hand "Selected text" tool */
export function SelectedPanel({ path, def, value, style, fonts, listCtx, link, onLink, alt, onAlt, merge, noBlock, onText, onStyle, onList, onDelete, onDeselect, onUpload }) {
  if (!path) return <div className="cms-empty"><b>Click any text on the page</b><p>Then change its words, colour and font here. Use the <b>Content</b> tab for working hours, menu and offers.</p></div>;
  if (!def) return <div className="cms-empty"><b>This text can't be edited here</b><Mini onClick={onDeselect}>Clear selection</Mini></div>;
  if (def.type === "image") return (
    <div className="cms-sel-panel">
      <div className="cms-sel-head"><div><b>{def.label}</b><small>{path}</small></div><Mini onClick={onDeselect}>Done</Mini></div>
      <ImageField value={value || ""} onChange={onText} onUpload={onUpload} />
      {onAlt && value ? <Mat label="Describe this picture (alt text)" type="text" maxLength={140} value={alt || ""} onChange={(e) => onAlt(e.target.value)} /> : null}
      {listCtx && (
        <div className="cms-listbox">
          <span className="cms-ctl-label">{listCtx.label} · item {listCtx.index + 1} of {listCtx.length}</span>
          <div className="cms-listbtns">
            <Button3D variant="cancel" disabled={listCtx.length >= listCtx.max} onClick={() => onList("duplicate")}>Duplicate</Button3D>
            <Button3D variant="danger" onClick={() => onList("delete")}>Delete</Button3D>
          </div>
        </div>
      )}
    </div>
  );
  const long = def.type === "textarea" || String(value || "").length > 70;
  const fontId = style && style.font;
  return (
    <div className="cms-sel-panel">
      <div className="cms-sel-head"><div><b>{def.label}</b><small>{path}</small></div><Mini onClick={onDeselect}>Done</Mini></div>
      {long ? <Mat textarea rows={5} label="Text" maxLength={def.max || 800} value={value || ""} onChange={(e) => onText(e.target.value)} autoFocus /> : <Mat label="Text" type="text" maxLength={def.max || 300} value={value || ""} onChange={(e) => onText(e.target.value)} autoFocus />}
      {merge && !/^(#|https?:)/.test(String(value || "")) ? <div className="cms-merge"><span>Personalise:</span><Mini onClick={() => onText(`${value || ""}{{name}}`)}>+ Customer name</Mini><small>Each guest sees their own first name.</small></div> : null}
      <ColorField label="Text colour" value={style && style.color} onChange={(c) => onStyle({ color: c })} />
      <FontSelect label="Font" value={fontId} fonts={fonts} onChange={(f) => onStyle({ font: f })} />
      {onDelete && <Mini variant="danger" className="wide" onClick={onDelete}>Delete this element</Mini>}
      {(style && (style.color || style.font)) && <Mini className="wide" onClick={() => onStyle({ color: "", font: "" })}>Reset this text's style</Mini>}
      {onLink && (
        <div className="cms-ctl"><span className="cms-ctl-label">Link (opens when readers click)</span>
          <Mat label="https://… , mailto: or tel:" type="url" maxLength={500} value={(link && link.url) || ""} onChange={(e) => onLink({ url: e.target.value, block: !!(link && link.block) })} />
          {!noBlock && <Check checked={!!(link && link.block)} disabled={!(link && link.url)} onChange={(e) => onLink({ url: link.url, block: e.target.checked })}>Make the whole row / container clickable</Check>}
          {link && link.url && <Mini variant="danger" className="wide" onClick={() => onLink(null)}>Remove link</Mini>}
        </div>
      )}
      {listCtx && (
        <div className="cms-listbox">
          <span className="cms-ctl-label">{listCtx.label} · item {listCtx.index + 1} of {listCtx.length}</span>
          <div className="cms-listbtns">
            <Button3D variant="cancel" disabled={listCtx.index === 0} onClick={() => onList("up")}>Up</Button3D>
            <Button3D variant="cancel" disabled={listCtx.index >= listCtx.length - 1} onClick={() => onList("down")}>Down</Button3D>
            <Button3D variant="cancel" disabled={listCtx.length >= listCtx.max} onClick={() => onList("add")}>+ Add after</Button3D>
            <Button3D variant="cancel" disabled={listCtx.length >= listCtx.max} onClick={() => onList("duplicate")}>Duplicate</Button3D>
            <Button3D variant="danger" onClick={() => onList("delete")}>Delete</Button3D>
          </div>
        </div>
      )}
    </div>
  );
}

/** apply a style change ({color?, font?}) to content.styles[path]; empty values remove the override */
export function mergeStyle(styles, path, patch) {
  const cur = { ...((styles || {})[path] || {}), ...patch };
  if (!cur.color) delete cur.color;
  if (!cur.font) delete cur.font;
  const next = { ...(styles || {}) };
  if (Object.keys(cur).length) next[path] = cur; else delete next[path];
  return next;
}
export function applyListAction(content, ctx, action) {
  const arr = getAt(content, ctx.listPath).slice();
  if (action === "delete") arr.splice(ctx.index, 1);
  else if (action === "add") arr.splice(ctx.index + 1, 0, blankItem(ctx.items));
  else if (action === "duplicate") arr.splice(ctx.index + 1, 0, JSON.parse(JSON.stringify(arr[ctx.index])));
  else { const j = ctx.index + (action === "up" ? -1 : 1); if (j >= 0 && j < arr.length) [arr[ctx.index], arr[j]] = [arr[j], arr[ctx.index]]; }
  return setAt(content, ctx.listPath, arr);
}
