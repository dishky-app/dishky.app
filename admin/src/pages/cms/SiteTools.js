/**
 * SiteTools — small dialogs and helpers shared by the Website page and the editors:
 *   ChecklistModal   what is still missing before the site can go live
 *   QrModal          QR code of the site address (download PNG / print)
 *   InsightsModal    views per day, clicks, enquiries
 *   EnquiriesModal   messages sent from the site's contact form
 *   DomainModal      connect the restaurant's own domain (DNS TXT check)
 *   VersionsModal    earlier saved versions
 *   ShortcutsModal   keyboard shortcuts
 *   Tour             first-use coach marks (shown once, remembered in localStorage)
 */
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { QRCodeCanvas } from "qrcode.react";
import api from "../../api";
import { useToast } from "../../useToast";
import Button3D from "../../components/Button3D";
import { CmsModal } from "./editorKit";
import { fmtDate, fmtDateTime } from "../../utils/dateUtils";
import { Mat, Mini, useConfirm } from "./ui";

const errMsg = (e, d) => (e && e.response && e.response.data && e.response.data.error) || d;
const when = (d) => { try { return d ? fmtDateTime(d) : ""; } catch { return ""; } };

/* ── checklist ── */
export function ChecklistModal({ checklist, onFix, onClose, onContinue, publishing }) {
  const done = checklist.filter((c) => c.done).length, all = done === checklist.length;
  return (
    <CmsModal title={all ? "Ready to go live" : "Finish these before publishing"} onClose={onClose}
      footer={<><Button3D variant="cancel" onClick={onClose}>Close</Button3D>{all && <Button3D disabled={publishing} onClick={onContinue}>Preview &amp; publish</Button3D>}</>}>
      <div className="cms-check-top"><div className="cms-progress"><i style={{ width: `${(done / checklist.length) * 100}%` }} /></div><b>{done} of {checklist.length} done</b></div>
      <ul className="cms-checklist">
        {checklist.map((c) => (
          <li key={c.id} className={c.done ? "ok" : ""}>
            <span className="cms-tick">{""}</span>
            <span className="cms-check-text"><b>{c.label}</b>{!c.done && <small>{c.hint}</small>}</span>
            {!c.done && <Mini onClick={() => onFix(c)}>Fix</Mini>}
          </li>
        ))}
      </ul>
      {all && <p className="cms-muted">Everything is in place. The next step opens a full-screen preview so you can look at the site once before it goes live.</p>}
    </CmsModal>
  );
}

