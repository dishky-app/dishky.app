/**
 * WebsiteBuilder — the "Website" page: pick a template and manage the site's address / status.
 * Editing itself happens in the full-screen editor (WebsiteEditor, route /website/editor).
 */
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../../api";
import { useToast } from "../../useToast";
import Button3D from "../../components/Button3D";
import CollapseSection from "../../components/CollapseSection";
import CollapseChevron from "../../components/CollapseChevron";
import FilterBar from "../../components/FilterBar";
import { CmsModal } from "./editorKit";
import { DomainModal, EnquiriesModal, InsightsModal, QrModal } from "./SiteTools";
import PageLoader from "../../components/PageLoader";
import NameChecker from "./NameChecker";
import TemplateCard from "./TemplateCard";
import TemplateDetails from "./TemplateDetails";
import { Mini } from "./ui";
import { siteThumb } from "./thumbs";
import "../Common.css";
import "./Cms.css";

import PageBack from "../../components/PageBack";
import { goBack } from "../../utils/goBack";
const errMsg = (e, d) => (e && e.response && e.response.data && e.response.data.error) || d;

export default function WebsiteBuilder() {
  const { toast } = useToast();
  const navigate = useNavigate();
  const { id: detailId } = useParams(); // /website/templates/:id → details popup over the gallery
  const [loading, setLoading] = useState(true);
  const [meta, setMeta] = useState(null);
  const [site, setSite] = useState(null);
  const [items, setItems] = useState([]); // my designs: live + recents
  const [headerCollapsed, setHeaderCollapsed] = useState(false);
  const [search, setSearch] = useState("");
  const [motion, setMotion] = useState("");
  const [modal, setModal] = useState(null); // {type:'create', tpl} | {type:'rename'} | {type:'delete'} | {type:'preview', tpl}
  const [name, setName] = useState("");
  const [nameOk, setNameOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [tool, setTool] = useState(""); // checklist | qr | insights | enquiries | domain

  const load = useCallback(async () => {
    try {
      const [m, s] = await Promise.all([api.get("/cms-admin/templates", { silent: true }), api.get("/cms-admin/site-copies", { silent: true })]);
      setMeta(m.data); setSite(s.data.site || null); setItems(s.data.items || []);
    } catch (e) { toast.error(errMsg(e, "Could not load the website builder")); }
    setLoading(false);
  }, [toast]);
  useEffect(() => { load(); }, [load]);

  const list = useMemo(() => (meta ? meta.websites.filter((t) => (!motion || t.motion === motion) && (!search || `${t.name} ${t.cuisine}`.toLowerCase().includes(search.toLowerCase()))) : []), [meta, motion, search]);

  const call = async (fn, ok) => { setBusy(true); try { const r = await fn(); ok && toast.success(ok); return r; } catch (e) { toast.error(errMsg(e, "Something went wrong")); return null; } finally { setBusy(false); } };
  const reloadSite = () => api.get("/cms-admin/site-copies", { silent: true }).then((r) => { setSite(r.data.site || null); setItems(r.data.items || []); }).catch(() => {});
  const takeOff = async () => { const r = await call(() => api.post("/cms-admin/site/unpublish", {}, { silent: true }), "Taken off live — your designs are back in Recents"); if (r) reloadSite(); };
  /** put one of my designs live (asks for the website address the first time) */
  const putLive = async (it, addr) => {
    setBusy(true);
    try { await api.post(`/cms-admin/site-copies/${it.id}/live`, addr ? { name: addr } : {}, { silent: true }); toast.success("Live — your website now shows this design"); setModal(null); await reloadSite(); }
    catch (e) {
      const d = (e.response && e.response.data) || {};
      if (d.code === "CHECKLIST") { toast.error(d.error); navigate(`/website/editor/${it.id}`); }
      else if (d.code === "NAME") { setName(addr || d.suggested || ""); setNameOk(false); setModal({ type: "address", it }); if (addr) toast.error(d.error); }
      else toast.error(errMsg(e, "Could not put it live"));
    } finally { setBusy(false); }
  };
  const goLive = (it) => (site ? putLive(it) : (setName(""), setNameOk(false), setModal({ type: "address", it })));
  const removeCopy = async () => { const it = modal.it; const r = await call(() => api.delete(`/cms-admin/site-copies/${it.id}`, { silent: true, confirmed: true }), "Design deleted"); if (r) { setModal(null); reloadSite(); } };
  const rename = async () => { const r = await call(() => api.put("/cms-admin/site", { name }, { silent: true }), "Address changed"); if (r) { setSite(r.data); setModal(null); } };
  const remove = async () => { const r = await call(() => api.delete("/cms-admin/site", { silent: true, confirmed: true }), "Website deleted — the name is free again"); if (r) { setSite(null); setModal(null); reloadSite(); } };
  const copy = () => navigator.clipboard && navigator.clipboard.writeText(site.url).then(() => toast.success("Link copied"));

  if (loading) return <div className="inner-page"><PageLoader fill label="Loading your website…" /></div>;
  if (!meta) return null;

  const tplName = site ? (meta.websites.find((t) => t.id === site.templateId) || {}).name : "";
  const liveItems = items.filter((i) => i.live && (!search || `${i.name} ${i.brand}`.toLowerCase().includes(search.toLowerCase())));
  const recentItems = items.filter((i) => !i.live && (!search || `${i.name} ${i.brand}`.toLowerCase().includes(search.toLowerCase())));
  const ago = (d) => { const m = Math.max(0, Math.round((Date.now() - new Date(d).getTime()) / 60000)); return m < 1 ? "just now" : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`; };
  const tplOf = (id) => meta.websites.find((t) => t.id === id) || {};
  const liveItem = items.find((i) => i.live);
  return (
    <div className="inner-page">
      <div className="header">
        <div className="header-title-row">
          <PageBack />
          <div className="header-collapse-col">
            <button type="button" className="header-collapse-btn" onClick={() => setHeaderCollapsed((p) => !p)} data-bs-toggle="tooltip" data-bs-placement="top" data-bs-title={headerCollapsed ? "Expand filters" : "Collapse filters"} aria-expanded={!headerCollapsed}><CollapseChevron collapsed={headerCollapsed} /></button>
          </div>
          <div className="header-title-col"><div className="header-title-with-count"><h2 className="title">Website</h2><span className="result-count">{liveItems.length} live · {recentItems.length} recent · {list.length} template(s)</span></div></div>
        </div>
        {(liveItem || items[0]) && <Button3D onClick={() => navigate(`/website/editor/${(liveItem || items[0]).id}`)}>{liveItem ? "Edit live design" : "Open latest design"}</Button3D>}
      </div>

      <CollapseSection collapsed={headerCollapsed}>
        <FilterBar search={search} onSearchChange={setSearch} searchPlaceholder=" Search template or cuisine…"
          groups={[{ label: "Style", options: [["static", "Static"], ["animated", "Animated"]], value: motion, onChange: setMotion }]}
          onClear={() => { setSearch(""); setMotion(""); }} active={!!search || !!motion} />
      </CollapseSection>

      <div className="cms-list-scroll">
        {(site || liveItems.length > 0) && (
          <div className="cms-mysite cms-livebox">
            {liveItems[0] && (
              <div className="cms-livebox-card">
                <TemplateCard previewUrl={`/cms-admin/site-copies/${liveItems[0].id}/preview`} previewVersion={liveItems[0].updatedAt} image={siteThumb(liveItems[0].templateId)} icon={tplOf(liveItems[0].templateId).emoji} accent={(tplOf(liveItems[0].templateId).theme || {}).accent} title={liveItems[0].brand || liveItems[0].name}
                  subtitle={`${liveItems[0].name} · edited ${ago(liveItems[0].updatedAt)}`} badge="Live" badgeKind="live" onClick={() => navigate(`/website/editor/${liveItems[0].id}`)} />
              </div>
            )}
            {site ? (
              <div className="cms-livebox-main">
            <div className="cms-mysite-info">
              <span className={`cms-badge ${site.status}`}>{site.status === "published" ? "Live" : "Draft"}</span>
              <b>{site.title || site.name}</b>
              <a href={site.url} target="_blank" rel="noreferrer">{site.url.replace(/^https?:\/\//, "")}</a>
              <small>{site.status === "published" ? `Showing: ${tplName}` : "Not live right now"} · {site.views || 0} view(s)</small>
            </div>
            <div className="cms-mysite-act">
              <Button3D variant="cancel" onClick={copy}>Copy link</Button3D>
              <Button3D variant="cancel" onClick={() => setTool("qr")}>QR code</Button3D>
              <Button3D variant="cancel" onClick={() => setTool("insights")}>Insights</Button3D>
              <Button3D variant="cancel" onClick={() => setTool("enquiries")}>Enquiries{site.unread ? <span className="cms-count">{site.unread}</span> : null}</Button3D>
              <Button3D variant="cancel" onClick={() => setTool("domain")}>{site.customDomain ? "Domain connected" : "Own domain"}</Button3D>
              <Button3D variant="cancel" onClick={() => { setName(site.name); setNameOk(true); setModal({ type: "rename" }); }}>Change address</Button3D>
              {site.status === "published" ? <Button3D variant="cancel" disabled={busy} onClick={takeOff}>Take off live</Button3D> : <span className="cms-mysite-note">Put one of your designs live below</span>}
              <Button3D variant="danger" onClick={() => setModal({ type: "delete" })}>Delete</Button3D>
            </div>
              </div>
            ) : <div className="cms-livebox-main"><span className="cms-mysite-note">Nothing is live yet. Put one of your designs live below.</span></div>}
          </div>
        )}
        <div className="cms-whitepanel">
        <div className="cms-sect">
          <h3 className="cms-sect-h recent"><i className="cms-dot" />Recents <small>{recentItems.length} · your edited copies — the templates below stay untouched</small></h3>
          {recentItems.length ? (
            <div className="cms-grid">
              {recentItems.map((it) => (
                <TemplateCard key={it.id} previewUrl={`/cms-admin/site-copies/${it.id}/preview`} previewVersion={it.updatedAt} image={siteThumb(it.templateId)} icon={tplOf(it.templateId).emoji} accent={(tplOf(it.templateId).theme || {}).accent} title={it.brand && it.edited ? it.brand : it.name}
                  subtitle={`${it.name}${it.edited ? "" : " · not edited yet"} · ${ago(it.updatedAt)}`} badge="Recent" badgeKind="recent" onClick={() => navigate(`/website/editor/${it.id}`)}
                  actions={<><Mini disabled={busy} onClick={() => goLive(it)}>Put live</Mini><Mini variant="danger" onClick={() => setModal({ type: "deleteCopy", it })}>Delete</Mini></>} />
              ))}
            </div>
          ) : <div className="cms-sect-empty">No edited copies yet. Pick a template below and press “Use this template” — your copy shows up here.</div>}
        </div>
        <div className="cms-sect">
          <h3 className="cms-sect-h template"><i className="cms-dot" />Templates <small>{list.length} · click one to see details — using it always makes your own copy</small></h3>
          <div className="cms-grid">
            {list.map((t) => (
              <TemplateCard key={t.id} image={siteThumb(t.id)} icon={t.emoji} accent={t.theme.accent} title={t.name}
                subtitle={`${t.cuisine} · ${t.motion === "animated" ? "Animated" : "Static"}`} tag={t.pages === "multi" ? { kind: "multi", text: "Multi-page" } : { kind: "single", text: "Single page" }}
                onClick={() => navigate(`/website/templates/${t.id}`)} />
            ))}
            {!list.length && <div className="cms-nomatch">No templates match these filters.</div>}
          </div>
        </div>
        </div>
      </div>

      {tool === "qr" && <QrModal url={site.customDomain ? `https://${site.customDomain}` : site.url} name={site.content.brand.name || site.name} onClose={() => setTool("")} />}
      {tool === "insights" && <InsightsModal onClose={() => setTool("")} />}
      {tool === "enquiries" && <EnquiriesModal onClose={() => setTool("")} onChange={reloadSite} />}
      {tool === "domain" && <DomainModal onClose={() => setTool("")} onChange={reloadSite} />}
      {modal && modal.type === "address" && (
        <CmsModal title="Choose your website address" onClose={() => setModal(null)} footer={<><Button3D variant="cancel" onClick={() => setModal(null)}>Cancel</Button3D><Button3D disabled={!nameOk || busy} onClick={() => putLive(modal.it, name)}>{busy ? "Going live…" : "Put live"}</Button3D></>}>
          <p className="cms-muted">Your website will be live at this address. The name must be unique.</p>
          <NameChecker value={name} onChange={setName} onResult={setNameOk} />
        </CmsModal>
      )}
      {modal && modal.type === "deleteCopy" && (
        <CmsModal title="Delete this design?" onClose={() => setModal(null)} footer={<><Button3D variant="cancel" onClick={() => setModal(null)}>Cancel</Button3D><Button3D variant="danger" disabled={busy} onClick={removeCopy}>Delete design</Button3D></>}>
          <p><b>{modal.it.brand || modal.it.name}</b> will be removed from your recents. The template it came from is not affected.</p>
        </CmsModal>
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
      {detailId && <TemplateDetails kind="website" id={detailId} onClose={() => goBack(navigate, "/website")} />}
    </div>
  );
}
