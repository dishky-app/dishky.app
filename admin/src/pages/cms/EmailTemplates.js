/**
 * EmailTemplates — the "Email Templates" page: the 5 ready-made e-mails. Editing happens in the full-screen editor
 * (EmailEditor, route /email-templates/:id).
 */
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../api";
import { useToast } from "../../useToast";
import Button3D from "../../components/Button3D";
import CollapseSection from "../../components/CollapseSection";
import CollapseChevron from "../../components/CollapseChevron";
import FilterBar from "../../components/FilterBar";
import PageLoader from "../../components/PageLoader";
import TemplateCard from "./TemplateCard";
import { emailThumb } from "./thumbs";
import "../Common.css";
import "./Cms.css";

export default function EmailTemplates() {
  const { toast } = useToast();
  const navigate = useNavigate();
  const [list, setList] = useState(null);
  const [headerCollapsed, setHeaderCollapsed] = useState(false);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");

  const load = useCallback(async () => {
    try { const { data } = await api.get("/cms-admin/emails", { silent: true }); setList(data); }
    catch (e) { toast.error((e.response && e.response.data && e.response.data.error) || "Could not load email templates"); setList([]); }
  }, [toast]);
  useEffect(() => { load(); }, [load]);
  const categories = useMemo(() => [...new Set((list || []).map((t) => t.category))].map((c) => [c, c]), [list]);
  const shown = useMemo(() => (list || []).filter((t) => (!category || t.category === category) && (!search || `${t.name} ${t.description}`.toLowerCase().includes(search.toLowerCase()))), [list, category, search]);

  if (!list) return <div className="inner-page"><PageLoader fill label="Loading email templates…" /></div>;
  return (
    <div className="inner-page">
      <div className="header">
        <div className="header-title-row">
          <div className="header-collapse-col">
            <button type="button" className="header-collapse-btn" onClick={() => setHeaderCollapsed((p) => !p)} data-bs-toggle="tooltip" data-bs-placement="top" data-bs-title={headerCollapsed ? "Expand filters" : "Collapse filters"} aria-expanded={!headerCollapsed}><CollapseChevron collapsed={headerCollapsed} /></button>
          </div>
          <div className="header-title-col"><div className="header-title-with-count"><h2 className="title">Email Templates</h2><span className="result-count">{shown.length} template(s)</span></div></div>
        </div>
      </div>
      <CollapseSection collapsed={headerCollapsed}>
        <FilterBar search={search} onSearchChange={setSearch} searchPlaceholder=" Search email templates…"
          groups={[{ label: "Type", options: categories, value: category, onChange: setCategory }]}
          onClear={() => { setSearch(""); setCategory(""); }} active={!!search || !!category} />
      </CollapseSection>
      <div className="cms-list-scroll">
        <div className="cms-grid">
          {shown.map((t) => <TemplateCard key={t.id} image={emailThumb(t.baseId || t.id)} icon={t.icon} accent={t.accent} title={t.name} badge={t.custom ? "Mine" : ""} subtitle={`${t.category}${t.custom ? " · My template" : t.customised ? " · Customised" : ""}`} onClick={() => navigate(`/email-templates/${t.id}`)} />)}
          {!shown.length && <div className="cms-nomatch">No templates match these filters.</div>}
        </div>
      </div>
    </div>
  );
}