/* ── QR ── */
export function QrModal({ url, name, onClose }) {
  const box = useRef(null);
  const png = () => { const c = box.current && box.current.querySelector("canvas"); return c ? c.toDataURL("image/png") : ""; };
  const download = () => { const a = document.createElement("a"); a.href = png(); a.download = `${name || "website"}-qr.png`; a.click(); };
  const print = () => {
    const w = window.open("", "_blank", "width=520,height=640"); if (!w) return;
    const h = (v) => String(v == null ? "" : v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    w.document.write(`<html><title>${h(name)} QR</title><body style="font-family:Arial;text-align:center;padding:40px"><h2 style="margin:0 0 6px">${h(name)}</h2><p style="color:#555;margin:0 0 24px">Scan to visit our website</p><img src="${png()}" style="width:360px;height:360px"><p style="color:#555;margin-top:18px;word-break:break-all">${h(url)}</p></body></html>`);
    w.document.close(); w.focus(); setTimeout(() => w.print(), 300);
  };
  return (
    <CmsModal title="QR code for your website" onClose={onClose} footer={<><Button3D variant="cancel" onClick={print}>Print</Button3D><Button3D onClick={download}>Download PNG</Button3D></>}>
      <div className="cms-qr" ref={box}><QRCodeCanvas value={url} size={320} includeMargin level="M" /><p className="cms-muted">{url}</p><p className="cms-muted">Put it on menus, tables, bills and your shop window — guests scan it to open your site.</p></div>
    </CmsModal>
  );
}

/* ── insights ── */
const KIND = { call: "Calls", directions: "Directions", social: "Social links", button: "Buttons", email: "Emails", whatsapp: "WhatsApp" };
export function InsightsModal({ onClose }) {
  const [d, setD] = useState(null);
  useEffect(() => { api.get("/cms-admin/site/insights", { silent: true }).then((r) => setD(r.data)).catch(() => setD(false)); }, []);
  const max = d ? Math.max(1, ...d.daily.map((x) => x.views)) : 1;
  return (
    <CmsModal wide title="Website insights · last 30 days" onClose={onClose} footer={<Button3D variant="cancel" onClick={onClose}>Close</Button3D>}>
      {d === null ? <p className="cms-muted">Loading…</p> : d === false ? <p className="cms-muted">Could not load insights.</p> : (
        <>
          <div className="cms-kpis"><div><b>{d.last30Views}</b><span>Visits (30 days)</span></div><div><b>{d.totalViews}</b><span>Visits (all time)</span></div><div><b>{d.clicks.reduce((n, c) => n + c.count, 0)}</b><span>Clicks on call / directions / buttons</span></div><div><b>{d.enquiries30}</b><span>Enquiries</span></div></div>
          <div className="cms-bars" role="img" aria-label="Visits per day">{d.daily.map((x) => <span key={x.day} style={{ height: `${Math.max(3, (x.views / max) * 100)}%` }} title={`${fmtDate(x.day)}: ${x.views} visit(s)`} className={x.views ? "" : "zero"} />)}</div>
          <div className="cms-bars-axis"><span>{fmtDate(d.daily[0].day)}</span><span>today</span></div>
          <div className="cms-two">
            <div><h4>What visitors clicked</h4>{d.clicks.length ? d.clicks.map((c) => <div className="cms-row" key={c.kind}><span>{KIND[c.kind] || c.kind}</span><b>{c.count}</b></div>) : <p className="cms-muted">No clicks yet.</p>}</div>
            <div><h4>Most clicked links</h4>{d.topLinks.length ? d.topLinks.map((c) => <div className="cms-row" key={c.label}><span>{c.label}</span><b>{c.count}</b></div>) : <p className="cms-muted">Nothing yet.</p>}</div>
          </div>
          <p className="cms-muted">Counts start once your website is published. Visits are page loads, not unique people.</p>
        </>
      )}
    </CmsModal>
  );
}

/* ── enquiries ── */
export function EnquiriesModal({ onClose, onChange }) {
  const { toast } = useToast();
  const { ask, dialog } = useConfirm();
  const [rows, setRows] = useState(null);
  const load = useCallback(async () => { try { setRows((await api.get("/cms-admin/enquiries", { silent: true })).data); } catch { setRows([]); } }, []);
  useEffect(() => { load(); }, [load]);
  const act = async (fn, ok) => { try { await fn(); ok && toast.success(ok); await load(); onChange && onChange(); } catch (e) { toast.error(errMsg(e, "Something went wrong")); } };
  const unread = (rows || []).filter((r) => r.status === "new").length;
  return (
    <CmsModal wide title="Website enquiries" onClose={onClose} footer={<><Button3D variant="cancel" disabled={!unread} onClick={() => act(() => api.post("/cms-admin/enquiries/read-all", {}, { silent: true }))}>Mark all read</Button3D><Button3D variant="cancel" onClick={onClose}>Close</Button3D></>}>
      {rows === null ? <p className="cms-muted">Loading…</p> : rows.length === 0 ? <div className="cms-empty"><b>No enquiries yet</b><p>Messages from the form on your website's contact section appear here.</p></div> : (
        <div className="cms-enq">
          {rows.map((r) => (
            <div className={`cms-enq-row${r.status === "new" ? " new" : ""}`} key={r.id}>
              <div className="cms-enq-head"><b>{r.name}</b>{r.status === "new" && <i>New</i>}<small>{when(r.createdAt)}</small></div>
              <p>{r.message}</p>
              <div className="cms-enq-contact">{r.phone && <a href={`tel:${r.phone}`}>{r.phone}</a>}{r.email && <a href={`mailto:${r.email}`}>{r.email}</a>}</div>
              <div className="cms-enq-act">
                <Mini onClick={() => act(() => api.patch(`/cms-admin/enquiries/${r.id}`, { status: r.status === "new" ? "read" : "new" }, { silent: true }))}>{r.status === "new" ? "Mark read" : "Mark unread"}</Mini>
                <Mini variant="danger" onClick={() => ask({ title: "Delete this enquiry?", message: "The message will be removed for good.", confirmLabel: "Delete" }).then((ok) => ok && act(() => api.delete(`/cms-admin/enquiries/${r.id}`, { silent: true, confirmed: true }), "Enquiry deleted"))}>Delete</Mini>
              </div>
            </div>
          ))}
        </div>
      )}
      {dialog}
    </CmsModal>
  );
}

