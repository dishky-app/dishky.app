import React, { useEffect, useRef, useState } from "react";
import api from "../../api";

/** The real, rendered page (same as the editor's clean preview) as a scaled, non-interactive thumbnail; the static screenshot shows until it loads. */
function LiveThumb({ src, version, fallback, title }) {
  const box = useRef(null);
  const [html, setHtml] = useState("");
  const [scale, setScale] = useState(0.3);
  useEffect(() => {
    let off = false;
    api.get(src, { responseType: "text", silent: true }).then((r) => { if (!off) setHtml(String(r.data || "")); }).catch(() => {});
    return () => { off = true; };
  }, [src, version]);
  useEffect(() => {
    const el = box.current; if (!el) return;
    const fit = () => setScale(el.clientWidth / 1280);
    fit();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(fit) : null;
    ro && ro.observe(el);
    return () => ro && ro.disconnect();
  }, []);
  return (
    <div className="cms-live-thumb" ref={box}>
      {fallback}
      {html && <iframe title={`${title} preview`} srcDoc={html} tabIndex={-1} aria-hidden="true" sandbox="allow-same-origin" scrolling="no" style={{ transform: `scale(${scale})`, height: `${100 / (scale || 1)}%` }} />}
    </div>
  );
}

/** File-style card: big thumbnail on top, small icon + title + subtitle below. The whole card is the click target. */
export default function TemplateCard({ image, icon, accent = "#0d99ff", title, subtitle, tag, badge, badgeKind = "", actions, onClick, previewUrl, previewVersion }) {
  const card = (
    <button type="button" className="cms-card" onClick={onClick}>
      <div className="cms-card-thumb">
        {(() => { const base = image ? <img src={image} alt={`${title} preview`} loading="lazy" /> : <span className="cms-card-fallback" />; return previewUrl ? <LiveThumb src={previewUrl} version={previewVersion} title={title} fallback={base} /> : base; })()}
        {badge && <span className={`cms-card-badge ${badgeKind}`}>{badge}</span>}
      </div>
      <div className="cms-card-meta">
        <span className="cms-card-text"><span className="cms-card-titlerow"><b>{title}</b>{tag && <em className={`cms-pagetag ${tag.kind}`}>{tag.text}</em>}</span><small>{subtitle}</small></span>
      </div>
    </button>
  );
  return actions ? <div className="cms-card-wrap">{card}<div className="cms-card-actions">{actions}</div></div> : card;
}
