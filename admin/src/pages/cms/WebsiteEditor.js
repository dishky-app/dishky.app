/**
 * WebsiteEditor — full-screen editor for the restaurant website (route /website/editor).
 * Canvas (live page) on the left, tools on the right. Basic editing only: text, text colour, font, working hours,
 * menu / offers / reviews lists, images, and the page's accent / background / text colours and fonts.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../api";
import { useToast } from "../../useToast";
import Button3D from "../../components/Button3D";
import PageLoader from "../../components/PageLoader";
import FieldEditor, { makeUploader } from "./FieldEditor";
import { DeviceToggle } from "./DeviceFrame";
import FullPreview from "./FullPreview";
import { ImageToolsProvider, replaceUrl, useImageTools } from "./ImageTools";
import { SeoPreview, sampleHits, ChecklistModal, DomainModal, QrModal, ShortcutsModal, Tour, VersionsModal } from "./SiteTools";
import { Canvas, ColorField, FontSelect, SelectedPanel, applyListAction, fieldDefAt, getAt, listContext, mergeStyle, setAt, useHistory } from "./editorKit";
import { BackBtn, Check, Mini, Pills, Select, Tabs, useConfirm } from "./ui";
import "./Cms.css";

const errMsg = (e, d) => (e && e.response && e.response.data && e.response.data.error) || d;
const PAGES = [["home", "Home"], ["menu", "Menu"], ["about", "About"], ["contact", "Contact"]];

export default function WebsiteEditor() {
  const { toast } = useToast();
  const replaceRef = useRef(null);
  return (
    <ImageToolsProvider api={api} toast={toast} onReplace={(a, b) => replaceRef.current && replaceRef.current(a, b)}>
      <Editor replaceRef={replaceRef} />
    </ImageToolsProvider>
  );
}

const SHORTCUTS = [["Ctrl + S", "Save"], ["Ctrl + Z", "Undo"], ["Ctrl + Y", "Redo"], ["Alt + P", "Full-screen preview"], ["Esc", "Close preview or a dialog"], ["?", "Show this list"]];
const TOUR = [
  { sel: ".cms-ed-work", title: "Your website, live", text: "This is your site. Click any text to edit it, hover a section to move it up or down, or drag its ⠿ grip." },
  { sel: ".cms-tabbar", title: "Tools on the right", text: "Selected edits the text you clicked. Content has every field, Layout changes the template's structure, Design sets colours and fonts, Settings holds SEO, QR, domain and versions." },
  { sel: ".cms-seg-icons", title: "Check every screen", text: "Switch between laptop, tablet and phone to see how guests will see it." },
  { sel: ".cms-ed-r", title: "Preview, save, publish", text: "Preview opens full screen. Publish checks that your name, phone, address, hours, menu and an image are filled in, then shows a last preview before going live." },
];

function Editor({ replaceRef }) {
  const { toast } = useToast();
  const { ask, dialog } = useConfirm();
  const tools = useImageTools();
  const navigate = useNavigate();
  const upload = useMemo(() => makeUploader(api, toast), [toast]);
  const [loading, setLoading] = useState(true);
  const [meta, setMeta] = useState(null);
  const [site, setSite] = useState(null);
  const hist = useHistory(null);
  const draft = hist.state;
  const [savedJson, setSavedJson] = useState("");
  const [tab, setTab] = useState("selected");
  const [section, setSection] = useState("brand");
  const [selected, setSelected] = useState("");
  const [page, setPage] = useState("home");
  const [device, setDevice] = useState("laptop");
  const [full, setFull] = useState(null); // {publish?, content?, templateId?}
  const [modal, setModal] = useState(""); // checklist | qr | versions | shortcuts | domain
  const [autosave, setAutosave] = useState(() => { try { return localStorage.getItem("cms-autosave") !== "off"; } catch { return true; } });
  const [autoAt, setAutoAt] = useState(null);
  const [restored, setRestored] = useState(false);
  const [busy, setBusy] = useState(false);
  const canvas = useRef(null);

  useEffect(() => {
    (async () => {
      try {
        const [m, s] = await Promise.all([api.get("/cms-admin/templates", { silent: true }), api.get("/cms-admin/site", { silent: true })]);
        if (!s.data) { navigate("/website", { replace: true }); return; }
        setMeta(m.data); setSite(s.data);
        const d = { templateId: s.data.templateId, content: s.data.content };
        setSavedJson(JSON.stringify(d));
        if (s.data.draft && JSON.stringify({ templateId: s.data.draft.templateId, content: s.data.draft.content }) !== JSON.stringify(d)) { hist.reset({ templateId: s.data.draft.templateId, content: s.data.draft.content }); setRestored(true); }
        else hist.reset(d);
      } catch (e) { toast.error(errMsg(e, "Could not open the editor")); navigate("/website", { replace: true }); }
      setLoading(false);
    })();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const dirty = !!draft && JSON.stringify(draft) !== savedJson;
  const tpl = meta && draft ? meta.websites.find((w) => w.id === draft.templateId) : null;
  const multi = tpl && tpl.pages === "multi";
  const fonts = meta ? meta.siteFonts : [];

  const fetchHtml = useCallback(async (scroll) => (await api.post("/cms-admin/site/preview", { ...draft, page, scroll }, { responseType: "text", silent: true })).data, [draft, page]);
  const draftKey = draft ? JSON.stringify(draft) : "";
  const [autoKey, setAutoKey] = useState("");
  const [autoErr, setAutoErr] = useState(false);
  const pending = dirty && (!autosave || autoKey !== draftKey);

  const setContent = (next, key) => hist.set((d) => ({ ...d, content: typeof next === "function" ? next(d.content) : next }), key);
  const def = meta && selected ? fieldDefAt(meta.siteSchema, selected, true) : null;
  const value = draft && selected ? getAt(draft.content, selected) : "";
  const style = draft && selected ? (draft.content.styles || {})[selected] : null;
  const ctx = meta && draft && selected ? listContext(draft.content, meta.siteSchema, selected, true) : null;

  const [tplDefaults, setTplDefaults] = useState(null);
  useEffect(() => { if (!draft || !draft.templateId) return; let live = true; api.get(`/cms-admin/templates/${draft.templateId}/defaults`, { silent: true }).then((r) => live && setTplDefaults(r.data)).catch(() => {}); return () => { live = false; }; }, [draft && draft.templateId]); // eslint-disable-line react-hooks/exhaustive-deps
  const deleteEl = async () => { if (await ask({ title: "Delete this element?", message: "It disappears from your page. You can add it back any time from the Content tab.", confirmLabel: "Delete" })) { onText(""); setSelected(""); setTab("content"); } };
  const onText = (v) => { setContent((c) => setAt(c, selected, v), `t:${selected}`); canvas.current && canvas.current.patch({ path: selected, text: v }); };
  const link = draft && selected ? (draft.content.links || {})[selected] : null;
  const onLink = (v) => setContent((c) => { const links = { ...(c.links || {}) }; if (v && v.url !== undefined) links[selected] = { url: v.url }; else delete links[selected]; return { ...c, links }; }, `l:${selected}`);
  const alt = draft && selected ? ((draft.content.alts || {})[selected] || "") : "";
  const onAlt = (v) => setContent((c) => ({ ...c, alts: { ...(c.alts || {}), [selected]: v } }), `a:${selected}`);
  const onStyle = (patch) => {
    setContent((c) => ({ ...c, styles: mergeStyle(c.styles, selected, patch) }), `s:${selected}`);
    const f = patch.font !== undefined ? (patch.font ? (fonts.find((x) => x.id === patch.font) || {}).stack : "") : undefined;
    canvas.current && canvas.current.patch({ path: selected, color: patch.color, font: f });
  };
  const onList = (action) => {
    if (!ctx) return;
    setContent((c) => applyListAction(c, ctx, action));
    if (action === "delete") setSelected("");
    else if (action === "add") setSelected(`${ctx.listPath}.${ctx.index + 1}.${selected.split(".").pop()}`);
    else setSelected(`${ctx.listPath}.${ctx.index + (action === "up" ? -1 : 1)}.${selected.split(".").pop()}`);
  };

  const onCanvasList = ({ list, index, action }) => {
    if (!draft || !meta) return;
    const c2 = listContext(draft.content, meta.siteSchema, `${list}.${index}.x`, true);
    if (!c2) return;
    const act = action === "add" ? "duplicate" : action;
    if (act === "duplicate" && c2.length >= c2.max) { toast.error(`You can add up to ${c2.max} ${c2.label.toLowerCase()} items`); return; }
    if (act === "delete" && c2.length <= 0) return;
    setContent((c) => applyListAction(c, c2, act));
    const first = (c2.items.find((f) => f.type !== "list" && f.type !== "image") || c2.items[0] || {}).key;
    if (act === "delete") setSelected("");
    else if (first) { setSelected(`${list}.${index + (act === "duplicate" ? 1 : act === "up" ? -1 : act === "down" ? 1 : 0)}.${first}`); setTab("selected"); }
  };
  useEffect(() => { replaceRef.current = (a, b) => hist.set((d) => ({ ...d, content: replaceUrl(d.content, a, b) })); });

  /* autosave: the working copy goes to a private draft, never to the live site */
  useEffect(() => {
    if (!autosave || !dirty || !draft) return undefined;
    const k = draftKey;
    const t = setTimeout(async () => { try { await api.put("/cms-admin/site/draft", draft, { silent: true }); setAutoAt(new Date()); setAutoKey(k); setAutoErr(false); } catch { setAutoErr(true); } }, 1000);
    return () => clearTimeout(t);
  }, [autosave, dirty, draftKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const toggleAutosave = () => { const v = !autosave; setAutosave(v); try { localStorage.setItem("cms-autosave", v ? "on" : "off"); } catch { /* ignore */ } };

  const fillFromAccount = async () => {
    try {
      const { data: a } = await api.get("/cms-admin/site/account", { silent: true });
      const got = [];
      setContent((c) => {
        const b = { ...c.brand }, ct = { ...c.contact };
        if (a.name) { b.name = a.name; got.push("name"); }
        if (a.tagline) b.tagline = a.tagline;
        if (a.phone) { b.phone = a.phone; got.push("phone"); }
        if (a.email && !b.email) b.email = a.email;
        if (a.address) { b.address = a.address; got.push("address"); }
        if (a.logo) b.logo = a.logo;
        if (a.hours && a.hours.length) { ct.hours = a.hours; got.push("hours"); }
        return { ...c, brand: b, contact: ct };
      });
      const miss = ["name", "phone", "address", "hours"].filter((k) => !a.found[k]);
      if (got.length) toast.success(`Filled from your account: ${got.join(", ")}`);
      if (miss.length) toast.info(`Not found in your account: ${miss.join(", ")} — add ${miss.length > 1 ? "them" : "it"} by hand.`);
      if (!got.length && !miss.length) toast.info("Nothing to fill from your account");
    } catch (e) { toast.error(errMsg(e, "Could not read your account details")); }
  };
  const fillFromMenu = async () => {
    try {
      const { data } = await api.get("/cms-admin/site/menu-import", { silent: true });
      if (!data.dishCount) { toast.info("No dishes found yet — add them on the Dishes page first."); return; }
      if (!(await ask({ title: "Import your menu?", message: `Replace the menu on your website with ${data.dishCount} dish${data.dishCount > 1 ? "es" : ""} from your Dishes page?${data.truncated ? " (Only the first 10 categories / 40 dishes each fit.)" : ""} You can undo this.`, confirmLabel: "Replace menu" }))) return;
      setContent((c) => ({ ...c, menu: { ...c.menu, categories: data.categories } }));
      toast.success(`${data.dishCount} dishes imported into your menu`);
    } catch (e) { toast.error(errMsg(e, "Could not read your dishes")); }
  };
  const resetSection = async (key, label) => {
    if (!(await ask({ title: `Reset “${label}”?`, message: "This section goes back to the template's original text. You can undo this.", confirmLabel: "Reset" }))) return;
    try { const { data } = await api.get(`/cms-admin/templates/${draft.templateId}/defaults`, { silent: true }); setContent((c) => ({ ...c, [key]: data[key] })); toast.success(`${label} reset`); }
    catch (e) { toast.error(errMsg(e, "Could not load the template")); }
  };
  const onMove = (m) => setContent((c) => {
    const base = (c.layout && c.layout.order && c.layout.order.length ? c.layout.order : Object.keys(meta.sectionLabels)).filter((id) => meta.sectionLabels[id]);
    const o = base.slice(), from = o.indexOf(m.id); if (from < 0) return c;
    if (m.dir) { const j = from + m.dir; if (j < 0 || j >= o.length) return c; [o[from], o[j]] = [o[j], o[from]]; }
    else { const to = o.indexOf(m.to); if (to < 0 || to === from) return c; o.splice(from, 1); const at = o.indexOf(m.to); o.splice(m.after ? at + 1 : at, 0, m.id); }
    return { ...c, layout: { ...(c.layout || {}), order: o } };
  });

  const save = useCallback(async () => {
    if (!draft) return null;
    setBusy(true);
    try { const { data } = await api.put("/cms-admin/site", draft, { silent: true }); setSite(data); const d = { templateId: data.templateId, content: data.content }; setSavedJson(JSON.stringify(d)); setRestored(false); setAutoAt(null); toast.success("Saved"); return data; }
    catch (e) { toast.error(errMsg(e, "Could not save")); return null; } finally { setBusy(false); }
  }, [draft, toast]);
  const goLive = async () => {
    setBusy(true);
    try { const { data } = await api.post("/cms-admin/site/publish", {}, { silent: true }); setSite(data); setFull(null); setModal(""); toast.success("Your website is live"); }
    catch (e) { if (e.response && e.response.data && e.response.data.checklist) { setSite((s) => ({ ...s, checklist: e.response.data.checklist })); setFull(null); setModal("checklist"); } toast.error(errMsg(e, "Could not publish")); }
    finally { setBusy(false); }
  };
  const publish = async () => {
    if (site.status === "published") {
      setBusy(true);
      try { const { data } = await api.post("/cms-admin/site/unpublish", {}, { silent: true }); setSite(data); toast.success("Website unpublished"); } catch (e) { toast.error(errMsg(e, "Failed")); } finally { setBusy(false); }
      return;
    }
    let cur = site;
    if (dirty) { const d = await save(); if (!d) return; cur = d; }
    if (cur.checklist.some((c) => !c.done)) { setModal("checklist"); return; }
    const hits = sampleHits(cur.content, tplDefaults || {});
    if (hits.length && !(await ask({ title: "Sample text is still on your site", message: `These still look like the template's example text: ${hits.join(", ")}. Visitors will see them. Publish anyway?`, confirmLabel: "Publish anyway" }))) { setSection(hits.includes("headline") ? "hero" : "brand"); setTab("content"); return; }
    setFull({ publish: true });
  };
  const fixItem = (c) => { setModal(""); if (c.section === "brand" || c.section === "contact" || c.section === "menu") { setSection(c.section); setTab("content"); } };
  const back = async () => { if (pending && autosave) { try { await api.put("/cms-admin/site/draft", draft, { silent: true }); navigate("/website"); return; } catch { /* fall through to the prompt */ } } if (!pending || (await ask({ title: "Leave without saving?", message: "You have unsaved changes. If you leave now they will be lost.", confirmLabel: "Leave" }))) navigate("/website"); };

  useEffect(() => {
    const k = (e) => {
      const typing = /INPUT|TEXTAREA|SELECT/.test((e.target || {}).tagName || "");
      if (e.altKey && e.key.toLowerCase() === "p") { e.preventDefault(); setFull({}); return; }
      if (e.key === "?" && !typing) { setModal("shortcuts"); return; }
      if (!(e.ctrlKey || e.metaKey)) return;
      const key = e.key.toLowerCase();
      if (key === "s") { e.preventDefault(); save(); }
      else if (key === "z" && !e.shiftKey && !/INPUT|TEXTAREA/.test((e.target || {}).tagName || "")) { e.preventDefault(); hist.undo(); }
      else if ((key === "y" || (key === "z" && e.shiftKey)) && !/INPUT|TEXTAREA/.test((e.target || {}).tagName || "")) { e.preventDefault(); hist.redo(); }
    };
    window.addEventListener("keydown", k);
    const b = (e) => { if (pending) { e.preventDefault(); e.returnValue = ""; } };
    window.addEventListener("beforeunload", b);
    return () => { window.removeEventListener("keydown", k); window.removeEventListener("beforeunload", b); };
  }, [save, pending, hist]);

  if (loading || !draft || !meta) return <div className="cms-ed"><PageLoader fill label="Opening editor…" /></div>;
  const sections = meta.siteSchema.filter((s) => !s.noEdit);
  const cur = sections.find((s) => s.key === section) || sections[0];
const seoDef = meta.siteSchema.find((s) => s.key === "seo");
  const dz = draft.content.design || {};
  const lay = draft.content.layout || {};
  const setLay = (k, v) => setContent((c) => ({ ...c, layout: { ...(c.layout || {}), [k]: v } }), `l:${k}`);
  const order = (lay.order && lay.order.length ? lay.order : Object.keys(meta.sectionLabels)).filter((id) => meta.sectionLabels[id]);
  const hidden = lay.hidden || [];
  const moveSection = (id, d) => { const o = order.slice(), i = o.indexOf(id), j = i + d; if (j < 0 || j >= o.length) return; [o[i], o[j]] = [o[j], o[i]]; setLay("order", o); };
  const toggleSection = (id) => setLay("hidden", hidden.includes(id) ? hidden.filter((x) => x !== id) : [...hidden, id]);
  const Opt = ({ label, k, def }) => (
    <Select label={label} value={lay[k] || def || ""} placeholder={null} options={meta.layoutOptions[k].map(([v, l]) => ({ value: v, label: l }))} onChange={(v) => setLay(k, !v || v === def ? "" : v)} />
  );
  const layoutChanged = ["header", "hero", "menu", "radius", "logoShape", "motion"].some((k) => lay[k]) || hidden.length > 0 || (lay.order && lay.order.join() !== Object.keys(meta.sectionLabels).join());
  const setDesign = (k, v) => setContent((c) => ({ ...c, design: { ...(c.design || {}), [k]: v } }), `d:${k}`);

  return (
    <div className="cms-ed">
      <div className="cms-ed-top">
        <div className="cms-ed-l">
          <BackBtn onClick={back} title="Back to websites" />
          <div className="cms-ed-title"><b>{tpl ? tpl.name : "Website"}</b><small className={site.status}>{site.status === "published" ? "● Live" : "○ Draft"} · /CMS/{site.name}{tpl ? ` · ${tpl.pages === "multi" ? "Multi-page" : "Single page"}` : ""}</small></div>
        </div>
        <div className="cms-ed-c">
          <Button3D variant="cancel" iconOnly title="Undo (Ctrl+Z)" tooltipPlacement="bottom" disabled={!hist.canUndo} onClick={hist.undo}>↶</Button3D>
          <Button3D variant="cancel" iconOnly title="Redo (Ctrl+Y)" tooltipPlacement="bottom" disabled={!hist.canRedo} onClick={hist.redo}>↷</Button3D>
          <DeviceToggle value={device} onChange={setDevice} />
          {multi && <Pills items={PAGES} value={page} onChange={setPage} />}
        </div>
        <div className="cms-ed-r">
          <Check className="cms-autochk" checked={autosave} onChange={toggleAutosave}>Autosave</Check>
          <span className={`cms-autosave${autoErr && autosave ? " err" : ""}`}>{autoErr && autosave ? "⚠ Autosave failed — check your connection, then press Save" : dirty ? (autosave ? (autoKey === draftKey ? `Autosaved ${autoAt ? autoAt.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }) : ""} · press Save to keep` : "Saving…") : "Unsaved changes") : "All changes saved"}</span>
          <Button3D variant="cancel" iconOnly title="Earlier versions" tooltipPlacement="bottom" onClick={() => setModal("versions")}>🕘</Button3D>
          <Button3D variant="cancel" iconOnly title="QR code of your site" tooltipPlacement="bottom" onClick={() => setModal("qr")}>▦</Button3D>
          <Button3D variant="cancel" iconOnly title="Keyboard shortcuts (?)" tooltipPlacement="bottom" onClick={() => setModal("shortcuts")}>⌨</Button3D>
          {site.status === "published" && <a className="cms-link" href={site.customDomain ? `https://${site.customDomain}` : site.url} target="_blank" rel="noreferrer">View live ↗</a>}
          <Button3D variant="cancel" data-bs-toggle="tooltip" data-bs-placement="bottom" data-bs-title="Full-screen preview (Alt+P)" onClick={() => setFull({})}>Preview</Button3D>
          <Button3D disabled={!dirty || busy} data-bs-toggle="tooltip" data-bs-placement="bottom" data-bs-title="Save (Ctrl+S)" onClick={save}>{dirty ? "Save" : "Saved"}</Button3D>
          <Button3D variant={site.status === "published" ? "cancel" : "save"} disabled={busy} onClick={publish}>{site.status === "published" ? "Unpublish" : `Publish${(site.checklist || []).filter((c) => !c.done).length ? ` · ${(site.checklist || []).filter((c) => !c.done).length} to do` : ""}`}</Button3D>
        </div>
      </div>
      {restored && <div className="cms-banner">Restored your unsaved draft from last time. <Mini onClick={() => { const d = { templateId: site.templateId, content: site.content }; hist.reset(d); setRestored(false); api.delete("/cms-admin/site/draft", { silent: true }).catch(() => {}); }}>Discard it</Mini></div>}

      <div className="cms-ed-body">
        <div className="cms-ed-work">
          <Canvas ref={canvas} fetchHtml={fetchHtml} deps={[draftKey, page]} device={device} selected={selected}
            onSelect={(p) => { setSelected(p); setTab("selected"); }} onPage={multi ? setPage : undefined} onMove={onMove} onList={onCanvasList} />
        </div>
        <aside className="cms-ed-tools">
          <Tabs tabs={[["selected", "Selected"], ["content", "Content"], ["layout", "Layout"], ["design", "Design"], ["settings", "Settings"]]} value={tab} onChange={setTab} />
          <div className="cms-ed-pane">
            {tab === "selected" && <SelectedPanel path={selected} def={def} value={value} style={style} fonts={fonts} listCtx={ctx} link={link} onLink={onLink} alt={alt} onAlt={onAlt} noBlock onText={onText} onStyle={onStyle} onList={onList} onUpload={upload} onDelete={def && value ? deleteEl : null} onDeselect={() => setSelected("")} />}
            {tab === "content" && (
              <>
                <div className="cms-quick"><Mini onClick={fillFromAccount}>Fill from my account</Mini><Mini onClick={fillFromMenu}>Fill from my menu</Mini><Mini onClick={() => tools.openLibrary(null)}>Image library</Mini></div>
                <Select label="Section" value={cur.key} placeholder={null} onChange={(v) => v && setSection(v)} options={sections.map((x) => ({ value: x.key, label: x.label }))} />
                <FieldEditor key={cur.key} defaults={tplDefaults && tplDefaults[cur.key]} fields={cur.fields} value={draft.content[cur.key]} onChange={(v) => setContent((c) => ({ ...c, [cur.key]: v }), `c:${cur.key}`)} onUpload={upload} />
                <Mini className="wide" onClick={() => resetSection(cur.key, cur.label)}>Reset “{cur.label}” to the template</Mini>
              </>
            )}
            {tab === "layout" && (
              <div className="cms-fields">
                <p className="cms-muted">Change how the template is built. Your words and images stay as they are.</p>
                <Opt label="Header" k="header" def={tpl && tpl.layout.header} />
                <Opt label="Hero banner" k="hero" def={tpl && tpl.layout.hero} />
                <Opt label="Menu style" k="menu" def={tpl && tpl.layout.menu} />
                <Opt label="Corners" k="radius" def="" />
                <Opt label="Logo shape (when no image)" k="logoShape" def="" />
                <Opt label="Animation" k="motion" def={tpl && tpl.motion} />
                <div className="cms-ctl"><span className="cms-ctl-label">Sections — add, remove and reorder</span>
                  <div className="cms-seclist">
                    {order.map((id, i) => (
                      <div className={`cms-secrow${hidden.includes(id) ? " off" : ""}`} key={id}>
                        <button type="button" className="cms-eye" title={id === "contact" ? "Contact is always shown" : hidden.includes(id) ? "Add this section back" : "Remove this section"} disabled={id === "contact"} onClick={() => toggleSection(id)}>{hidden.includes(id) ? "🚫" : "👁"}</button>
                        <span>{meta.sectionLabels[id]}</span>
                        <span className="cms-secmove"><button type="button" disabled={i === 0} onClick={() => moveSection(id, -1)}>↑</button><button type="button" disabled={i === order.length - 1} onClick={() => moveSection(id, 1)}>↓</button></span>
                      </div>
                    ))}
                  </div>
                </div>
                {layoutChanged && <Mini className="wide" onClick={() => setContent((c) => ({ ...c, layout: { header: "", hero: "", menu: "", radius: "", motion: "", order: Object.keys(meta.sectionLabels), hidden: [] } }))}>Reset layout to template default</Mini>}
              </div>
            )}
            {tab === "design" && (
              <div className="cms-fields">
                <Select label="Template" value={draft.templateId} onChange={(v) => { if (!v || v === draft.templateId) return; hist.set((d) => ({ ...d, templateId: v })); setPage("home"); toast.info("Template switched — your content is kept"); }} options={meta.websites.map((w) => ({ value: w.id, label: `${w.name} · ${w.motion} · ${w.pages === "multi" ? "multi page" : "single page"}` }))} />
                <ColorField label="Accent colour (buttons, highlights)" value={dz.accent} fallback={tpl ? tpl.theme.accent : "#c0392b"} onChange={(v) => setDesign("accent", v)} />
                <ColorField label="Background colour" value={dz.bg} fallback={tpl ? tpl.theme.bg : "#ffffff"} onChange={(v) => setDesign("bg", v)} />
                <ColorField label="Text colour" value={dz.fg} fallback={tpl ? tpl.theme.fg : "#111111"} onChange={(v) => setDesign("fg", v)} />
                <FontSelect label="Heading font" value={dz.headingFont} fonts={fonts} onChange={(v) => setDesign("headingFont", v)} />
                <FontSelect label="Body font" value={dz.bodyFont} fonts={fonts} onChange={(v) => setDesign("bodyFont", v)} />
                {(dz.accent || dz.bg || dz.fg || dz.headingFont || dz.bodyFont) && <Mini className="wide" onClick={() => setContent((c) => ({ ...c, design: { accent: "", bg: "", fg: "", headingFont: "", bodyFont: "" } }))}>Reset design to template default</Mini>}
              </div>
            )}
            {tab === "settings" && (
              <div className="cms-fields">
                <div className="cms-ctl"><span className="cms-ctl-label">Search engines &amp; sharing</span><p className="cms-muted">Leave blank to use your restaurant name and tagline.</p></div>
                <SeoPreview seo={draft.content.seo || {}} brand={draft.content.brand || {}} address={`dishky.com › CMS › ${site.name}`} />
                <FieldEditor fields={seoDef.fields} value={draft.content.seo} onChange={(v) => setContent((c) => ({ ...c, seo: v }), "c:seo")} onUpload={upload} />
                <div className="cms-ctl"><span className="cms-ctl-label">Your website address</span>
                  <div className="cms-toolrow"><Mini onClick={() => setModal("qr")}>QR code</Mini><Mini onClick={() => setModal("domain")}>{site.customDomain ? `Domain: ${site.customDomain}` : "Use my own domain"}</Mini><Mini onClick={() => setModal("versions")}>Earlier versions</Mini></div></div>
                <Check className="cms-setting" checked={autosave} onChange={toggleAutosave}>Autosave my work as a private draft (never changes the live site)</Check>
              </div>
            )}
          </div>
        </aside>
      </div>
      {full && (
        <FullPreview title={tpl ? tpl.name : "Website"} multi={multi} device={device} setDevice={setDevice} onClose={() => setFull(null)}
          getHtml={async (pg) => (await api.post("/cms-admin/site/preview", { templateId: full.templateId || draft.templateId, content: full.content || draft.content, page: pg, clean: true }, { responseType: "text", silent: true })).data}>
          {full.publish && <Button3D disabled={busy} onClick={goLive}>{busy ? "Publishing…" : "Publish now"}</Button3D>}
        </FullPreview>
      )}
      {modal === "checklist" && <ChecklistModal checklist={site.checklist} publishing={busy} onFix={fixItem} onClose={() => setModal("")} onContinue={() => { setModal(""); setFull({ publish: true }); }} />}
      {modal === "qr" && <QrModal url={site.customDomain ? `https://${site.customDomain}` : site.url} name={(tpl && site.content.brand.name) || site.name} onClose={() => setModal("")} />}
      {modal === "domain" && <DomainModal onClose={() => setModal("")} onChange={() => api.get("/cms-admin/site", { silent: true }).then((r) => r.data && setSite(r.data)).catch(() => {})} />}
      {dialog}
      {modal === "shortcuts" && <ShortcutsModal rows={SHORTCUTS} onClose={() => setModal("")} />}
      {modal === "versions" && <VersionsModal onClose={() => setModal("")} onPreview={(v) => { setModal(""); setFull({ content: v.content, templateId: v.templateId }); }} onRestore={(v) => { hist.set({ templateId: v.templateId, content: v.content }); toast.info("Version loaded — press Save to keep it"); }} />}
      <Tour id="website" steps={TOUR} />
    </div>
  );
}
