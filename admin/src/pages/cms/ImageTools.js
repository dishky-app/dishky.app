/**
 * ImageTools — image library + crop for the website / e-mail editors.
 *   <ImageToolsProvider api toast onReplace>  wraps an editor; inside it useImageTools() gives
 *       upload(file)        → opens the crop dialog (GIFs are sent as they are), uploads the result, resolves to the public URL
 *       openLibrary(cb)     → opens the library; cb(url) is called with the chosen image
 *   The library lists every uploaded image, lets you delete unused ones, and "Replace" swaps an image everywhere it is
 *   used (onReplace(oldUrl, newUrl) is applied by the editor to its content).
 */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import Button3D from "../../components/Button3D";
import { CmsModal } from "./editorKit";
import { Mini, Pills, assetSrc, useConfirm } from "./ui";

export const ImageToolsCtx = createContext(null);
export const useImageTools = () => useContext(ImageToolsCtx);

const ASPECTS = [["free", "Original", 0], ["1:1", "Square", 1], ["4:3", "4 : 3", 4 / 3], ["16:9", "Wide 16 : 9", 16 / 9], ["3:4", "Tall 3 : 4", 3 / 4]];
const readFile = (file) => new Promise((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(r.result); r.onerror = reject; r.readAsDataURL(file); });
const loadImg = (src) => new Promise((resolve, reject) => { const i = new Image(); i.onload = () => resolve(i); i.onerror = reject; i.src = src; });

/** draws the chosen area to a canvas (max 1600 px on the long side) and returns a data URL under ~1.4 MB */
function exportCrop(img, sx, sy, sw, sh, mime) {
  const k = Math.min(1, 1600 / Math.max(sw, sh));
  const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(sw * k)); c.height = Math.max(1, Math.round(sh * k));
  const g = c.getContext("2d"); if (mime === "image/jpeg") { g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); }
  g.drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
  // WebP is much smaller than JPEG / PNG (and keeps transparency), so published sites load faster on phones
  const probe = c.toDataURL("image/webp", 0.85), fmt = probe.startsWith("data:image/webp") ? "image/webp" : mime === "image/png" ? "image/png" : "image/jpeg";
  let q = 0.86, out = fmt === "image/png" ? c.toDataURL("image/png") : c.toDataURL(fmt, q);
  while (out.length * 0.75 > 1.4 * 1024 * 1024 && q > 0.4) { q -= 0.1; out = c.toDataURL(fmt === "image/png" ? "image/jpeg" : fmt, q); }
  if (out.length * 0.75 > 1.45 * 1024 * 1024) { // still too big (large PNG) → scale down
    const s2 = document.createElement("canvas"); s2.width = Math.round(c.width * 0.6); s2.height = Math.round(c.height * 0.6); s2.getContext("2d").drawImage(c, 0, 0, s2.width, s2.height); out = s2.toDataURL("image/jpeg", 0.8);
  }
  return out;
}

