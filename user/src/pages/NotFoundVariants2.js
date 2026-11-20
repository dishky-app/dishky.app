import React from "react";
import Button3D from "./shared/Button3D";
import "./NotFoundVariants.css";
import "./NotFoundVariants2.css";

/* 404 designs 11–30 (shares layout classes with NotFoundVariants.js). */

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
const Page = ({ title, text, p, children, className = "" }) => (
  <div className={`nv-page ${className}`}>
    {children}
    <Copy title={title}>{text}</Copy>
    <Actions {...p} />
  </div>
);

/* 11 ─ Coffee cup */
const V11 = (p) => (
  <Page p={p} title="Your coffee went cold" text={<>We couldn't brew <Path asked={p.asked} />.</>}>
    <div className="w11" aria-hidden="true">
      <div className="w11-steam"><i /><i /><i /></div>
      <div className="w11-cup"><b>404</b><span className="w11-handle" /></div>
      <div className="w11-saucer" />
    </div>
  </Page>
);

/* 12 ─ Pizza with missing slice */
const V12 = (p) => (
  <Page p={p} title="A slice is missing" text={<>Someone took <Path asked={p.asked} />. Try another one.</>}>
    <div className="w12" aria-hidden="true">
      <div className="w12-pizza">
        <i className="a" /><i className="b" /><i className="c" /><i className="d" /><i className="e" />
      </div>
      <b className="w12-num">404</b>
    </div>
  </Page>
);

/* 13 ─ Burger stack */
const V13 = (p) => (
  <Page p={p} title="Missing patty" text={<>The page <Path asked={p.asked} /> never made it to the grill.</>}>
    <div className="w13" aria-hidden="true">
      <div className="w13-bun-top"><i /><i /><i /></div>
      <div className="w13-lettuce" />
      <div className="w13-patty">404</div>
      <div className="w13-bun-bot" />
    </div>
  </Page>
);

/* 14 ─ Plate with cutlery */
const V14 = (p) => (
  <Page p={p} title="Nothing on the plate" text={<>We set the table but <Path asked={p.asked} /> never arrived.</>}>
    <div className="w14" aria-hidden="true">
      <span className="w14-fork" /><div className="w14-plate"><b>404</b></div><span className="w14-knife" />
    </div>
  </Page>
);

/* 15 ─ Terminal */
const V15 = (p) => (
  <Page p={p} title="Request failed" text="The server answered, but there's nothing at that address.">
    <div className="w15" aria-hidden="true">
      <div className="w15-bar"><i /><i /><i /></div>
      <div className="w15-body">
        <p><em>$</em> GET {p.asked}</p>
        <p className="w15-err">HTTP/1.1 404 Not Found</p>
        <p className="w15-dim">{"{ \"dish\": null }"}</p>
        <p><em>$</em> <span className="w15-cursor" /></p>
      </div>
    </div>
  </Page>
);

/* 16 ─ Sticky notes */
const V16 = (p) => (
  <Page p={p} title="Notes from the kitchen" text={<>Nobody left a note about <Path asked={p.asked} />.</>}>
    <div className="w16" aria-hidden="true">
      <div className="w16-n w16-a"><b>404</b></div>
      <div className="w16-n w16-b">Page not found</div>
      <div className="w16-n w16-c">Try the menu ↓</div>
    </div>
  </Page>
);

/* 17 ─ Dropped ice cream */
const V17 = (p) => (
  <Page p={p} title="Oops, it melted" text={<>The scoop slipped before we could serve <Path asked={p.asked} />.</>}>
    <div className="w17" aria-hidden="true">
      <div className="w17-cone" />
      <div className="w17-puddle"><b>404</b></div>
      <div className="w17-scoop" />
    </div>
  </Page>
);

/* 18 ─ Chef hat */
const V18 = (p) => (
  <Page p={p} title="The chef is stumped" text={<>Even our chef can't find <Path asked={p.asked} />.</>}>
    <div className="w18" aria-hidden="true">
      <div className="w18-puffs"><i /><i /><i /></div>
      <div className="w18-band"><b>404</b></div>
    </div>
  </Page>
);

/* 19 ─ Closed sign */
const V19 = (p) => (
  <Page p={p} title="Sorry, we're closed" text={<>There's nobody home at <Path asked={p.asked} />.</>}>
    <div className="w19" aria-hidden="true">
      <span className="w19-string" />
      <div className="w19-sign"><small>Sorry</small><strong>CLOSED</strong><em>Error 404</em></div>
    </div>
  </Page>
);

/* 20 ─ Glitch */
const V20 = (p) => (
  <Page p={p} title="Signal lost" text={<>Something glitched on the way to <Path asked={p.asked} />.</>}>
    <div className="w20" data-text="404" aria-hidden="true">404</div>
  </Page>
);

/* 21 ─ Magnifier */
const V21 = (p) => (
  <Page p={p} title="Still searching…" text={<>We looked everywhere for <Path asked={p.asked} />.</>}>
    <div className="w21" aria-hidden="true">
      <div className="w21-lens"><b>?</b></div><span className="w21-handle" />
      <span className="w21-l a" /><span className="w21-l b" /><span className="w21-l c" />
    </div>
  </Page>
);

/* 22 ─ Map pin route */
const V22 = (p) => (
  <Page p={p} title="Wrong turn" text={<>The route to <Path asked={p.asked} /> ends here.</>}>
    <div className="w22" aria-hidden="true">
      <svg viewBox="0 0 300 160"><path className="w22-route" d="M20 130 C80 130 70 50 130 60 S200 120 250 50" /></svg>
      <span className="w22-start" />
      <div className="w22-pin"><b>?</b></div>
      <span className="w22-shadow" />
    </div>
  </Page>
);

/* 23 ─ Ticket stub */
const V23 = (p) => (
  <Page p={p} title="Ticket not valid" text={<>No entry for <Path asked={p.asked} />.</>}>
    <div className="w23" aria-hidden="true">
      <div className="w23-main"><small>Admit one</small><strong>404</strong><em>Page not found</em></div>
      <div className="w23-stub"><span>VOID</span></div>
    </div>
  </Page>
);

/* 24 ─ Gradient glass */
const V24 = (p) => (
  <Page p={p} title="Page not found" text={<>Nothing lives at <Path asked={p.asked} /> yet.</>}>
    <div className="w24" aria-hidden="true">
      <span className="w24-blob a" /><span className="w24-blob b" />
      <div className="w24-card"><b>404</b></div>
    </div>
  </Page>
);

/* 25 ─ Roulette wheel */
const V25 = (p) => (
  <Page p={p} title="Spin again" text={<>The wheel landed on <Path asked={p.asked} /> — and that's not a dish.</>}>
    <div className="w25" aria-hidden="true">
      <span className="w25-pointer" />
      <div className="w25-wheel"><b>404</b></div>
    </div>
  </Page>
);

/* 26 ─ Bitten cookie */
const V26 = (p) => (
  <Page p={p} title="Someone took a bite" text={<>The page <Path asked={p.asked} /> was eaten.</>}>
    <div className="w26" aria-hidden="true">
      <div className="w26-cookie"><b>404</b></div>
      <span className="w26-crumb a" /><span className="w26-crumb b" /><span className="w26-crumb c" />
    </div>
  </Page>
);

/* 27 ─ Kiosk dialog */
const V27 = (p) => (
  <Page p={p} title="Kiosk error" text={<>This screen can't open <Path asked={p.asked} />.</>}>
    <div className="w27" aria-hidden="true">
      <div className="w27-screen">
        <div className="w27-dialog"><i>!</i><strong>Error 404</strong><span>Page not found</span><em>OK</em></div>
      </div>
      <div className="w27-stand" />
    </div>
  </Page>
);

/* 28 ─ Neon sign */
const V28 = (p) => (
  <Page p={p} title="Lights are off" text={<>Nothing is open at <Path asked={p.asked} />.</>}>
    <div className="w28" aria-hidden="true">
      <span className="w28-404">404</span><span className="w28-sub">Not found</span>
    </div>
  </Page>
);

/* 29 ─ Reserved */
const V29 = (p) => (
  <Page p={p} title="This one's reserved" text={<><Path asked={p.asked} /> isn't available to you.</>}>
    <div className="w29" aria-hidden="true">
      <div className="w29-tent"><small>Reserved for</small><strong>404</strong><em>Nobody</em></div>
      <div className="w29-base" />
    </div>
  </Page>
);

/* 30 ─ One-star review */
const V30 = (p) => (
  <Page p={p} title="Zero stars" text={<>Would not visit <Path asked={p.asked} /> again.</>}>
    <div className="w30" aria-hidden="true">
      <div className="w30-stars"><i className="on">★</i><i>★</i><i>★</i><i>★</i><i>★</i></div>
      <p>“Looked for this page for ages. <b>Error 404</b> — it simply doesn't exist.”</p>
      <small>— A hungry customer</small>
    </div>
  </Page>
);

export default [V11, V12, V13, V14, V15, V16, V17, V18, V19, V20, V21, V22, V23, V24, V25, V26, V27, V28, V29, V30];