/* ── custom domain ── */
export function DomainModal({ onClose, onChange }) {
  const { toast } = useToast();
  const { ask, dialog } = useConfirm();
  const [d, setD] = useState(null);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { api.get("/cms-admin/site/domain", { silent: true }).then((r) => { setD(r.data); setValue(r.data.domain); }).catch(() => setD({ domain: "" })); }, []);
  const run = async (fn, ok) => { setBusy(true); try { const r = await fn(); setD(r.data); ok && toast.success(ok); onChange && onChange(); } catch (e) { toast.error(errMsg(e, "Something went wrong")); if (e.response && e.response.data && e.response.data.txtValue) setD(e.response.data); } finally { setBusy(false); } };
  const copy = (t) => navigator.clipboard && navigator.clipboard.writeText(t).then(() => toast.success("Copied"));
  return (
    <CmsModal title="Use your own domain" onClose={onClose} footer={<Button3D variant="cancel" onClick={onClose}>Close</Button3D>}>
      {!d ? <p className="cms-muted">Loading…</p> : (
        <div className="cms-fields">
          <div className="cms-mat-row"><Mat label="Your domain (www.myrestaurant.com)" type="text" value={value} onChange={(e) => setValue(e.target.value)} /><Button3D disabled={busy || !value.trim() || value.trim() === d.domain} onClick={() => run(() => api.put("/cms-admin/site/domain", { domain: value }, { silent: true }), "Domain saved — now add the DNS records")}>Save</Button3D></div>
          {d.domain && (
            <div className="cms-dns">
              <p><b>{d.verified ? "Connected" : "Step 1 — prove you own it"}</b></p>
              {!d.verified && (<>
                <p className="cms-muted">At your domain provider, add this <b>TXT</b> record, then press Verify (DNS can take a few minutes to a few hours).</p>
                <div className="cms-dnsrow"><span>Host</span><code>{d.txtHost}</code><Mini onClick={() => copy(d.txtHost)}>Copy</Mini></div>
                <div className="cms-dnsrow"><span>Value</span><code>{d.txtValue}</code><Mini onClick={() => copy(d.txtValue)}>Copy</Mini></div>
                <Button3D disabled={busy} onClick={() => run(() => api.post("/cms-admin/site/domain/verify", {}, { silent: true }), "Domain verified")}>{busy ? "Checking…" : "Verify"}</Button3D>
              </>)}
              <p style={{ marginTop: 14 }}><b>{d.verified ? "Point the domain here" : "Step 2 — point it to us"}</b></p>
              <p className="cms-muted">Add a <b>CNAME</b> record from <code>{d.domain}</code> to <code>{d.target}</code>. For a bare domain (no www) use your provider's ALIAS / ANAME record.</p>
              <p className="cms-muted">HTTPS certificates for custom domains are issued by your hosting / proxy (for example Cloudflare or your load balancer) — make sure it forwards <code>{d.domain}</code> to this server.</p>
              <Button3D variant="danger" disabled={busy} onClick={() => ask({ title: "Disconnect this domain?", message: "Your website goes back to its normal address.", confirmLabel: "Disconnect" }).then((ok) => ok && run(() => api.delete("/cms-admin/site/domain", { silent: true, confirmed: true }), "Domain disconnected").then(() => setValue("")))}>Disconnect domain</Button3D>
            </div>
          )}
        </div>
      )}
      {dialog}
    </CmsModal>
  );
}

/* ── versions ── */
export function VersionsModal({ base = "/cms-admin/site", onClose, onPreview, onRestore }) {
  const { toast } = useToast();
  const [rows, setRows] = useState(null);
  const [busy, setBusy] = useState("");
  useEffect(() => { api.get(`${base}/versions`, { silent: true }).then((r) => setRows(r.data)).catch(() => setRows([])); }, [base]);
  const get = async (v, fn) => { setBusy(v.id); try { fn((await api.get(`${base}/versions/${v.id}`, { silent: true })).data); } catch (e) { toast.error(errMsg(e, "Could not open that version")); } finally { setBusy(""); } };
  return (
    <CmsModal title="Earlier versions" onClose={onClose} footer={<Button3D variant="cancel" onClick={onClose}>Close</Button3D>}>
      {rows === null ? <p className="cms-muted">Loading…</p> : rows.length === 0 ? <div className="cms-empty"><b>No saved versions yet</b><p>Every time you press Save, a version is kept here (the last 40).</p></div> : (
        <div className="cms-versions">
          {rows.map((v, i) => (
            <div className="cms-version" key={v.id}>
              <span><b>{when(v.createdAt)}</b>{i === 0 && <i>Latest</i>}</span>
              <span className="cms-version-act">
                <Mini disabled={busy === v.id} onClick={() => get(v, onPreview)}>Preview</Mini>
                <Mini disabled={busy === v.id} onClick={() => get(v, (x) => { onRestore(x); onClose(); })}>Restore</Mini>
              </span>
            </div>
          ))}
          <p className="cms-muted">Restoring loads that version into the editor. Nothing changes on your site until you press Save.</p>
        </div>
      )}
    </CmsModal>
  );
}

/* ── shortcuts ── */
export function ShortcutsModal({ rows, onClose }) {
  return (
    <CmsModal title="Keyboard shortcuts" onClose={onClose} footer={<Button3D variant="cancel" onClick={onClose}>Close</Button3D>}>
      <div className="cms-shortcuts">{rows.map(([k, l]) => <div key={l}><kbd>{k}</kbd><span>{l}</span></div>)}</div>
    </CmsModal>
  );
}