export function CropModal({ file, onDone, onCancel }) {
  const [src, setSrc] = useState("");
  const [img, setImg] = useState(null);
  const [aspect, setAspect] = useState("free");
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0.5, y: 0.5 }); // centre of the crop, as a fraction of the image
  const drag = useRef(null);
  useEffect(() => { let live = true; (async () => { const s = await readFile(file); const i = await loadImg(s); if (live) { setSrc(s); setImg(i); } })().catch(() => onCancel()); return () => { live = false; }; }, [file]); // eslint-disable-line react-hooks/exhaustive-deps

  const BOX = { w: 480, h: 320 };
  const ratio = img ? (ASPECTS.find((a) => a[0] === aspect)[2] || img.width / img.height) : 1;
  // crop frame (screen px) fitted inside the box, then the image is scaled so it always covers the frame
  const fw = ratio >= BOX.w / BOX.h ? BOX.w : BOX.h * ratio, fh = ratio >= BOX.w / BOX.h ? BOX.w / ratio : BOX.h;
  const cover = img ? Math.max(fw / img.width, fh / img.height) : 1, sc = cover * zoom;
  const clamp = (p) => {
    if (!img) return p;
    const hx = fw / sc / img.width / 2, hy = fh / sc / img.height / 2;
    return { x: Math.min(1 - hx, Math.max(hx, p.x)), y: Math.min(1 - hy, Math.max(hy, p.y)) };
  };
  const c = clamp(pos);
  const left = img ? fw / 2 - c.x * img.width * sc : 0, top = img ? fh / 2 - c.y * img.height * sc : 0;
  const down = (e) => { drag.current = { x: e.clientX, y: e.clientY, p: c }; e.currentTarget.setPointerCapture && e.currentTarget.setPointerCapture(e.pointerId); };
  const move = (e) => { const d = drag.current; if (!d || !img) return; setPos(clamp({ x: d.p.x - (e.clientX - d.x) / (img.width * sc), y: d.p.y - (e.clientY - d.y) / (img.height * sc) })); };
  const up = () => { drag.current = null; };
  const apply = () => {
    const sw = fw / sc, sh = fh / sc, sx = c.x * img.width - sw / 2, sy = c.y * img.height - sh / 2;
    onDone(exportCrop(img, Math.max(0, sx), Math.max(0, sy), Math.min(sw, img.width), Math.min(sh, img.height), file.type === "image/png" ? "image/png" : "image/jpeg"));
  };
  return (
    <CmsModal title="Crop image" onClose={onCancel} footer={<><Button3D variant="cancel" onClick={onCancel}>Cancel</Button3D><Button3D onClick={apply} disabled={!img}>Use this image</Button3D></>}>
      {!img ? <p className="cms-muted">Loading…</p> : (
        <div className="cms-crop">
          <div className="cms-crop-box" style={{ width: BOX.w, height: BOX.h }}>
            <div className="cms-crop-frame" style={{ width: fw, height: fh }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
              <img src={src} alt="" draggable={false} style={{ width: img.width * sc, height: img.height * sc, left, top }} />
            </div>
          </div>
          <Pills items={ASPECTS.map(([k, l]) => [k, l])} value={aspect} onChange={(k) => { setAspect(k); setZoom(1); setPos({ x: 0.5, y: 0.5 }); }} />
          <label className="cms-ctl"><span className="cms-ctl-label">Zoom</span><input type="range" data-no-guard="1" min="1" max="3" step="0.02" value={zoom} onChange={(e) => setZoom(Number(e.target.value))} /></label>
          <p className="cms-muted">Drag the picture to choose what stays in the frame.</p>
        </div>
      )}
    </CmsModal>
  );
}

