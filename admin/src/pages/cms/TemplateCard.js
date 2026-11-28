import React from "react";

/** File-style card: big thumbnail on top, small icon + title + subtitle below. The whole card is the click target. */
export default function TemplateCard({ image, icon, accent = "#0d99ff", title, subtitle, tag, badge, onClick }) {
  return (
    <button type="button" className="cms-card" onClick={onClick}>
      <div className="cms-card-thumb">
        {image ? <img src={image} alt={`${title} preview`} loading="lazy" /> : <span className="cms-card-fallback">{icon}</span>}
        {badge && <span className="cms-card-badge">{badge}</span>}
      </div>
      <div className="cms-card-meta">
        <span className="cms-card-text"><span className="cms-card-titlerow"><b>{title}</b>{tag && <em className={`cms-pagetag ${tag.kind}`}>{tag.kind === "multi" ? "⧉" : "▭"} {tag.text}</em>}</span><small>{subtitle}</small></span>
      </div>
    </button>
  );
}
