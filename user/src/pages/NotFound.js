import React from "react";
import { useLocation } from "react-router-dom";
import Button3D from "./shared/Button3D";
import "./NotFoundPlate.css";

/**
 * NotFound — 404 page for any in-app URL that matches no route.
 * Same "4 · empty plate · 4" design as the Admin Panel, drawn full-screen over the whole app (header and nav included).
 * Props: handleBack / handleHome from App.js.
 */
function EmptyPlate() {
  return (
    <svg className="nfp-plate" viewBox="0 0 200 200" role="img" aria-label="Empty plate">
      <defs>
        <linearGradient id="nfpRim" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#e9e4dc" />
        </linearGradient>
        <linearGradient id="nfpLid" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f6f7f8" />
          <stop offset="1" stopColor="#b9c0c7" />
        </linearGradient>
      </defs>
      <ellipse className="nfp-shadow" cx="100" cy="176" rx="74" ry="9" />
      {/* plate */}
      <ellipse cx="100" cy="140" rx="82" ry="30" fill="url(#nfpRim)" stroke="#d8d2c8" strokeWidth="2" />
      <ellipse cx="100" cy="138" rx="58" ry="19" fill="#f4f1ea" stroke="#e2ddd2" strokeWidth="1.5" />
      {/* steam wisps */}
      <g className="nfp-steam" fill="none" stroke="#c9ced4" strokeWidth="3" strokeLinecap="round">
        <path d="M82 116c-8-10 8-14 0-26" />
        <path d="M100 112c-8-10 8-14 0-26" />
        <path d="M118 116c-8-10 8-14 0-26" />
      </g>
      {/* lid, lifted */}
      <g className="nfp-lid">
        <path d="M34 98a66 62 0 0 1 132 0z" fill="url(#nfpLid)" stroke="#aab2ba" strokeWidth="2" />
        <rect x="26" y="96" width="148" height="8" rx="4" fill="#cfd5db" stroke="#aab2ba" strokeWidth="1.5" />
        <circle cx="100" cy="30" r="9" fill="#dc2626" />
        <path d="M54 80a52 46 0 0 1 28-30" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity=".7" />
      </g>
    </svg>
  );
}

const NotFound = ({ handleBack, handleHome }) => {
  const { pathname } = useLocation();
  const asked = pathname.length > 1 ? pathname.replace(/\/+$/, "") : "/";
  return (
    <div className="nfp-screen" role="alert">
      <div className="nfp-card">
        <div className="nfp-code" aria-label="404">
          <span className="nfp-digit">4</span>
          <EmptyPlate />
          <span className="nfp-digit">4</span>
        </div>
        <h1 className="nfp-title">This dish isn't on the menu</h1>
        <p className="nfp-text">
          We looked everywhere, but there's nothing at <span className="nfp-path">{asked}</span>.
          The link may be broken, or the page may have moved.
        </p>
        <div className="nfp-actions">
          <Button3D className="form-action-btn cancel" onClick={handleBack}>Go back</Button3D>
          <Button3D className="form-action-btn cancel" onClick={handleHome}>Back to menu</Button3D>
        </div>
      </div>
    </div>
  );
};

export default NotFound;
