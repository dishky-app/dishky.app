/**
 * EmailTemplates — the "Email Templates" page: the 5 ready-made e-mails. Editing happens in the full-screen editor
 * (EmailEditor, route /email-templates/:id).
 */
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../../api";
import { useToast } from "../../useToast";
import CollapseSection from "../../components/CollapseSection";
import CollapseChevron from "../../components/CollapseChevron";
import FilterBar from "../../components/FilterBar";
import PageLoader from "../../components/PageLoader";
import TemplateCard from "./TemplateCard";
import TemplateDetails from "./TemplateDetails";
import { Mini, useConfirm } from "./ui";
import { emailThumb } from "./thumbs";
import "../Common.css";
import "./Cms.css";

import PageBack from "../../components/PageBack";
import { goBack } from "../../utils/goBack";
const ago = (d) => { const m = Math.max(0, Math.round((Date.now() - new Date(d).getTime()) / 60000)); return m < 1 ? "just now" : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`; };

export default function EmailTemplates() {
  const { toast } = useToast();
  const { ask, dialog } = useConfirm();
  const navigate = useNavigate();
  const { id: detailId } = useParams(); // /email-templates/:id → details popup over the gallery
  const [list, setList] = useState(null);
  const [headerCollapsed, setHeaderCollapsed] = useState(false);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");

  const load = useCallback(async () => {
    try { const { data } = await api.get("/cms-admin/emails", { silent: true }); setList(data); }
    catch (e) { toast.error((e.response && e.response.data && e.response.data.error) || "Could not load email templates"); setList([]); }
  }, [toast]);
  useEffect(() => { load(); }, [load]);
  const setLive = async (t, on) => {
    try { await api.post(`/cms-admin/emails/${t.id}/live`, { live: on }, { silent: true }); toast.success(on ? "Marked live" : "Live mark removed"); load(); }
    catch (e) { toast.error((e.response && e.response.data && e.response.data.error) || "Could not update"); }
  };
  const remove = async (t) => {
    if (!(await ask({ title: `Delete “${t.name}”?`, message: "This email design will be removed for good.", confirmLabel: "Delete" }))) return;
    try { await api.delete(`/cms-admin/emails/${t.id}`, { silent: true, confirmed: true }); toast.success("Deleted"); load(); }
    catch (e) { toast.error((e.response && e.response.data && e.response.data.error) || "Could not delete"); }
  };
  const categories = useMemo(() => [...new Set((list || []).map((t) => t.category))].map((c) => [c, c]), [list]);
  const shown = useMemo(() => (list || []).filter((t) => (!category || t.category === category) && (!search || `${t.name} ${t.description}`.toLowerCase().includes(search.toLowerCase()))), [list, category, search]);

  const recents = shown.filter((t) => t.custom), gallery = shown.filter((t) => !t.custom);

  if (!list) return <div className="inner-page"><PageLoader fill label="Loading email templates…" /></div>;
  return (
    <div className="inner-page">
      <div className="header">
        <div className="header-title-row">
          <PageBack />
          <div className="header-collapse-col">
            <button type="button" className="header-collapse-btn" onClick={() => setHeaderCollapsed((p) => !p)} data-bs-toggle="tooltip" data-bs-placement="top" data-bs-title={headerCollapsed ? "Expand filters" : "Collapse filters"} aria-expanded={!headerCollapsed}><CollapseChevron collapsed={headerCollapsed} /></button>
          </div>
          <div className="header-title-col"><div className="header-title-with-count"><h2 className="title">Email Templates</h2><span className="result-count">{recents.length} recent · {gallery.length} template(s)</span></div></div>
        </div>
      </div>
      <CollapseSection collapsed={headerCollapsed}>
        <FilterBar search={search} onSearchChange={setSearch} searchPlaceholder=" Search email templates…"
          groups={[{ label: "Type", options: categories, value: category, onChange: setCategory }]}
          onClear={() => { setSearch(""); setCategory(""); }} active={!!search || !!category} />
      </CollapseSection>
      <div className="cms-list-scroll">
        <div className="cms-whitepanel">
        <div className="cms-sect">
          <h3 className="cms-sect-h recent"><i className="cms-dot" />Recents <small>{recents.length} · your edited copies — the original templates below stay untouched</small></h3>
          {recents.length ? (
            <div className="cms-grid">
              {recents.map((t) => (
                <TemplateCard key={t.id} image={emailThumb(t.baseId || t.id)} icon={t.icon} accent={t.accent} title={t.name} badge={t.live ? undefined : "Recent"} badgeKind="recent"
                  subtitle={`${t.category} · edited ${ago(t.updatedAt)}`} onClick={() => navigate(`/email-templates/${t.id}/edit`)}
                  actions={<><Mini onClick={() => setLive(t, !t.live)}>{t.live ? "Take off live" : "Put live"}</Mini><Mini variant="danger" onClick={() => remove(t)}>Delete</Mini></>} />
              ))}
            </div>
          ) : <div className="cms-sect-empty">No edited copies yet. Pick a template below and edit it — your copy shows up here.</div>}
        </div>
        <div className="cms-sect">
          <h3 className="cms-sect-h template"><i className="cms-dot" />Templates <small>{gallery.length} · pick one to preview it, then edit — an edit always makes your own copy</small></h3>
          <div className="cms-grid">
            {gallery.map((t) => <TemplateCard key={t.id} image={emailThumb(t.baseId || t.id)} icon={t.icon} accent={t.accent} title={t.name} subtitle={`${t.category} · ${t.description || ""}`} onClick={() => navigate(`/email-templates/${t.id}`)} />)}
            {!gallery.length && <div className="cms-nomatch">No templates match these filters.</div>}
          </div>
        </div>
        </div>
      </div>
      {dialog}
      {detailId && <TemplateDetails kind="email" id={detailId} onClose={() => goBack(navigate, "/email-templates")} />}
    </div>
  );
}
