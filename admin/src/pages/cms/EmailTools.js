/**
 * EmailTools — panels used by the e-mail editor:
 *   CheckPanel     spam score + broken-link check of the current e-mail
 *   SendPanel      "send to my customers": audience picker, confirmation, live progress, recent sends
 *   SaveAsModal    keep the current design as one of "my templates"
 */
import React, { useCallback, useEffect, useRef, useState } from "react";
import api from "../../api";
import { useToast } from "../../useToast";
import Button3D from "../../components/Button3D";
import { CmsModal } from "./editorKit";
import { CustomDatePicker } from "../../components/CustomDatePicker";
import { CustomTimePicker } from "../../components/CustomTimePicker";
import { fmtDateTime } from "../../utils/dateUtils";
import FieldEditor from "./FieldEditor";
import { Block, Check, Mat, Mini, Pills, Radio } from "./ui";

const errMsg = (e, d) => (e && e.response && e.response.data && e.response.data.error) || d;

export function CheckPanel({ id, content }) {
  const [res, setRes] = useState(null);
  const [busy, setBusy] = useState(false);
  const { toast } = useToast();
  const run = async () => { setBusy(true); try { setRes((await api.post(`/cms-admin/emails/${id}/check`, { content }, { silent: true })).data); } catch (e) { toast.error(errMsg(e, "Could not run the checks")); } finally { setBusy(false); } };
  return (
    <div className="cms-fields">
      {quickChecks(content).length > 0 && <ul className="cms-issues">{quickChecks(content).map((i, k) => <li key={k} className={i[0]}><span>{""}</span>{i[1]}</li>)}</ul>}
      <p className="cms-muted">Checks your wording for spam triggers and opens every link to make sure it works. Takes a few seconds.</p>
      <Button3D disabled={busy} onClick={run}>{busy ? "Checking…" : res ? "Check again" : "Run checks"}</Button3D>
      {res && (
        <>
          <div className={`cms-score ${res.level}`}><b>{res.score}</b><span>/ 10 spam risk · {res.level === "good" ? "Looking good" : res.level === "ok" ? "Could be better" : "Likely to be filtered"}</span></div>
          <ul className="cms-issues">{res.items.map((i, k) => <li key={k} className={i.level}><span>{""}</span>{i.msg}</li>)}</ul>
          <h4 className="cms-h4">Links ({res.links.length})</h4>
          {res.links.length === 0 ? <p className="cms-muted">No web links to check.</p> : (
            <ul className="cms-issues">{res.links.map((l) => <li key={l.url} className={l.ok ? "ok" : "bad"}><span>{""}</span><em title={l.url}>{l.url.replace(/^https?:\/\//, "").slice(0, 46)}</em> <small>{l.note}</small></li>)}</ul>
          )}
          <p className="cms-muted">Email size: {res.sizeKb} KB (Gmail clips messages over 102 KB).</p>
        </>
      )}
    </div>
  );
}

const AUDS = [["all", "All customers"], ["recent30", "Ordered in the last 30 days"], ["recent90", "Ordered in the last 90 days"], ["inactive90", "Inactive — no order in 90 days"], ["birthdays", "Birthdays this month"], ["pick", "Choose customers"], ["custom", "Type email addresses"]];

function SendBody({ id, content, to, setTo, sendTest, busy }) {
  const { toast } = useToast();
  const [aud, setAud] = useState(null);
  const [type, setType] = useState("all");
  const [picked, setPicked] = useState(new Set());
  const [q, setQ] = useState("");
  const [typed, setTyped] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [later, setLater] = useState(false);
  const [at, setAt] = useState("");
  const [job, setJob] = useState(null);
  const [, setSends] = useState([]);
  const poll = useRef(null);

  const loadSends = useCallback(() => api.get("/cms-admin/emails/sends", { silent: true }).then((r) => setSends(r.data)).catch(() => {}), []);
  useEffect(() => { api.get("/cms-admin/emails/audience", { silent: true }).then((r) => setAud(r.data)).catch(() => setAud({ error: true })); loadSends(); return () => clearInterval(poll.current); }, [loadSends]);

  const typedList = typed.split(/[\s,;]+/).map((s) => s.trim().toLowerCase()).filter((s) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s));
  const count = !aud || aud.error ? 0 : type === "all" ? aud.sendable : type === "recent30" ? aud.recent30 : type === "recent90" ? aud.recent90 : type === "inactive90" ? aud.inactive90 : type === "birthdays" ? aud.birthdays : type === "pick" ? picked.size : new Set(typedList).size;
  const body = () => ({ content, ...(later && at ? { scheduleAt: new Date(at).toISOString() } : {}), audience: type === "inactive90" ? { type: "inactive" } : type === "birthdays" ? { type: "birthdays" } : type === "recent30" ? { type: "recent", days: 30 } : type === "recent90" ? { type: "recent", days: 90 } : type === "pick" ? { type: "pick", ids: [...picked] } : type === "custom" ? { type: "custom", emails: typedList } : { type: "all" } });
  const send = async () => {
    setConfirm(false);
    try {
      const { data } = await api.post(`/cms-admin/emails/${id}/send`, body(), { silent: true });
      if (data.scheduled) { toast.success(`Scheduled for ${fmtDateTime(at)}`); setLater(false); setAt(""); loadSends(); return; }
      setJob({ id: data.id, total: data.total, sent: 0, failed: 0, status: "sending" });
      clearInterval(poll.current);
      poll.current = setInterval(async () => { try { const r = (await api.get("/cms-admin/emails/sends", { silent: true })).data; setSends(r); const j = r.find((x) => x.id === data.id); if (j) { setJob(j); if (j.status !== "sending") { clearInterval(poll.current); j.status === "done" ? toast.success(`Sent to ${j.sent} customer${j.sent === 1 ? "" : "s"}`) : toast.error(j.note || "Sending failed"); } } } catch { /* retry on next tick */ } }, 1500);
    } catch (e) { toast.error(errMsg(e, "Could not start sending")); }
  };
  const list = aud && !aud.error ? aud.customers.filter((c) => !q || `${c.name} ${c.email}`.toLowerCase().includes(q.toLowerCase())) : [];
  const sending = job && job.status === "sending";

  return (
    <div className="cms-fields">
      <div className="cms-ctl"><span className="cms-ctl-label">Send a test to yourself</span>
        <Mat label="Your email address" type="email" value={to} onChange={(e) => setTo(e.target.value)} />
        <Button3D variant="cancel" disabled={!to || !!busy} onClick={sendTest}>{busy === "test" ? "Sending…" : "Send test email"}</Button3D></div>

      <div className="cms-ctl"><span className="cms-ctl-label">Send to my customers</span>
        {!aud ? <p className="cms-muted">Loading customers…</p> : aud.error ? <p className="cms-muted">Could not load your customers.</p> : (
          <>
            {!aud.smtp && <p className="cms-warn">Email sending isn't set up on the server yet (SMTP_USER / SMTP_PASS), so only previews and HTML export work.</p>}
            <div className="cms-aud">{AUDS.map(([k, l]) => <Radio key={k} name="aud" checked={type === k} onChange={() => setType(k)} extra={["all", "recent30", "recent90", "inactive90", "birthdays"].includes(k) ? <b>{k === "all" ? aud.sendable : aud[k]}</b> : null}>{l}</Radio>)}</div>
            {type === "pick" && (
              <div className="cms-pick"><Mat label="Search name or email" type="search" value={q} onChange={(e) => setQ(e.target.value)} />
                <div className="cms-pick-list">{list.slice(0, 200).map((c) => <Check key={c.id} checked={picked.has(c.id)} onChange={() => setPicked((s) => { const n = new Set(s); n.has(c.id) ? n.delete(c.id) : n.add(c.id); return n; })}>{c.name || "—"} <small>{c.email}</small></Check>)}{!list.length && <p className="cms-muted">No customers with an email address.</p>}</div></div>
            )}
            {type === "custom" && <Mat textarea rows={4} label="Email addresses (comma or space separated)" value={typed} onChange={(e) => setTyped(e.target.value)} />}
            <p className="cms-muted">{aud.withEmail} customers have an email address{aud.optedOut ? ` · ${aud.optedOut} unsubscribed (skipped)` : ""}. Every email gets an unsubscribe link and tags like {"{{first_name}}"} are filled in for each customer.</p>
            <Check checked={later} onChange={() => setLater((v) => !v)}>Send later</Check>
            {later && (() => {
              const [atD, atT] = (at || "").split("T");
              const minD = new Date(Date.now() + 10 * 6e4); const pad2 = (n) => String(n).padStart(2, "0");
              const minDay = `${minD.getFullYear()}-${pad2(minD.getMonth() + 1)}-${pad2(minD.getDate())}`;
              return <div className="cms-dt-row"><CustomDatePicker label="Date" value={atD || ""} min={minDay} onChange={(v) => setAt(v ? `${v}T${atT || "09:00"}` : "")} /><CustomTimePicker label="Time" value={atT || ""} isToday={atD === minDay} onChange={(v) => atD && setAt(`${atD}T${v}`)} /></div>;
            })()}
            <Button3D disabled={!count || !aud.smtp || sending || (later && !at)} onClick={() => setConfirm(true)}>{sending ? "Sending…" : later ? `Schedule for ${count} customer${count === 1 ? "" : "s"}` : `Send to ${count} customer${count === 1 ? "" : "s"}`}</Button3D>
          </>
        )}
      </div>

      {job && (
        <div className="cms-job"><div className="cms-progress"><i style={{ width: `${Math.min(100, ((job.sent + job.failed) / Math.max(1, job.total)) * 100)}%` }} /></div>
          <small>{job.status === "sending" ? "Sending…" : job.status === "done" ? "Finished" : "Failed"} · {job.sent} sent{job.failed ? ` · ${job.failed} failed` : ""} of {job.total}</small></div>
      )}
      {confirm && (
        <CmsModal title={later ? "Schedule this email?" : "Send this email?"} onClose={() => setConfirm(false)} footer={<><Button3D variant="cancel" onClick={() => setConfirm(false)}>Cancel</Button3D><Button3D onClick={send}>{later ? "Schedule" : "Send now"}</Button3D></>}>
          <p>You're about to email <b>{count}</b> customer{count === 1 ? "" : "s"}{later && at ? <> on <b>{fmtDateTime(at)}</b></> : "."}</p>
          <p className="cms-muted">Subject: <b>{content.subject || "(none)"}</b></p>
          <p className="cms-muted">Tip: send a test to yourself and run the checks first. Sent emails can't be recalled.</p>
        </CmsModal>
      )}
    </div>
  );
}

export function SaveAsModal({ base, onClose, onSave }) {
  const [name, setName] = useState(`My ${base}`);
  return (
    <CmsModal title="Save as my template" onClose={onClose} footer={<><Button3D variant="cancel" onClick={onClose}>Cancel</Button3D><Button3D disabled={!name.trim()} onClick={() => onSave(name.trim())}>Save template</Button3D></>}>
      <p className="cms-muted">Keeps your current wording, colours and links as a new template you can reuse any time. The original stays untouched.</p>
      <Mat label="Template name" type="text" value={name} maxLength={60} autoFocus onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && name.trim() && onSave(name.trim())} />
    </CmsModal>
  );
}


/* ── Send tab: Send · History · Automatic ── */
export function SendPanel(props) {
  const [sub, setSub] = useState("send");
  return (
    <div>
      <Pills className="cms-subpills" label="Send options" items={[["send", "Send"], ["history", "History"], ["auto", "Automatic"]]} value={sub} onChange={setSub} />
      {sub === "send" && <SendBody {...props} />}
      {sub === "history" && <HistoryPanel />}
      {sub === "auto" && <AutoPanel id={props.id} />}
    </div>
  );
}

const fmt = (d) => (d ? fmtDateTime(d) : "—");
const pct = (n, t) => (t ? `${Math.round((n / t) * 100)}%` : "0%");

function HistoryPanel() {
  const { toast } = useToast();
  const [rows, setRows] = useState(null);
  const [open, setOpen] = useState("");
  const [detail, setDetail] = useState(null);
  const load = useCallback(() => api.get("/cms-admin/emails/sends", { silent: true }).then((r) => setRows(r.data)).catch(() => setRows([])), []);
  useEffect(() => { load(); }, [load]);
  const show = async (sid) => { if (open === sid) { setOpen(""); return; } setOpen(sid); setDetail(null); try { setDetail((await api.get(`/cms-admin/emails/sends/${sid}`, { silent: true })).data); } catch { setOpen(""); } };
  const cancel = async (sid) => { try { await api.delete(`/cms-admin/emails/sends/${sid}`, { silent: true, confirmed: true }); toast.success("Scheduled email cancelled"); load(); } catch (e) { toast.error(errMsg(e, "Could not cancel")); } };
  if (!rows) return <p className="cms-muted">Loading history…</p>;
  if (!rows.length) return <p className="cms-muted">Nothing sent yet. Emails you send, schedule or trigger automatically appear here with who received them and who opened or clicked.</p>;
  return (
    <div className="cms-hist">
      <p className="cms-muted">Opens are counted when the customer's email app loads images; some apps block this, so real opens may be higher.</p>
      {rows.map((s) => (
        <div key={s.id} className="cms-hist-row">
          <button type="button" className="cms-hist-head" onClick={() => show(s.id)}>
            <b>{s.subject || s.templateName}</b>
            <small>{s.trigger ? `Automatic · ${s.trigger}` : s.status === "scheduled" ? `Scheduled · ${fmt(s.scheduledFor)}` : fmt(s.createdAt)}</small>
            <span className={`cms-chip ${s.status}`}>{s.status}</span>
            <small>{s.sent}/{s.total} sent · {s.uniqueOpens || 0} opened ({pct(s.uniqueOpens || 0, s.sent)}) · {s.uniqueClicks || 0} clicked ({pct(s.uniqueClicks || 0, s.sent)})</small>
          </button>
          {s.status === "scheduled" && <Mini variant="danger" onClick={() => cancel(s.id)}>Cancel</Mini>}
          {open === s.id && (!detail ? <p className="cms-muted">Loading…</p> : (
            <div className="cms-hist-table"><table><thead><tr><th>Customer</th><th>Status</th><th>Opens</th><th>Clicks</th></tr></thead>
              <tbody>{(detail.recipients || []).map((r) => <tr key={r.i}><td>{r.name || "—"}<small>{r.email}</small></td><td>{r.status}</td><td>{r.opens || 0}{r.openedAt ? <small>{fmt(r.openedAt)}</small> : null}</td><td>{r.clicks || 0}{r.clickedAt ? <small>{fmt(r.clickedAt)}</small> : null}</td></tr>)}</tbody></table>
              {detail.note && <p className="cms-warn">{detail.note}</p>}</div>
          ))}
        </div>
      ))}
    </div>
  );
}

function AutoPanel({ id }) {
  const { toast } = useToast();
  const [rows, setRows] = useState(null);
  const load = useCallback(() => api.get("/cms-admin/emails/automations", { silent: true }).then((r) => setRows(r.data)).catch(() => setRows([])), []);
  useEffect(() => { load(); }, [load]);
  const put = async (key, enabled) => { try { await api.put(`/cms-admin/emails/automations/${key}`, { enabled, templateId: id }, { silent: true }); toast.success(enabled ? "Automatic email turned on" : "Automatic email turned off"); load(); } catch (e) { toast.error(errMsg(e, "Could not update")); } };
  if (!rows) return <p className="cms-muted">Loading…</p>;
  return (
    <div className="cms-auto">
      <p className="cms-muted">Pick which email is sent automatically. Each one uses a single template — turn it on here to use <b>this</b> template. Your last saved version is what customers get, so save first.</p>
      {rows.map((a) => {
        const mine = a.enabled && a.templateId === id;
        return (
          <div key={a.key} className={`cms-auto-row${a.enabled ? " on" : ""}`}>
            <div><b>{a.label}</b><small>{a.desc}</small>{a.enabled && <small className="cms-auto-using">{mine ? "Using this template" : `Using “${a.templateName}”`}</small>}</div>
            <div className="cms-auto-btns">
              {!mine && <Mini onClick={() => put(a.key, true)}>{a.enabled ? "Use this one" : "Turn on"}</Mini>}
              {a.enabled && <Mini variant="danger" onClick={() => put(a.key, false)}>Turn off</Mini>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ── Design tab: themes · blocks · images · social links · merge tags ── */
const BLOCK_PALETTE = [["text", "Text"], ["button", "Button"], ["divider", "Divider"], ["spacer", "Spacer"], ["video", "Video"], ["social", "Social links"]];
const BLOCK_DEFAULT = { text: { heading: "A short heading", text: "Write your message here." }, button: { buttonText: "Book a table", url: "" }, video: { alt: "Watch our story", url: "", image: "" }, divider: {}, spacer: { height: "m" }, social: {} };

export function DesignPanel({ tpl, content, onChange, onUpload, themes, tags, toast, focus }) {
  const byKey = (k) => tpl.schema.find((f) => f.key === k);
  const addBlock = (type) => {
    const f = byKey("blocks"); if (!f) return;
    const list = content.blocks || [];
    if (list.length >= f.max) { toast.error(`You can add up to ${f.max} blocks`); return; }
    onChange({ ...content, blocks: [...list, { type, position: "bottom", align: "center", ...BLOCK_DEFAULT[type] }] }, "blocks");
  };
  const addImage = () => { const f = byKey("images"); const list = content.images || []; if (list.length >= f.max) { toast.error(`You can add up to ${f.max} images`); return; } onChange({ ...content, images: [...list, { src: "", alt: "", link: "", position: "bottom", size: "full", align: "center" }] }, "images"); };
  const applyTheme = (t) => onChange({ ...content, theme: t.id, ...(t.accent ? { accent: t.accent } : {}) }, "theme");
  const copyTag = async (t) => { try { await navigator.clipboard.writeText(`{{${t}}}`); toast.success(`{{${t}}} copied — paste it into any text`); } catch { toast.error("Could not copy"); } };
  const pick = (...keys) => keys.map(byKey).filter(Boolean);
  const onFields = (v) => onChange({ ...v, styles: content.styles, links: content.links }, "design");
  return (
    <div className="cms-fields">
      <Block title="Header" hint="Colour theme — one click">
        <div className="cms-themes">{(themes || []).map((t) => <button type="button" key={t.id || "orig"} className={`cms-theme${(content.theme || "") === t.id ? " on" : ""}`} onClick={() => applyTheme(t)}><i style={{ background: t.dark ? "#16181d" : "#fff", borderColor: t.accent || "#ccc" }}><u style={{ background: t.accent || "#c0392b" }} /></i><span>{t.label}</span></button>)}</div>
      </Block>
      <Block title="Body" hint="Add blocks and pictures to your email">
        <div className="cms-palette">{BLOCK_PALETTE.map(([k, l]) => <Mini key={k} onClick={() => addBlock(k)}>{l}</Mini>)}<Mini onClick={addImage}>Image</Mini></div>
        <p className="cms-muted">New items go to the bottom. <b>Drag a picture in the email</b> to move it between sections or sideways, and drag its corner handle to resize. Opacity and rounded corners are in the picture's settings below.</p>
        <FieldEditor fields={pick("blocks", "images")} value={content} onChange={onFields} onUpload={onUpload} focus={focus} />
      </Block>
      {pick("couponCode").length > 0 && (
        <Block title="Offer" hint="Fills {{coupon_code}} anywhere in the email">
          <FieldEditor fields={pick("couponCode")} value={content} onChange={onFields} onUpload={onUpload} />
        </Block>
      )}
      {pick("social").length > 0 && (
        <Block title="Footer" hint="Social links shown at the bottom">
          <FieldEditor fields={pick("social")} value={content} onChange={onFields} onUpload={onUpload} focus={focus} />
        </Block>
      )}
      <Block title="Personalise" hint="Type these in any text — each customer gets their own details. Tap one to copy it.">
        <div className="cms-palette">{(tags || []).map(([t]) => <Mini key={t} onClick={() => copyTag(t)}>{`{{${t}}}`}</Mini>)}</div>
      </Block>
    </div>
  );
}

/* ── quick client-side checks shown instantly above the full check ── */
export function quickChecks(content) {
  const out = [];
  const subj = String(content.subject || "");
  if (!subj.trim()) out.push(["bad", "The subject line is empty."]);
  else if (subj.length > 60) out.push(["warn", `Subject is ${subj.length} characters — keep it under 60 so phones don't cut it off.`]);
  const noAlt = [...(content.images || []).filter((i) => i.src && !String(i.alt || "").trim()), ...(content.blocks || []).filter((b) => b.type === "video" && b.image && !String(b.alt || "").trim())].length;
  if (noAlt) out.push(["warn", `${noAlt} image${noAlt > 1 ? "s are" : " is"} missing a description (Design tab).`]);
  const bad = [...(content.images || []).filter((i) => i.link && !/^(https?:\/\/|mailto:|tel:)/i.test(i.link)), ...(content.blocks || []).filter((b) => (b.type === "button" || b.type === "video") && b.url && !/^(https?:\/\/|mailto:|tel:)/i.test(b.url))].length;
  if (bad) out.push(["warn", `${bad} link${bad > 1 ? "s don't" : " doesn't"} start with https:// and won't work.`]);
  const noUrl = (content.blocks || []).filter((b) => (b.type === "button" || b.type === "video") && !b.url).length;
  if (noUrl) out.push(["warn", `${noUrl} button/video block${noUrl > 1 ? "s have" : " has"} no link yet.`]);
  if (!String(content.preheader || "").trim()) out.push(["info", "Add preview text — it shows next to the subject in the inbox."]);
  return out;
}

/* ── versions of this template ── */
export function VersionsModal({ id, onClose, onRestore }) {
  const [rows, setRows] = useState(null);
  const { toast } = useToast();
  useEffect(() => { api.get(`/cms-admin/emails/${id}/versions`, { silent: true }).then((r) => setRows(r.data)).catch(() => setRows([])); }, [id]);
  const restore = async (v) => { try { const { data } = await api.get(`/cms-admin/emails/${id}/versions/${v.id}`, { silent: true }); onRestore(data.content); toast.success("Version restored — press Save to keep it"); onClose(); } catch (e) { toast.error(errMsg(e, "Could not load that version")); } };
  return (
    <CmsModal title="Version history" onClose={onClose} footer={<Button3D variant="cancel" onClick={onClose}>Close</Button3D>}>
      <p className="cms-muted">A version is kept each time you press Save (the last 30). Restoring puts it in the editor — you can undo it.</p>
      {!rows ? <p className="cms-muted">Loading…</p> : !rows.length ? <p className="cms-muted">No saved versions yet. Press Save to create the first one.</p> : (
        <ul className="cms-vers">{rows.map((v, i) => <li key={v.id}><span>{fmt(v.createdAt)}{i === 0 ? " · latest" : ""}</span><Mini onClick={() => restore(v)}>Restore</Mini></li>)}</ul>
      )}
    </CmsModal>
  );
}

/* ── PDF: opens the print dialog for the exported email (choose "Save as PDF") ── */
export function printHtml(html) {
  const f = document.createElement("iframe");
  f.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
  document.body.appendChild(f);
  f.srcdoc = html.replace("</head>", "<style>@page{margin:10mm}body{-webkit-print-color-adjust:exact;print-color-adjust:exact}</style></head>");
  f.onload = () => { try { f.contentWindow.focus(); f.contentWindow.print(); } finally { setTimeout(() => f.remove(), 2000); } };
}
