import React from "react";
import Button3D from "./shared/Button3D";
import "./NotFoundVariants.css";

/* Ten 404 designs. Pick one in NotFound.js (VARIANT = 1…10).
   Every design gets { asked, handleBack, handleHome }. */

const Actions = ({ handleBack, handleHome }) => (
  <div className="nv-actions">
    <Button3D className="form-action-btn cancel" onClick={handleHome}>Back to menu</Button3D>
    <Button3D className="form-action-btn cancel" onClick={handleBack}>Go back</Button3D>
  </div>
);

const Copy = ({ title, children }) => (
  <>
    <h1 className="nv-title">{title}</h1>
    <p className="nv-text">{children}</p>
  </>
);

const Path = ({ asked }) => <span className="nv-path">{asked}</span>;

/* 1 ─ Empty table (top-down) */
const V1 = (p) => (
  <div className="nv-page">
    <div className="v1-scene" aria-hidden="true">
      <span className="v1-chair v1-t" /><span className="v1-chair v1-r" />
      <span className="v1-chair v1-b" /><span className="v1-chair v1-l" />
      <div className="v1-table">
        <span className="v1-plate v1-pa" /><span className="v1-plate v1-pb" />
        <div className="v1-tent"><small>Table</small><strong>404</strong></div>
      </div>
    </div>
    <Copy title="This table doesn't exist">We couldn't find <Path asked={p.asked} />. Let's seat you back at the menu.</Copy>
    <Actions {...p} />
  </div>
);

/* 2 ─ Printed bill */
const V2 = (p) => (
  <div className="nv-page">
    <div className="v2-bill" aria-hidden="true">
      <div className="v2-brand">Dishky</div>
      <div className="v2-sub">Order slip · Not found</div>
      <div className="v2-big">404</div>
      <div className="v2-line" />
      <div className="v2-row v2-head"><span>Item</span><span>Qty</span><span>Status</span></div>
      <div className="v2-row"><span className="v2-item">{p.asked}</span><span>1</span><span className="v2-bad">Missing</span></div>
      <div className="v2-line" />
      <div className="v2-row v2-total"><span>Total</span><span>₹0.00</span></div>
      <div className="v2-barcode" />
      <div className="v2-foot">Nothing was served</div>
    </div>
    <Copy title="We couldn't find that page">The link may be mistyped or outdated.</Copy>
    <Actions {...p} />
  </div>
);

/* 3 ─ Menu card, item sold out */
const V3 = (p) => (
  <div className="nv-page">
    <span className="nv-eyebrow">Error 404</span>
    <div className="v3-menu" aria-hidden="true">
      <div className="v3-head"><i /><span>The Menu</span><i /></div>
      <div className="v3-row"><span>Fresh picks</span><u /><b>Available</b></div>
      <div className="v3-row"><span>Combos &amp; offers</span><u /><b>Available</b></div>
      <div className="v3-row v3-gone"><span>{p.asked}</span><u /><b>Sold out</b></div>
      <div className="v3-row"><span>Today's specials</span><u /><b>Available</b></div>
      <div className="v3-stamp">404</div>
    </div>
    <Copy title="This page isn't on the menu">Pick something else — plenty is still available.</Copy>
    <Actions {...p} />
  </div>
);

/* 4 ─ 4 · plate · 4 */
const V4 = (p) => (
  <div className="nv-page">
    <div className="v4-art" aria-hidden="true">
      <span className="v4-d">4</span>
      <svg className="v4-plate" viewBox="0 0 200 200">
        <g className="v4-steam"><path d="M78 46c-9-9 9-15 0-26" /><path d="M100 42c-9-9 9-15 0-26" /><path d="M122 46c-9-9 9-15 0-26" /></g>
        <circle className="v4-rim" cx="100" cy="110" r="78" />
        <circle className="v4-well" cx="100" cy="110" r="56" />
        <g className="v4-cloche"><path d="M58 118a42 42 0 0 1 84 0z" /><rect x="52" y="118" width="96" height="9" rx="4.5" /><circle cx="100" cy="68" r="6" /></g>
      </svg>
      <span className="v4-d">4</span>
    </div>
    <Copy title="Page not found">Nothing is being served at <Path asked={p.asked} />.</Copy>
    <Actions {...p} />
  </div>
);

