/**
 * TemplateDetails — details page of one template (kind="website" → /website/templates/:id, kind="email" → /email-templates/:id).
 * Large live preview + facts, and the Preview / Use this buttons that used to sit on the grid cards.
 */
import React, { useEffect, useRef, useState } from "react";
import { BackBtn, Pills } from "./ui";
import { useNavigate, useParams } from "react-router-dom";
import api from "../../api";
import { useToast } from "../../useToast";
import Button3D from "../../components/Button3D";
import PageLoader from "../../components/PageLoader";
import { CmsModal } from "./editorKit";
import { DeviceFrame, DeviceToggle } from "./DeviceFrame";
import FullPreview from "./FullPreview";
import NameChecker from "./NameChecker";
import { emailThumb, siteThumb } from "./thumbs";
import "../Common.css";
import "./Cms.css";

const LINK_GUARD = "document.addEventListener('click',function(e){if(e.target.closest('a'))e.preventDefault()},true)";
const errMsg = (e, d) => (e && e.response && e.response.data && e.response.data.error) || d;
const PAGES = [["home", "Home"], ["menu", "Menu"], ["about", "About"], ["contact", "Contact"]];

export default function TemplateDetails({ kind }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const isSite = kind === "website";
  const listPath = isSite ? "/website" : "/email-templates";
  const [meta, setMeta] = useState(null);
  const [site, setSite] = useState(null);
  const [item, setItem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [html, setHtml] = useState("");
  const [device, setDevice] = useState("laptop");
  const [pg, setPg] = useState("home");
  const [full, setFull] = useState(false);
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState("");
  const [nameOk, setNameOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const stageIfr = useRef(null);

  useEffect(() => {
    (async () => {
      try {
        if (isSite) {
          const [m, s] = await Promise.all([api.get("/cms-admin/templates", { silent: true }), api.get("/cms-admin/site", { silent: true })]);
          setMeta(m.data); setSite(s.data || null); setItem(m.data.websites.find((w) => w.id === id) || null);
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
    const h = (e) => {
      if (!stageIfr.current || e.source !== stageIfr.current.contentWindow || !e.data) return;
      if (e.data.cmsPage) setPg(e.data.cmsPage);
      if (e.data.cmsOpen) window.open(String(e.data.cmsOpen), "_blank", "noopener");
    };
    window.addEventListener("message", h); return () => window.removeEventListener("message", h);
  }, []);

  if (loading) return <div className="cms-ed"><PageLoader fill label="Loading template…" /></div>;
  if (!item) return <div className="cms-ed"><div className="cms-nomatch">Template not found. <Button3D variant="cancel" onClick={() => navigate(listPath)}>Back</Button3D></div></div>;

  const current = isSite && site && site.templateId === id;
  const multi = isSite && item.pages === "multi";
  const create = async () => {
    setBusy(true);
    try { await api.post("/cms-admin/site", { templateId: id, name }, { silent: true }); toast.success("Website created — now make it yours"); navigate("/website/editor"); }
    catch (e) { toast.error(errMsg(e, "Could not create the website")); setBusy(false); }
  };
  const switchTo = async () => {
    setBusy(true);
    try { await api.put("/cms-admin/site", { templateId: id }, { silent: true }); toast.success(`Switched to ${item.name} — your content is kept`); navigate("/website/editor"); }
    catch (e) { toast.error(errMsg(e, "Could not switch template")); setBusy(false); }
  };
  const primary = isSite
    ? (current ? <Button3D onClick={() => navigate("/website/editor")}>Edit my website</Button3D>
      : <Button3D disabled={busy} onClick={() => (site ? switchTo() : (setName(""), setNameOk(false), setNaming(true)))}>{site ? "Switch to this template" : "Use this template"}</Button3D>)
    : <Button3D onClick={() => navigate(`/email-templates/${id}/edit`)}>Edit this template</Button3D>;

  const facts = isSite
    ? [["Cuisine", item.cuisine], ["Style", item.motion === "animated" ? "Animated (scroll effects, moving hero)" : "Static (clean, no motion)"], ["Pages", item.pages === "multi" ? "Multi page — Home, Menu, About, Contact" : "Single page — all sections on one page"], ["Includes", "Hero, menu, about, offers, gallery, guest reviews, contact & hours"], ["Editable", "Text, colours, fonts, layout, sections, working hours, menu"]]
    : [["Type", item.category], ["Best for", item.description], ["Editable", "Words, colours, fonts, images, buttons and links"], ["Works in", "Gmail, Outlook, Apple Mail (table-based HTML)"], ["Status", item.custom ? "One of your own templates" : item.customised ? "You have a customised version saved" : "Original wording"]];

  return (
    <div className="cms-ed cms-ed-details">
      <div className="cms-ed-top">
        <div className="cms-ed-l">
          <BackBtn onClick={() => navigate(listPath)} title="Back to templates" />
          <div className="cms-ed-title"><b>{item.name}</b><small>{isSite ? item.cuisine : item.category}</small></div>
        </div>
        <div className="cms-ed-c cms-details-bar">
          {isSite && <DeviceToggle value={device} onChange={setDevice} />}
          {multi && <Pills items={PAGES} value={pg} onChange={setPg} />}
        </div>
        <div className="cms-ed-r cms-head-btns">{isSite && <Button3D variant="cancel" onClick={() => setFull(true)}>Preview</Button3D>}{primary}</div>
      </div>
      <div className="cms-ed-body cms-details-body">
        <div className="cms-ed-work cms-details-stage">
          <div className="cms-details-frame"><DeviceFrame device={isSite ? device : "plain"}><iframe ref={stageIfr} title="Template preview" className="dev-iframe" sandbox="allow-scripts" srcDoc={html} /></DeviceFrame></div>
        </div>
        <aside className="cms-ed-tools cms-details-info">
          <img className="cms-details-thumb" src={isSite ? siteThumb(id) : emailThumb(item.baseId || id)} alt="" />
          <p className="cms-muted">{isSite ? `A ${item.cuisine.toLowerCase()} website you can make your own in minutes.` : item.description}</p>
          {isSite && <div className="cms-tags"><i className={item.motion}>{item.motion === "animated" ? "✨ Animated" : "Static"}</i><i className={`cms-pagetag ${item.pages}`}>{item.pages === "multi" ? "⧉ Multi-page · 4 pages" : "▭ Single page"}</i></div>}
          {isSite && <div className="cms-swatches">{[item.theme.bg, item.theme.surface, item.theme.accent, item.theme.fg].map((c, i) => <span key={i} style={{ background: c }} title={c} />)}</div>}
          <dl className="cms-facts">{facts.map(([k, v]) => <React.Fragment key={k}><dt>{k}</dt><dd>{v}</dd></React.Fragment>)}</dl>
        </aside>
      </div>

      {full && isSite && (
        <FullPreview title={item.name} multi={multi} device={device} setDevice={setDevice} onClose={() => setFull(false)}
          getHtml={async (page) => (await api.get(`/cms-admin/templates/${id}/preview`, { params: { page }, responseType: "text", silent: true })).data}>{primary}</FullPreview>
      )}
      {naming && (
        <CmsModal title="Choose your website address" onClose={() => setNaming(false)} footer={<><Button3D variant="cancel" onClick={() => setNaming(false)}>Cancel</Button3D><Button3D disabled={!nameOk || busy} onClick={create}>{busy ? "Creating…" : "Create website"}</Button3D></>}>
          <p className="cms-muted">Template: <b>{item.name}</b>. Your site will be live at this address once you publish. The name must be unique.</p>
          <NameChecker value={name} onChange={setName} onResult={setNameOk} />
        </CmsModal>
      )}
    </div>
  );
}
