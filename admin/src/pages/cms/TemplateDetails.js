/**
 * TemplateDetails — details POPUP of one template, shown over its gallery with a dimmed overlay
 * (kind="website" → opened from /website/templates/:id, kind="email" → /email-templates/:id; the gallery pages render it).
 * Large live preview + facts, and the Preview / Use this buttons that used to sit on the grid cards.
 */
import React, { useEffect, useRef, useState } from "react";
import { BackBtn, Pills } from "./ui";
import { useNavigate } from "react-router-dom";
import api from "../../api";
import { useToast } from "../../useToast";
import Button3D from "../../components/Button3D";
import PageLoader from "../../components/PageLoader";
import { DeviceFrame, DeviceToggle } from "./DeviceFrame";
import FullPreview from "./FullPreview";
import { emailThumb, siteThumb } from "./thumbs";
import "../Common.css";
import "./Cms.css";

const LINK_GUARD = "document.addEventListener('click',function(e){if(e.target.closest('a'))e.preventDefault()},true)";
const errMsg = (e, d) => (e && e.response && e.response.data && e.response.data.error) || d;
const PAGES = [["home", "Home"], ["menu", "Menu"], ["about", "About"], ["contact", "Contact"]];

/** dimmed overlay + dialog shell (module level so the preview iframe is not remounted on every render) */
function Pop({ onClose, children }) {
  return <div className="cms-modal-bg cms-pop-bg" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}><div className="cms-pop" role="dialog" aria-modal="true" aria-label="Template details">{children}</div></div>;
}