/* ── first-use tour ── */
export function Tour({ id, steps, onDone }) {
  const key = `cms-tour-${id}`;
  const [i, setI] = useState(() => { try { return localStorage.getItem(key) ? -1 : 0; } catch { return -1; } });
  const [rect, setRect] = useState(null);
  const step = i >= 0 ? steps[i] : null;
  const measure = useCallback(() => { const el = step && document.querySelector(step.sel); setRect(el ? el.getBoundingClientRect() : null); }, [step]);
  useLayoutEffect(() => { measure(); window.addEventListener("resize", measure); return () => window.removeEventListener("resize", measure); }, [measure]);
  if (!step) return null;
  const finish = () => { try { localStorage.setItem(key, "1"); } catch { /* ignore */ } setI(-1); onDone && onDone(); };
  const last = i === steps.length - 1;
  const r = rect || { left: window.innerWidth / 2 - 10, top: window.innerHeight / 2 - 10, width: 20, height: 20, right: window.innerWidth / 2 + 10, bottom: window.innerHeight / 2 + 10 };
  const PW = 320, PH = 190, vw = window.innerWidth, vh = window.innerHeight;
  const clampX = (x) => Math.min(Math.max(12, x), vw - PW - 12), clampY = (y) => Math.min(Math.max(12, y), vh - PH - 12);
  let pos;
  if (r.bottom + PH + 24 < vh) pos = { left: clampX(r.left), top: r.bottom + 14 };                 // room underneath
  else if (r.top - PH - 24 > 0) pos = { left: clampX(r.left), top: r.top - PH - 14 };                // room above
  else if (r.left - PW - 24 > 0) pos = { left: r.left - PW - 14, top: clampY(r.top) };               // room on the left
  else pos = { left: clampX(r.right - PW - 20), top: clampY(r.bottom - PH - 20) };                   // big target: sit inside it
  return (
    <div className="cms-tour">
      <div className="cms-tour-hole" style={{ left: r.left - 6, top: r.top - 6, width: r.width + 12, height: r.height + 12 }} />
      <div className="cms-tour-pop" style={pos} role="dialog" aria-label="Quick tour">
        <small>Step {i + 1} of {steps.length}</small><b>{step.title}</b><p>{step.text}</p>
        <div><Mini onClick={finish}>Skip tour</Mini><Button3D onClick={() => (last ? finish() : setI(i + 1))}>{last ? "Got it" : "Next"}</Button3D></div>
      </div>
    </div>
  );
}

/* ── search-result preview (what Google shows) ── */
export function SeoPreview({ seo = {}, name, brand = {}, address }) {
  const title = (seo.title || `${brand.name || "Your restaurant"} — ${brand.tagline || ""}`).trim().replace(/ —\s*$/, "");
  const desc = seo.description || brand.tagline || "Add a short description so people know what to expect.";
  const clip = (t, n) => (t.length > n ? t.slice(0, n - 1).trimEnd() + "…" : t);
  return (
    <div className="cms-ctl">
      <span className="cms-ctl-label">How it looks on Google</span>
      <div className="cms-serp">
        <div className="cms-serp-url"><span className="cms-serp-fav">{brand.name ? brand.name[0] : "•"}</span><span>{address || "yourname"}</span></div>
        <div className="cms-serp-title">{clip(title, 60)}</div>
        <div className="cms-serp-desc">{clip(desc, 155)}</div>
        {title.length > 60 && <small className="cms-warn-s">Title is long — Google cuts it at about 60 characters.</small>}
        {(seo.description || "").length > 0 && (seo.description || "").length < 70 && <small className="cms-warn-s">Description is short — aim for 70–155 characters.</small>}
      </div>
    </div>
  );
}

/** text that still looks like the template's sample content */
export function sampleHits(content = {}, defaults = {}) {
  const hits = [], b = content.brand || {}, d = defaults.brand || {};
  const same = (a, z) => a && z && String(a).trim().toLowerCase() === String(z).trim().toLowerCase();
  if (same(b.name, d.name) || same(b.name, "Your Restaurant")) hits.push("restaurant name");
  if (same(b.phone, d.phone) || /90000 ?00000/.test(b.phone || "")) hits.push("phone number");
  if (same(b.email, d.email) || /@example\.com$/i.test(b.email || "")) hits.push("email address");
  if (same(b.address, d.address) || /^1?2 Main Street/i.test(b.address || "")) hits.push("address");
  const h = content.hero || {}, hd = defaults.hero || {};
  if (same(h.title, hd.title)) hits.push("headline");
  return hits;
}
