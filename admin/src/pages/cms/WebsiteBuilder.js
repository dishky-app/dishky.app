/**
 * WebsiteBuilder — the "Website" page: pick a template and manage the site's address / status.
 * Editing itself happens in the full-screen editor (WebsiteEditor, route /website/editor).
 */
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../api";
import { useToast } from "../../useToast";
import Button3D from "../../components/Button3D";
import CollapseSection from "../../components/CollapseSection";
import CollapseChevron from "../../components/CollapseChevron";
import FilterBar from "../../components/FilterBar";
import { CmsModal } from "./editorKit";
import FullPreview from "./FullPreview";
import { ChecklistModal, DomainModal, EnquiriesModal, InsightsModal, QrModal } from "./SiteTools";
import PageLoader from "../../components/PageLoader";
import NameChecker from "./NameChecker";
import TemplateCard from "./TemplateCard";
import { siteThumb } from "./thumbs";
import "../Common.css";
import "./Cms.css";

const errMsg = (e, d) => (e && e.response && e.response.data && e.response.data.error) || d;

export default function WebsiteBuilder() {
  const { toast } = useToast();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [meta, setMeta] = useState(null);
  const [site, setSite] = useState(null);
  const [headerCollapsed, setHeaderCollapsed] = useState(false);
  const [search, setSearch] = useState("");
  const [motion, setMotion] = useState("");
  const [layout, setLayout] = useState("");
  const [modal, setModal] = useState(null); // {type:'create', tpl} | {type:'rename'} | {type:'delete'} | {type:'preview', tpl}
  const [name, setName] = useState("");
  const [nameOk, setNameOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [tool, setTool] = useState(""); // checklist | qr | insights | enquiries | domain
  const [full, setFull] = useState(false);
  const [device, setDevice] = useState("laptop");

  const load = useCallback(async () => {
    try {
      const [m, s] = await Promise.all([api.get("/cms-admin/templates", { silent: true }), api.get("/cms-admin/site", { silent: true })]);
      setMeta(m.data); setSite(s.data || null);
    } catch (e) { toast.error(errMsg(e, "Could not load the website builder")); }
    setLoading(false);
  }, [toast]);
  useEffect(() => { load(); }, [load]);

  const list = useMemo(() => (meta ? meta.websites.filter((t) => (!motion || t.motion === motion) && (!layout || t.pages === layout) && (!search || `${t.name} ${t.cuisine}`.toLowerCase().includes(search.toLowerCase()))) : []), [meta, motion, layout, search]);

  const call = async (fn, ok) => { setBusy(true); try { const r = await fn(); ok && toast.success(ok); return r; } catch (e) { toast.error(errMsg(e, "Something went wrong")); return null; } finally { setBusy(false); } };
  const reloadSite = () => api.get("/cms-admin/site", { silent: true }).then((r) => setSite(r.data || null)).catch(() => {});
  const goLive = async () => { const r = await call(() => api.post("/cms-admin/site/publish", {}, { silent: true }), "Your website is live"); if (r) { setSite(r.data); setFull(false); setTool(""); } else reloadSite(); };
  const toggle = async () => {
    if (site.status === "published") { const r = await call(() => api.post("/cms-admin/site/unpublish", {}, { silent: true }), "Website unpublished"); if (r) setSite(r.data); return; }
    if (site.checklist.some((c) => !c.done)) setTool("checklist"); else setFull(true);
  };
  const rename = async () => { const r = await call(() => api.put("/cms-admin/site", { name }, { silent: true }), "Address changed"); if (r) { setSite(r.data); setModal(null); } };
  const remove = async () => { const r = await call(() => api.delete("/cms-admin/site", { silent: true, confirmed: true }), "Website deleted — the name is free again"); if (r) { setSite(null); setModal(null); } };
  const copy = () => navigator.clipboard && navigator.clipboard.writeText(site.url).then(() => toast.success("Link copied"));

  if (loading) return <div className="inner-page"><PageLoader fill label="Loading your website…" /></div>;
  if (!meta) return null;

  const tplName = site ? (meta.websites.find((t) => t.id === site.templateId) || {}).name : "";
  return (
    <div className="inner-page">
      <div className="header">
        <div className="header-title-row">
          <div className="header-collapse-col">
            <button type="button" className="header-collapse-btn" onClick={() => setHeaderCollapsed((p) => !p)} data-bs-toggle="tooltip" data-bs-placement="top" data-bs-title={headerCollapsed ? "Expand filters" : "Collapse filters"} aria-expanded={!headerCollapsed}><CollapseChevron collapsed={headerCollapsed} /></button>
          </div>
          <div className="header-title-col"><div className="header-title-with-count"><h2 className="title">Website</h2><span className="result-count">{list.length} template(s)</span></div></div>
        </div>
        {site && <Button3D onClick={() => navigate("/website/editor")}>Edit my website</Button3D>}
      </div>

      <CollapseSection collapsed={headerCollapsed}>
        <FilterBar search={search} onSearchChange={setSearch} searchPlaceholder=" Search template or cuisine…"
          groups={[{ label: "Style", options: [["static", "Static"], ["animated", "Animated"]], value: motion, onChange: setMotion }, { label: "Layout", options: [["single", "Single page"], ["multi", "Multi page"]], value: layout, onChange: setLayout }]}
          onClear={() => { setSearch(""); setMotion(""); setLayout(""); }} active={!!search || !!motion || !!layout} />
      </CollapseSection>

      <div className="cms-list-scroll">
        {site && (
          <div className="cms-mysite">
            <div className="cms-mysite-info">
              <span className={`cms-badge ${site.status}`}>{site.status === "published" ? "● Live" : "○ Draft"}</span>
              <b>{site.title || site.name}</b>
              <a href={site.url} target="_blank" rel="noreferrer">{site.url.replace(/^https?:\/\//, "")}</a>
              <small>Template: {tplName} · {site.views || 0} view(s)</small>
            </div>
            <div className="cms-mysite-act">
              <Button3D variant="cancel" onClick={copy}>Copy link</Button3D>
              <Button3D variant="cancel" onClick={() => setTool("qr")}>QR code</Button3D>
              <Button3D variant="cancel" onClick={() => setTool("insights")}>Insights</Button3D>
              <Button3D variant="cancel" onClick={() => setTool("enquiries")}>Enquiries{site.unread ? <span className="cms-count">{site.unread}</span> : null}</Button3D>
              <Button3D variant="cancel" onClick={() => setTool("domain")}>{site.customDomain ? "Domain ✓" : "Own domain"}</Button3D>
              <Button3D variant="cancel" onClick={() => { setName(site.name); setNameOk(true); setModal({ type: "rename" }); }}>Change address</Button3D>
              <Button3D variant={site.status === "published" ? "cancel" : "save"} disabled={busy} onClick={toggle}>{site.status === "published" ? "Unpublish" : `Publish${site.checklist.some((c) => !c.done) ? ` · ${site.checklist.filter((c) => !c.done).length} to do` : ""}`}</Button3D>
              <Button3D variant="danger" onClick={() => setModal({ type: "delete" })}>Delete</Button3D>
            </div>
          </div>
        )}
        <h3 className="cms-sub">{site ? "Switch template" : "Choose a template to start"} <small>— click a template to see details</small></h3>
        <div className="cms-grid">
          {list.map((t) => (
            <TemplateCard key={t.id} image={siteThumb(t.id)} icon={t.emoji} accent={t.theme.accent} title={t.name}
              subtitle={`${t.cuisine} · ${t.motion === "animated" ? "Animated" : "Static"}`} tag={t.pages === "multi" ? { kind: "multi", text: "Multi-page" } : { kind: "single", text: "Single page" }}
              badge={site && site.templateId === t.id ? "In use" : ""} onClick={() => navigate(`/website/templates/${t.id}`)} />
          ))}
          {!list.length && <div className="cms-nomatch">No templates match these filters.</div>}
        </div>
      </div>

      {tool === "checklist" && <ChecklistModal checklist={site.checklist} publishing={busy} onFix={() => navigate("/website/editor")} onClose={() => setTool("")} onContinue={() => { setTool(""); setFull(true); }} />}
      {tool === "qr" && <QrModal url={site.customDomain ? `https://${site.customDomain}` : site.url} name={site.content.brand.name || site.name} onClose={() => setTool("")} />}
      {tool === "insights" && <InsightsModal onClose={() => setTool("")} />}
      {tool === "enquiries" && <EnquiriesModal onClose={() => setTool("")} onChange={reloadSite} />}
      {tool === "domain" && <DomainModal onClose={() => setTool("")} onChange={reloadSite} />}
      {full && site && (
        <FullPreview title={tplName || "Website"} multi={(meta.websites.find((t) => t.id === site.templateId) || {}).pages === "multi"} device={device} setDevice={setDevice} onClose={() => setFull(false)}
          getHtml={async (pg) => (await api.post("/cms-admin/site/preview", { templateId: site.templateId, content: site.content, page: pg, clean: true }, { responseType: "text", silent: true })).data}>
          <Button3D disabled={busy} onClick={goLive}>{busy ? "Publishing…" : "Publish now"}</Button3D>
        </FullPreview>
      )}
      {modal && modal.type === "rename" && (
        <CmsModal title="Change website address" onClose={() => setModal(null)} footer={<><Button3D variant="cancel" onClick={() => setModal(null)}>Cancel</Button3D><Button3D disabled={!nameOk || busy || name === site.name} onClick={rename}>Save address</Button3D></>}>
          <p className="cms-muted">Anyone using the old link will no longer reach your site.</p>
          <NameChecker value={name} onChange={setName} onResult={setNameOk} />
        </CmsModal>
      )}
      {modal && modal.type === "delete" && (
        <CmsModal title="Delete your website?" onClose={() => setModal(null)} footer={<><Button3D variant="cancel" onClick={() => setModal(null)}>Cancel</Button3D><Button3D variant="danger" disabled={busy} onClick={remove}>Delete website</Button3D></>}>
          <p>This removes <b>{site.name}</b> and its content. The address becomes available to others.</p>
        </CmsModal>
      )}
    </div>
  );
}
