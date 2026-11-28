/**
 * EmailEditor — full-screen editor for one e-mail template (route /email-templates/:id).
 * Canvas (the e-mail) on the left; tools on the right: selected text (words, colour, font), all fields, and sending.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../../api";
import { useToast } from "../../useToast";
import Button3D from "../../components/Button3D";
import PageLoader from "../../components/PageLoader";
import FieldEditor, { makeUploader } from "./FieldEditor";
import { Canvas, SelectedPanel, applyListAction, fieldDefAt, getAt, listContext, mergeStyle, setAt, useHistory } from "./editorKit";
import { ImageToolsProvider, replaceUrl } from "./ImageTools";
import { ShortcutsModal, Tour } from "./SiteTools";
import { CheckPanel, DesignPanel, SaveAsModal, SendPanel, VersionsModal, printHtml } from "./EmailTools";
import { Check, Pills, Tabs, useConfirm, BackBtn } from "./ui";
import "./Cms.css";

const errMsg = (e, d) => (e && e.response && e.response.data && e.response.data.error) || d;

export default function EmailEditor() {
  const { toast } = useToast();
  const replaceRef = useRef(null);
  return (
    <ImageToolsProvider api={api} toast={toast} onReplace={(a, b) => replaceRef.current && replaceRef.current(a, b)}>
      <Editor replaceRef={replaceRef} />
    </ImageToolsProvider>
  );
}

const SHORTCUTS = [["Ctrl + S", "Save"], ["Ctrl + Z", "Undo"], ["Ctrl + Y", "Redo"], ["Esc", "Close a dialog"], ["?", "Show this list"]];
const TOUR = [
  { sel: ".cms-ed-work", title: "Your email", text: "Click any text to edit it. Select a piece of text, then add a link to it in the Selected tab." },
  { sel: ".cms-tabbar", title: "Check, then send", text: "Run the spam and link check, send a test to yourself, then send to your customers." },
  { sel: ".cms-seg-text", title: "See it like a customer", text: "Preview how the email looks in Gmail, Outlook and dark mode." },
  { sel: ".cms-ed-r", title: "Make it yours", text: "“Save as my template” keeps your design so you can reuse it." },
];

function Editor({ replaceRef }) {
  const { id } = useParams();
  const { toast } = useToast();
  const { ask, dialog } = useConfirm();
  const navigate = useNavigate();
  const upload = useMemo(() => makeUploader(api, toast), [toast]);
  const [loading, setLoading] = useState(true);
  const [tpl, setTpl] = useState(null);
  const [fonts, setFonts] = useState([]);
  const hist = useHistory(null);
  const content = hist.state;
  const [savedJson, setSavedJson] = useState("");
  const [tab, setTab] = useState("selected");
  const [selected, setSelected] = useState("");
  const [device, setDevice] = useState("plain"); // plain (desktop) | mobile
  const [meta, setMeta] = useState({});
  const [client, setClient] = useState(""); // "" | gmail | outlook | dark (inbox preview)
  const [modal, setModal] = useState("");
  const [autoAt, setAutoAt] = useState(null);
  const [autosave, setAutosave] = useState(() => { try { return localStorage.getItem("cms-autosave") !== "off"; } catch { return true; } });
  const [to, setTo] = useState("");
  const [busy, setBusy] = useState("");
  const canvas = useRef(null);

  useEffect(() => {
    (async () => {
      try {
        const [t, m] = await Promise.all([api.get(`/cms-admin/emails/${id}`, { silent: true }), api.get("/cms-admin/templates", { silent: true })]);
        setTpl(t.data); setFonts(m.data.emailFonts || []); setMeta({ themes: m.data.emailThemes || [], tags: m.data.emailTags || [] });
        const c = { ...t.data.content, styles: t.data.content.styles || {}, links: t.data.content.links || {} };
        hist.reset(c); setSavedJson(JSON.stringify(c)); setAutoErr(false);
      } catch (e) { toast.error(errMsg(e, "Could not open the template")); navigate("/email-templates", { replace: true }); }
      setLoading(false);
    })();
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const dirty = !!content && JSON.stringify(content) !== savedJson;
  const fetchHtml = useCallback(async (scroll) => (await api.post(`/cms-admin/emails/${id}/preview`, { content, scroll, client }, { responseType: "text", silent: true })).data, [content, id, client]);
  const key = content ? JSON.stringify(content) : "";
  const set = (next, k) => hist.set(typeof next === "function" ? next : () => next, k);

  const def = tpl && selected ? fieldDefAt(tpl.schema, selected, false) : null;
  const value = content && selected ? getAt(content, selected) : "";
  const style = content && selected ? (content.styles || {})[selected] : null;
  const link = content && selected ? (content.links || {})[selected] : null;
  const ctx = tpl && content && selected ? listContext(content, tpl.schema, selected, false) : null;

  const deleteEl = async () => { if (await ask({ title: "Delete this element?", message: "It disappears from the email. You can add it back any time from the All fields tab.", confirmLabel: "Delete" })) { onText(""); setSelected(""); setTab("content"); } };
  const onText = (v) => { set((c) => setAt(c, selected, v), `t:${selected}`); canvas.current && canvas.current.patch({ path: selected, text: v }); };
  const onStyle = (patch) => {
    set((c) => ({ ...c, styles: mergeStyle(c.styles, selected, patch) }), `s:${selected}`);
    const f = patch.font !== undefined ? (patch.font ? (fonts.find((x) => x.id === patch.font) || {}).stack : "") : undefined;
    canvas.current && canvas.current.patch({ path: selected, color: patch.color, font: f });
  };
  const onLink = (v) => set((c) => { const links = { ...(c.links || {}) }; if (v && v.url !== undefined) links[selected] = v; else delete links[selected]; return { ...c, links }; }, `l:${selected}`);
  const onCanvasList = ({ list, index, action }) => {
    if (!tpl || !content) return;
    const c2 = listContext(content, tpl.schema, `${list}.${index}.x`, false);
    if (!c2) return;
    const act = action === "add" ? "duplicate" : action;
    if (act === "duplicate" && c2.length >= c2.max) { toast.error(`You can add up to ${c2.max} ${c2.label.toLowerCase()} items`); return; }
    set((c) => applyListAction(c, c2, act));
    const first = (c2.items.find((f) => f.type !== "list" && f.type !== "image") || c2.items[0] || {}).key;
    if (act === "delete") setSelected(""); else if (first) { setSelected(`${list}.${index + (act === "duplicate" ? 1 : act === "up" ? -1 : 1)}.${first}`); setTab("selected"); }
  };
  const onList = (action) => {
    if (!ctx) return;
    set((c) => applyListAction(c, ctx, action));
    if (action === "delete") setSelected(""); else setSelected(`${ctx.listPath}.${ctx.index + (action === "add" ? 1 : action === "up" ? -1 : 1)}.${selected.split(".").pop()}`);
  };

  const [autoErr, setAutoErr] = useState(false);
  const save = useCallback(async (quiet) => {
    if (!content) return;
    if (!quiet) setBusy("save");
    try { const { data } = await api.put(`/cms-admin/emails/${id}`, { content, snapshot: quiet !== true }, { silent: true }); setTpl(data); const c = { ...data.content, styles: data.content.styles || {}, links: data.content.links || {} }; setSavedJson(JSON.stringify(c)); if (quiet === true) setAutoAt(new Date()); else toast.success("Template saved"); }
    catch (e) { if (quiet !== true) toast.error(errMsg(e, "Could not save")); else setAutoErr(true); } if (!quiet) setBusy("");
  }, [content, id, toast]);
  useEffect(() => { replaceRef.current = (a, b) => hist.set((c) => replaceUrl(c, a, b)); });
  /* autosave — an e-mail template is private to you, so saving as you type is safe */
  useEffect(() => {
    if (!autosave || !dirty) return undefined;
    const t = setTimeout(() => save(true), 1000);
    return () => clearTimeout(t);
  }, [autosave, dirty, key]); // eslint-disable-line react-hooks/exhaustive-deps
  const toggleAutosave = () => { const v = !autosave; setAutosave(v); try { localStorage.setItem("cms-autosave", v ? "on" : "off"); } catch { /* ignore */ } };
  const isMine = String(id).startsWith("my_");
  const saveAs = async (name) => {
    try { const { data } = await api.post("/cms-admin/emails/designs", { baseId: tpl.baseId || tpl.id, name, content }, { silent: true }); setModal(""); toast.success("Saved to your templates"); navigate(`/email-templates/${data.id}/edit`); }
    catch (e) { toast.error(errMsg(e, "Could not save the template")); }
  };
  const deleteMine = async () => {
    if (!(await ask({ title: `Delete “${tpl.name}”?`, message: "This template will be removed for good.", confirmLabel: "Delete" }))) return;
    try { await api.delete(`/cms-admin/emails/${id}`, { silent: true, confirmed: true }); toast.success("Template deleted"); navigate("/email-templates", { replace: true }); }
    catch (e) { toast.error(errMsg(e, "Could not delete")); }
  };
  const reset = async () => {
    if (!(await ask({ title: "Restore the original?", message: "Your wording, colours and links go back to the template's original.", confirmLabel: "Restore" }))) return;
    setBusy("reset");
    try { const { data } = await api.delete(`/cms-admin/emails/${id}`, { silent: true, confirmed: true }); setTpl(data); const c = { ...data.content, styles: {}, links: {} }; hist.reset(c); setSavedJson(JSON.stringify(c)); setSelected(""); toast.success("Original restored"); }
    catch (e) { toast.error(errMsg(e, "Could not reset")); } setBusy("");
  };
  const exportHtml = async () => (await api.post(`/cms-admin/emails/${id}/export`, { content }, { responseType: "text", silent: true })).data;
  const copyHtml = async () => { try { const h = await exportHtml(); await navigator.clipboard.writeText(h); toast.success("HTML copied — paste it into your email tool"); } catch { toast.error("Could not copy"); } };
  const download = async () => { try { const h = await exportHtml(); const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([h], { type: "text/html" })); a.download = `${id}.html`; a.click(); URL.revokeObjectURL(a.href); } catch { toast.error("Could not download"); } };
  const pdf = async () => { try { printHtml(await exportHtml()); toast.info("Choose “Save as PDF” as the printer"); } catch { toast.error("Could not prepare the PDF"); } };
  const duplicate = () => saveAs(`${tpl.name.replace(/ copy( \d+)?$/, "")} copy`);
  const sendTest = async () => {
    setBusy("test");
    try { await api.post(`/cms-admin/emails/${id}/test`, { to, content }, { silent: true }); toast.success(`Test email sent to ${to}`); }
    catch (e) { toast.error(errMsg(e, "Could not send the test email")); } setBusy("");
  };
  const back = async () => { if (dirty && autosave) { await save(true); navigate("/email-templates"); return; } if (!dirty || (await ask({ title: "Leave without saving?", message: "You have unsaved changes. If you leave now they will be lost.", confirmLabel: "Leave" }))) navigate("/email-templates"); };

  useEffect(() => {
    const k = (e) => {
      const typing = /INPUT|TEXTAREA|SELECT/.test((e.target || {}).tagName || "");
      if (e.key === "?" && !typing) { setModal("shortcuts"); return; }
      if (!(e.ctrlKey || e.metaKey)) return;
      const kk = e.key.toLowerCase();
      if (kk === "s") { e.preventDefault(); save(false); }
      else if (kk === "z" && !e.shiftKey && !typing) { e.preventDefault(); hist.undo(); }
      else if ((kk === "y" || (kk === "z" && e.shiftKey)) && !typing) { e.preventDefault(); hist.redo(); }
    };
    window.addEventListener("keydown", k);
    const b = (e) => { if (dirty) { e.preventDefault(); e.returnValue = ""; } };
    window.addEventListener("beforeunload", b);
    return () => { window.removeEventListener("keydown", k); window.removeEventListener("beforeunload", b); };
  }, [save, dirty, hist]);

  if (loading || !tpl || !content) return <div className="cms-ed"><PageLoader fill label="Opening editor…" /></div>;
  return (
    <div className="cms-ed">
      <div className="cms-ed-top">
        <div className="cms-ed-l"><BackBtn onClick={back} title="Back to email templates" /><div className="cms-ed-title"><b>{tpl.icon} {tpl.name}</b><small>{tpl.category}{tpl.customised ? " · customised" : ""}</small></div></div>
        <div className="cms-ed-c">
          <Button3D variant="cancel" iconOnly title="Undo (Ctrl+Z)" tooltipPlacement="bottom" disabled={!hist.canUndo} onClick={hist.undo}>↶</Button3D>
          <Button3D variant="cancel" iconOnly title="Redo (Ctrl+Y)" tooltipPlacement="bottom" disabled={!hist.canRedo} onClick={hist.redo}>↷</Button3D>
          <Pills className="cms-seg-text" label="Screen size" items={[["plain", "Desktop"], ["mobile", "Mobile"]]} value={device} onChange={setDevice} />
          <Pills className="cms-seg-text" label="Inbox preview" items={[["", "Standard"], ["gmail", "Gmail"], ["outlook", "Outlook"], ["dark", "Dark mode"]]} value={client} onChange={setClient} />
        </div>
        <div className="cms-ed-r">
          <Check className="cms-autochk" checked={autosave} onChange={toggleAutosave}>Autosave</Check>
          <span className={`cms-autosave${autoErr ? " err" : ""}`}>{autoErr && dirty ? "⚠ Autosave failed — check your connection, then press Save" : dirty ? (autosave ? "Saving…" : "Unsaved changes") : autoAt ? `Autosaved ${autoAt.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}` : "All changes saved"}</span>
          <Button3D variant="cancel" iconOnly title="Keyboard shortcuts (?)" tooltipPlacement="bottom" onClick={() => setModal("shortcuts")}>⌨</Button3D>
          {tpl.customised && !isMine && <Button3D variant="cancel" disabled={!!busy} onClick={reset}>Reset</Button3D>}
          {isMine && <Button3D variant="danger" disabled={!!busy} onClick={deleteMine}>Delete</Button3D>}
          <Button3D variant="cancel" onClick={() => setModal("versions")}>Versions</Button3D>
          {isMine && <Button3D variant="cancel" disabled={!!busy} onClick={duplicate}>Duplicate</Button3D>}
          <Button3D variant="cancel" onClick={() => setModal("saveas")}>Save as my template</Button3D>
          <Button3D variant="cancel" onClick={copyHtml}>Copy HTML</Button3D>
          <Button3D variant="cancel" onClick={download}>Download</Button3D>
          <Button3D variant="cancel" onClick={pdf}>PDF</Button3D>
          <Button3D disabled={!dirty || !!busy} data-bs-toggle="tooltip" data-bs-placement="bottom" data-bs-title="Save (Ctrl+S)" onClick={() => save(false)}>{dirty ? "Save" : "Saved"}</Button3D>
        </div>
      </div>
      <div className="cms-ed-body">
        <div className="cms-ed-work"><Canvas ref={canvas} fetchHtml={fetchHtml} deps={[key, client]} device={device} selected={selected} onSelect={(p) => { setSelected(p); setTab("selected"); }} onList={onCanvasList} /></div>
        <aside className="cms-ed-tools">
          <Tabs tabs={[["selected", "Selected"], ["content", "All fields"], ["design", "Design"], ["check", "Check"], ["send", "Send"]]} value={tab} onChange={setTab} />
          <div className="cms-ed-pane">
            {tab === "selected" && <SelectedPanel merge path={selected} def={def} value={value} style={style} fonts={fonts} listCtx={ctx} link={link} onLink={onLink} onText={onText} onStyle={onStyle} onList={onList} onUpload={upload} onDelete={def && value ? deleteEl : null} onDeselect={() => setSelected("")} />}
            {tab === "design" && <DesignPanel tpl={tpl} content={content} onChange={(v, k) => set({ ...v, styles: content.styles, links: content.links }, k)} onUpload={upload} themes={meta.themes} tags={meta.tags} toast={toast} />}
            {tab === "content" && <FieldEditor fields={tpl.schema.filter((f) => f.group !== "design")} value={content} onChange={(v) => set({ ...v, styles: content.styles, links: content.links }, "all")} onUpload={upload} />}
            {tab === "check" && <CheckPanel id={id} content={content} />}
            {tab === "send" && <SendPanel id={id} content={content} to={to} setTo={setTo} sendTest={sendTest} busy={busy} />}
            {tab === "content" && <Check className="cms-setting" checked={autosave} onChange={toggleAutosave}>Autosave as I type</Check>}
          </div>
        </aside>
      </div>
      {dialog}
      {modal === "shortcuts" && <ShortcutsModal rows={SHORTCUTS} onClose={() => setModal("")} />}
      {modal === "versions" && <VersionsModal id={id} onClose={() => setModal("")} onRestore={(c) => hist.set(() => ({ ...c, styles: c.styles || {}, links: c.links || {} }), "restore")} />}
      {modal === "saveas" && <SaveAsModal base={tpl.name.replace(/^My /, "")} onClose={() => setModal("")} onSave={saveAs} />}
      <Tour id="email" steps={TOUR} />
    </div>
  );
}
