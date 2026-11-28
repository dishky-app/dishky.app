/**
 * FullPreview — full-screen, working preview of a website (the real page: nav links, buttons and in-page anchors work;
 * external links open in a new tab). Closes with Esc or the ✕ at the top right.
 *   getHtml(page) → Promise<string>   renders the site (clean, no editing layer) for the given page
 */
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Pills } from "./ui";
import { DeviceFrame, DeviceToggle } from "./DeviceFrame";

const PAGES = [["home", "Home"], ["menu", "Menu"], ["about", "About"], ["contact", "Contact"]];

export default function FullPreview({ title, getHtml, multi, device, setDevice, onClose, children }) {
  const [page, setPage] = useState("home");
  const [html, setHtml] = useState("");
  const ifr = useRef(null);
  const close = useCallback(() => onClose(), [onClose]);

  useEffect(() => { let live = true; getHtml(page).then((h) => live && setHtml(h)).catch(() => live && setHtml("<p style='font-family:sans-serif;padding:20px'>Preview unavailable</p>")); return () => { live = false; }; }, [page]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const el = document.documentElement;
    try { if (el.requestFullscreen && !document.fullscreenElement) el.requestFullscreen().catch(() => {}); } catch (e) { /* overlay still fills the window */ }
    const onKey = (e) => { if (e.key === "Escape") { e.preventDefault(); close(); } };
    const onFs = () => { if (!document.fullscreenElement) close(); };
    const onMsg = (e) => {
      if (!ifr.current || e.source !== ifr.current.contentWindow || !e.data) return;
      if (e.data.cmsPage) setPage(e.data.cmsPage);
      if (e.data.cmsOpen) window.open(String(e.data.cmsOpen), "_blank", "noopener");
    };
    window.addEventListener("keydown", onKey); document.addEventListener("fullscreenchange", onFs); window.addEventListener("message", onMsg);
    const prev = document.body.style.overflow; document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey); document.removeEventListener("fullscreenchange", onFs); window.removeEventListener("message", onMsg); document.body.style.overflow = prev;
      try { if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {}); } catch (e) { /* ignore */ }
    };
  }, [close]);

  return (
    <div className="cms-fullprev" role="dialog" aria-label={`${title} preview`}>
      <div className="cms-fullprev-bar">
        <b>{title}</b>
        <DeviceToggle value={device} onChange={setDevice} />
        {multi && <Pills items={PAGES} value={page} onChange={setPage} />}
        <span className="cms-fullprev-act">{children}</span>
        <button type="button" className="cms-fullprev-x" onClick={close} aria-label="Close preview (Esc)" data-bs-toggle="tooltip" data-bs-placement="bottom" data-bs-title="Close (Esc)">✕</button>
      </div>
      <div className="cms-fullprev-stage"><DeviceFrame device={device}><iframe ref={ifr} title="Full preview" className="dev-iframe" sandbox="allow-scripts" srcDoc={html} /></DeviceFrame></div>
    </div>
  );
}