export default function TemplateDetails({ kind, id, onClose }) {
  const navigate = useNavigate();
  const { toast } = useToast();
  const isSite = kind === "website";
  const [, setMeta] = useState(null);
  const [item, setItem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [html, setHtml] = useState("");
  const [device, setDevice] = useState("laptop");
  const [pg, setPg] = useState("home");
  const [full, setFull] = useState(false);
  const [busy, setBusy] = useState(false);
  const stageIfr = useRef(null);

  useEffect(() => {
    (async () => {
      try {
        if (isSite) {
          const m = await api.get("/cms-admin/templates", { silent: true });
          setMeta(m.data); setItem(m.data.websites.find((w) => w.id === id) || null);
        } else {
          const { data } = await api.get(`/cms-admin/emails/${id}`, { silent: true }); setItem(data);
        }
      } catch (e) { toast.error(errMsg(e, "Could not load the template")); }
      setLoading(false);
    })();
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!item) return;
    const req = isSite
      ? api.get(`/cms-admin/templates/${id}/preview`, { params: { page: pg }, responseType: "text", silent: true })
      : api.post(`/cms-admin/emails/${id}/export`, { content: item.content }, { responseType: "text", silent: true });
    req.then((r) => setHtml(isSite ? r.data : String(r.data).replace("</body>", `<script>${LINK_GUARD}</script></body>`))).catch(() => setHtml("<p style='font-family:sans-serif;padding:20px'>Preview unavailable</p>"));
  }, [item, pg]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const k = (e) => { if (e.key === "Escape" && !full) onClose(); };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [full]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const h = (e) => {
      if (!stageIfr.current || e.source !== stageIfr.current.contentWindow || !e.data) return;
      if (e.data.cmsPage) setPg(e.data.cmsPage);
      if (e.data.cmsOpen) window.open(String(e.data.cmsOpen), "_blank", "noopener");
    };
    window.addEventListener("message", h); return () => window.removeEventListener("message", h);
  }, []);

  if (loading) return <Pop onClose={onClose}><div className="cms-ed"><PageLoader fill label="Loading template…" /></div></Pop>;
  if (!item) return <Pop onClose={onClose}><div className="cms-ed"><div className="cms-nomatch">Template not found. <Button3D variant="cancel" onClick={() => onClose()}>Close</Button3D></div></div></Pop>;

  const multi = isSite && item.pages === "multi";
  // the gallery template is never changed: "Use this template" makes your own copy (it appears under Recents) and opens it
  const create = async () => {
    setBusy(true);
    try { const { data } = await api.post("/cms-admin/site-copies", { templateId: id }, { silent: true }); toast.success("A copy was added to your Recents — make it yours"); navigate(`/website/editor/${data.id}`); }
    catch (e) { toast.error(errMsg(e, "Could not create your copy")); setBusy(false); }
  };
  const primary = isSite
    ? <Button3D disabled={busy} onClick={create}>{busy ? "Creating…" : "Use this template"}</Button3D>
    : <Button3D onClick={() => navigate(`/email-templates/${id}/edit`)}>{item.custom ? "Edit this design" : "Edit a copy of this template"}</Button3D>;

  const facts = isSite
    ? [["Cuisine", item.cuisine], ["Style", item.motion === "animated" ? "Animated (scroll effects, moving hero)" : "Static (clean, no motion)"], ["Pages", item.pages === "multi" ? "Multi page — Home, Menu, About, Contact" : "Single page — all sections on one page"], ["Includes", "Hero, menu, about, offers, gallery, guest reviews, contact & hours"], ["Editable", "Text, colours, fonts, layout, sections, working hours, menu"]]
    : [["Type", item.category], ["Best for", item.description], ["Editable", "Words, colours, fonts, images, buttons and links"], ["Works in", "Gmail, Outlook, Apple Mail (table-based HTML)"], ["Status", item.custom ? (item.live ? "Live — one of your own designs" : "Recent — one of your own designs") : "Original template — editing it saves your own copy; this one never changes"]];

  return (
    <Pop onClose={onClose}>
    <div className="cms-ed cms-ed-details">
      <div className="cms-ed-top">
        <div className="cms-ed-l">
          <BackBtn onClick={onClose} title="Close" />
          <div className="cms-ed-title"><b>{item.name}</b><small>{isSite ? item.cuisine : item.category}</small></div>
        </div>
        <div className="cms-ed-c cms-details-bar">
          {isSite && <DeviceToggle value={device} onChange={setDevice} />}
          {multi && <Pills items={PAGES} value={pg} onChange={setPg} />}
        </div>
        <div className="cms-ed-r cms-head-btns">{isSite && <Button3D variant="cancel" onClick={() => setFull(true)}>Preview</Button3D>}{primary}<button type="button" className="cms-pop-x" onClick={onClose} aria-label="Close">×</button></div>
      </div>
      <div className="cms-ed-body cms-details-body">
        <div className="cms-ed-work cms-details-stage">
          <div className="cms-details-frame"><DeviceFrame device={isSite ? device : "plain"}><iframe ref={stageIfr} title="Template preview" className="dev-iframe" sandbox="allow-scripts" srcDoc={html} /></DeviceFrame></div>
        </div>
        <aside className="cms-ed-tools cms-details-info">
          <img className="cms-details-thumb" src={isSite ? siteThumb(id) : emailThumb(item.baseId || id)} alt="" />
          <p className="cms-muted">{isSite ? `A ${item.cuisine.toLowerCase()} website you can make your own in minutes.` : item.description}</p>
          {isSite && <div className="cms-tags"><i className={item.motion}>{item.motion === "animated" ? "Animated" : "Static"}</i><i className={`cms-pagetag ${item.pages}`}>{item.pages === "multi" ? "Multi-page · 4 pages" : "Single page"}</i></div>}
          {isSite && <div className="cms-swatches">{[item.theme.bg, item.theme.surface, item.theme.accent, item.theme.fg].map((c, i) => <span key={i} style={{ background: c }} title={c} />)}</div>}
          <dl className="cms-facts">{facts.map(([k, v]) => <React.Fragment key={k}><dt>{k}</dt><dd>{v}</dd></React.Fragment>)}</dl>
        </aside>
      </div>

      {full && isSite && (
        <FullPreview title={item.name} multi={multi} device={device} setDevice={setDevice} onClose={() => setFull(false)}
          getHtml={async (page) => (await api.get(`/cms-admin/templates/${id}/preview`, { params: { page }, responseType: "text", silent: true })).data}>{primary}</FullPreview>
      )}
    </div>
    </Pop>
  );
}