/* 5 ─ Typographic */
const V5 = (p) => (
  <div className="nv-page v5-page">
    <div className="v5-num" aria-hidden="true"><span>4</span><span>0</span><span>4</span></div>
    <div className="v5-bar" aria-hidden="true" />
    <Copy title="Lost your way?">The page <Path asked={p.asked} /> doesn't exist or has moved.</Copy>
    <Actions {...p} />
  </div>
);

/* 6 ─ Cloche reveal */
const V6 = (p) => (
  <div className="nv-page">
    <div className="v6-scene" aria-hidden="true">
      <div className="v6-plate"><span>404</span></div>
      <div className="v6-cloche"><i /></div>
    </div>
    <Copy title="Surprise… nothing here">We lifted the lid on <Path asked={p.asked} /> and the plate is empty.</Copy>
    <Actions {...p} />
  </div>
);

/* 7 ─ Broken QR code */
const QR = [
  "1111111.0.1111111", "1000001.1.1000001", "1011101.0.1011101", "1011101.1.1011101",
  "1011101.0.1011101", "1000001.1.1000001", "1111111.0.1111111", ".................",
  "0.1.0..1.01.0.1.1", "1.0..10..0.1..0.0", ".....0...1...1...", "1111111.1.0.1.1.0",
  "1000001...1..0.1.", "1011101.0.1.1..01", "1011101.1.0..1.0", "1011101..1.0.0.1.",
  "1000001.0.1.1.0.1",
];
const V7 = (p) => (
  <div className="nv-page">
    <div className="v7-qr" aria-hidden="true">
      {QR.join("").split("").map((c, i) => (
        <span key={i} className={c === "1" ? "on" : c === "." ? "off" : ((i * 7 + 3) % 5 < 2 ? "on" : "off")} style={{ animationDelay: `${(i % 17) * 40}ms` }} />
      ))}
      <b className="v7-x">404</b>
    </div>
    <Copy title="This code doesn't lead anywhere">Scan failed for <Path asked={p.asked} />. The link or QR code may be wrong or old.</Copy>
    <Actions {...p} />
  </div>
);

/* 8 ─ Waiter chat */
const V8 = (p) => (
  <div className="nv-page">
    <div className="v8-chat" aria-hidden="true">
      <div className="v8-msg v8-me"><span>Can I get <b>{p.asked}</b>, please?</span></div>
      <div className="v8-msg v8-waiter"><i>D</i><span>Sorry, that's not on our menu.</span></div>
      <div className="v8-msg v8-waiter v8-late"><i>D</i><span>Error 404 · Page not found</span></div>
    </div>
    <Copy title="Not on our menu">Let's get you back to what we do serve.</Copy>
    <Actions {...p} />
  </div>
);

/* 9 ─ Order tracker */
const V9 = (p) => (
  <div className="nv-page">
    <ol className="v9-steps" aria-hidden="true">
      <li className="done"><i>✓</i><span>Order placed</span></li>
      <li className="done"><i>✓</i><span>Link opened</span></li>
      <li className="fail"><i>✕</i><span>Page not found</span></li>
      <li><i>4</i><span>Served</span></li>
    </ol>
    <div className="v9-code" aria-hidden="true">404</div>
    <Copy title="Your order got lost in the kitchen"><Path asked={p.asked} /> couldn't be prepared.</Copy>
    <Actions {...p} />
  </div>
);

/* 10 ─ Ripple bell */
const V10 = (p) => (
  <div className="nv-page">
    <div className="v10-scene" aria-hidden="true">
      <span className="v10-ring" /><span className="v10-ring" /><span className="v10-ring" />
      <div className="v10-disc">
        <svg viewBox="0 0 24 24"><path d="M12 3a6 6 0 0 0-6 6v3.6L4.5 16h15L18 12.6V9a6 6 0 0 0-6-6zm-2 15a2 2 0 0 0 4 0z" /></svg>
      </div>
      <b className="v10-num">404</b>
    </div>
    <Copy title="Looks like you're lost">We rang the bell but nobody's at <Path asked={p.asked} />.</Copy>
    <Actions {...p} />
  </div>
);

export default [V1, V2, V3, V4, V5, V6, V7, V8, V9, V10];
