/**
 * NotFound.js — 404 page, shown inside the super-admin panel layout for any URL that has no route.
 * "4 · empty plate · 4": the lid lifts off the plate and there's nothing underneath.
 */
import React from "react";
import { useLocation, useNavigate } from "react-router-dom";
import Button3D from "../components/Button3D.js";
import "./NotFound.css";

function EmptyPlate() {
  return (
    <svg className="nf-plate" viewBox="0 0 200 200" role="img" aria-label="Empty plate">
      <defs>
        <linearGradient id="nfRim" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#e9e4dc" />
        </linearGradient>
        <linearGradient id="nfLid" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f6f7f8" />
          <stop offset="1" stopColor="#b9c0c7" />
        </linearGradient>
      </defs>
      <ellipse className="nf-shadow" cx="100" cy="176" rx="74" ry="9" />
      {/* plate */}
      <ellipse cx="100" cy="140" rx="82" ry="30" fill="url(#nfRim)" stroke="#d8d2c8" strokeWidth="2" />
      <ellipse cx="100" cy="138" rx="58" ry="19" fill="#f4f1ea" stroke="#e2ddd2" strokeWidth="1.5" />
      {/* steam wisps */}
      <g className="nf-steam" fill="none" stroke="#c9ced4" strokeWidth="3" strokeLinecap="round">
        <path d="M82 116c-8-10 8-14 0-26" />
        <path d="M100 112c-8-10 8-14 0-26" />
        <path d="M118 116c-8-10 8-14 0-26" />
      </g>
      {/* lid, lifted */}
      <g className="nf-lid">
        <path d="M34 98a66 62 0 0 1 132 0z" fill="url(#nfLid)" stroke="#aab2ba" strokeWidth="2" />
        <rect x="26" y="96" width="148" height="8" rx="4" fill="#cfd5db" stroke="#aab2ba" strokeWidth="1.5" />
        <circle cx="100" cy="30" r="9" fill="#dc2626" />
        <path d="M54 80a52 46 0 0 1 28-30" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity=".7" />
      </g>
    </svg>
  );
}

export default function NotFound() {
  const navigate = useNavigate();
  const { pathname } = useLocation();

  return (
    <div className="inner-page nf-page">
      <div className="nf-card">
        <div className="nf-code" aria-label="404">
          <span className="nf-digit">4</span>
          <EmptyPlate />
          <span className="nf-digit">4</span>
        </div>
        <h2 className="nf-title">This dish isn't on the menu</h2>
        <p className="nf-text">
          We looked everywhere, but there's nothing at <span className="nf-path">{pathname}</span>.
          The link may be broken, or the page may have moved.
        </p>
        <div className="nf-actions">
          <Button3D variant="cancel" onClick={() => navigate(-1)}>Go back</Button3D>
          <Button3D onClick={() => navigate("/", { replace: true })}>Back to overview</Button3D>
        </div>
      </div>
    </div>
  );
}