const sizeKb = (n) => (n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

function LibraryModal({ api, toast, tools, onPick, onReplace, onClose }) {
  const [rows, setRows] = useState(null);
  const [busy, setBusy] = useState("");
  const input = useRef(null);
  const replaceFor = useRef(null);
  const { ask, dialog } = useConfirm();
  const load = useCallback(async () => { try { setRows((await api.get("/cms-admin/assets", { silent: true })).data); } catch { setRows([]); toast.error("Could not load your images"); } }, [api, toast]);
  useEffect(() => { load(); }, [load]);

  const choose = (replacing) => { replaceFor.current = replacing; input.current && input.current.click(); };
  const picked = async (e) => {
    const f = e.target.files && e.target.files[0]; e.target.value = ""; if (!f) return;
    const replacing = replaceFor.current; setBusy(replacing ? replacing.id : "new");
    try {
      const url = await tools.upload(f);
      if (replacing) { onReplace && onReplace(replacing.url, url); toast.success("Image replaced everywhere it was used"); }
      await load();
    } catch { /* cancelled or failed — the uploader already told the user */ } finally { setBusy(""); }
  };
  const del = async (a) => { if (!(await ask({ title: "Delete this image?", message: "It will be removed from your library.", confirmLabel: "Delete" }))) return; try { await api.delete(`/cms-admin/assets/${a.id}`, { silent: true, confirmed: true }); toast.success("Image deleted"); load(); } catch (e) { toast.error((e.response && e.response.data && e.response.data.error) || "Could not delete"); } };

  return (
    <CmsModal wide title="Image library" onClose={onClose} footer={<Button3D variant="cancel" onClick={onClose}>Close</Button3D>}>
      <div className="cms-lib-top"><span className="cms-muted">{onPick ? "Click an image to use it." : "Your uploaded images."} Images are cropped and resized when you upload.</span><Button3D onClick={() => choose(null)} disabled={!!busy}>{busy === "new" ? "Uploading…" : "+ Upload image"}</Button3D></div>
      <input ref={input} type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden data-no-crop="1" onChange={picked} />
      {rows === null ? <p className="cms-muted">Loading…</p> : rows.length === 0 ? <div className="cms-empty"><div>🖼️</div><b>No images yet</b><p>Upload your first photo — logo, dishes, your place.</p></div> : (
        <div className="cms-lib-grid">
          {rows.map((a) => (
            <div className={`cms-lib-tile${busy === a.id ? " busy" : ""}`} key={a.id}>
              <button type="button" className="cms-lib-img" onClick={() => onPick && onPick(a.url)} disabled={!onPick} title={onPick ? "Use this image" : a.name}><img src={assetSrc(a.url)} alt={a.name} loading="lazy" /></button>
              <div className="cms-lib-meta"><small>{a.name || "image"} · {sizeKb(a.size)}</small>{a.inUse && <i>In use</i>}</div>
              <div className="cms-lib-act">
                <Mini onClick={() => choose(a)} disabled={!!busy}>Replace</Mini>
                <Mini variant="danger" onClick={() => del(a)} disabled={a.inUse || !!busy} title={a.inUse ? "Used on your website — replace it first" : "Delete"}>Delete</Mini>
              </div>
            </div>
          ))}
        </div>
      )}
      {dialog}
    </CmsModal>
  );
}

export function ImageToolsProvider({ api, toast, onReplace, children }) {
  const [crop, setCrop] = useState(null); // {file, resolve, reject}
  const [lib, setLib] = useState(null);   // {cb}
  const toastRef = useRef(toast); toastRef.current = toast;

  const send = useCallback(async (data, name) => {
    try { return (await api.post("/cms-admin/assets", { image: data, name }, { silent: true })).data.url; }
    catch (e) { toastRef.current.error((e.response && e.response.data && e.response.data.error) || "Upload failed"); throw e; }
  }, [api]);
  const upload = useCallback(async (file) => {
    if (!/^image\//.test(file.type)) { toastRef.current.error("Choose an image file"); throw new Error("type"); }
    if (file.type === "image/gif") { if (file.size > 1.5 * 1024 * 1024) { toastRef.current.error("GIFs must be under 1.5 MB"); throw new Error("big"); } return send(await readFile(file), file.name); }
    const data = await new Promise((resolve, reject) => setCrop({ file, resolve, reject }));
    return send(data, file.name);
  }, [send]);
  const openLibrary = useCallback((cb) => setLib({ cb }), []);
  const value = useMemo(() => ({ upload, openLibrary }), [upload, openLibrary]);

  return (
    <ImageToolsCtx.Provider value={value}>
      {children}
      {lib && <LibraryModal api={api} toast={toast} tools={value} onPick={lib.cb ? (u) => { lib.cb(u); setLib(null); } : null} onReplace={onReplace} onClose={() => setLib(null)} />}
      {crop && <CropModal file={crop.file} onCancel={() => { crop.reject(new Error("cancelled")); setCrop(null); }} onDone={(d) => { crop.resolve(d); setCrop(null); }} />}
    </ImageToolsCtx.Provider>
  );
}

/** replaces every occurrence of an image URL inside a content object (deep) */
export function replaceUrl(obj, from, to) {
  if (typeof obj === "string") return obj === from ? to : obj;
  if (Array.isArray(obj)) return obj.map((x) => replaceUrl(x, from, to));
  if (obj && typeof obj === "object") return Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, replaceUrl(v, from, to)]));
  return obj;
}
