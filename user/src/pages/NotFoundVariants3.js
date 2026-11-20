import React from "react";
import Button3D from "./shared/Button3D";
import "./NotFoundVariants.css";
import "./NotFoundVariants3.css";

/* 404 designs 31–50. */

const Actions = ({ handleBack, handleHome }) => (
  <div className="nv-actions">
    <Button3D className="form-action-btn cancel" onClick={handleHome}>Back to menu</Button3D>
    <Button3D className="form-action-btn cancel" onClick={handleBack}>Go back</Button3D>
  </div>
);
const Path = ({ asked }) => <span className="nv-path">{asked}</span>;
const Page = ({ title, text, p, children }) => (
  <div className="nv-page">
    <div className="x-art" aria-hidden="true">{children}</div>
    <h1 className="nv-title">{title}</h1>
    <p className="nv-text">{text}</p>
    <Actions {...p} />
  </div>
);

/* 31 ─ Spilled drink */
const V31 = (p) => (
  <Page p={p} title="Spilled the drink" text={<>Oops — <Path asked={p.asked} /> went everywhere.</>}>
    <div className="x31"><div className="x31-glass"><i /></div><div className="x31-puddle"><b>404</b></div><span className="x31-drop a" /><span className="x31-drop b" /></div>
  </Page>
);

/* 32 ─ Jars */
const V32 = (p) => (
  <Page p={p} title="Out of seasoning" text={<>We're all out of <Path asked={p.asked} />.</>}>
    <div className="x32">{["4", "0", "4"].map((d, i) => (<div key={i} className={`x32-jar j${i}`}><span className="x32-cap" /><b>{d}</b></div>))}</div>
  </Page>
);

/* 33 ─ Wine glass */
const V33 = (p) => (
  <Page p={p} title="The glass is empty" text={<>Not a drop left at <Path asked={p.asked} />.</>}>
    <div className="x33"><div className="x33-bowl"><b>404</b></div><span className="x33-stem" /><span className="x33-foot" /></div>
  </Page>
);

/* 34 ─ Empty fridge */
const V34 = (p) => (
  <Page p={p} title="The fridge is empty" text={<>We checked every shelf for <Path asked={p.asked} />.</>}>
    <div className="x34"><div className="x34-body"><i /><i /><i /><b>404</b></div><div className="x34-door" /></div>
  </Page>
);

/* 35 ─ Cracked egg */
const V35 = (p) => (
  <Page p={p} title="Cracked it… nothing" text={<>We opened <Path asked={p.asked} /> and found no yolk.</>}>
    <div className="x35"><div className="x35-half l" /><div className="x35-half r" /><div className="x35-yolk"><b>404</b></div></div>
  </Page>
);

/* 36 ─ Empty bag */
const V36 = (p) => (
  <Page p={p} title="Your bag is empty" text={<>Nothing to carry from <Path asked={p.asked} />.</>}>
    <div className="x36"><span className="x36-handle" /><div className="x36-bag"><span className="x36-tag">404</span></div></div>
  </Page>
);

/* 37 ─ Parcel */
const V37 = (p) => (
  <Page p={p} title="Returned to sender" text={<>Delivery to <Path asked={p.asked} /> failed.</>}>
    <div className="x37"><div className="x37-box"><span className="x37-tape" /><div className="x37-label"><small>Deliver to</small><strong>Nowhere</strong></div></div><div className="x37-stamp">404</div></div>
  </Page>
);

/* 38 ─ Speech bubble */
const V38 = (p) => (
  <Page p={p} title="Hmm… we're thinking" text={<>We couldn't find <Path asked={p.asked} /> in our memory.</>}>
    <div className="x38"><div className="x38-bubble"><b>404</b><span><i /><i /><i /></span></div></div>
  </Page>
);

/* 39 ─ Paper plane */
const V39 = (p) => (
  <Page p={p} title="It flew away" text={<><Path asked={p.asked} /> took off and never came back.</>}>
    <div className="x39"><svg viewBox="0 0 300 150"><path className="x39-trail" d="M10 130 C70 130 60 40 140 70 S220 120 262 40" /></svg><span className="x39-plane" /><b className="x39-num">404</b></div>
  </Page>
);

/* 40 ─ Balloons */
const V40 = (p) => (
  <Page p={p} title="Floated away" text={<>The page <Path asked={p.asked} /> drifted off.</>}>
    <div className="x40">{["4", "0", "4"].map((d, i) => (<div key={i} className={`x40-b b${i}`}><b>{d}</b><i /></div>))}</div>
  </Page>
);

/* 41 ─ Toaster */
const V41 = (p) => (
  <Page p={p} title="Toast popped up empty" text={<>Nothing came out for <Path asked={p.asked} />.</>}>
    <div className="x41"><div className="x41-toast"><b>404</b></div><div className="x41-body"><i /><i /></div></div>
  </Page>
);

/* 42 ─ Luggage tag */
const V42 = (p) => (
  <Page p={p} title="Lost & found" text={<>No owner for <Path asked={p.asked} />.</>}>
    <div className="x42"><span className="x42-string" /><div className="x42-tag"><i /><small>Lost &amp; Found</small><strong>404</strong><em>Unclaimed page</em></div></div>
  </Page>
);

/* 43 ─ Road sign */
const V43 = (p) => (
  <Page p={p} title="Dead end" text={<>The road to <Path asked={p.asked} /> stops here.</>}>
    <div className="x43"><div className="x43-sign"><span>DEAD<br />END</span></div><span className="x43-pole" /><b className="x43-num">404</b></div>
  </Page>
);

/* 44 ─ Compass */
const V44 = (p) => (
  <Page p={p} title="Lost your bearings?" text={<>No direction leads to <Path asked={p.asked} />.</>}>
    <div className="x44"><div className="x44-ring"><span className="n">N</span><span className="e">E</span><span className="s">S</span><span className="w">W</span><i className="x44-needle" /><b>404</b></div></div>
  </Page>
);

/* 45 ─ Calendar */
const V45 = (p) => (
  <Page p={p} title="Not on the calendar" text={<>There's nothing scheduled at <Path asked={p.asked} />.</>}>
    <div className="x45"><div className="x45-top"><i /><i /></div><div className="x45-body"><b>404</b><small>Page not found</small></div></div>
  </Page>
);

/* 46 ─ Stuck progress */
const V46 = (p) => (
  <Page p={p} title="Stuck at 99%" text={<>Loading <Path asked={p.asked} /> never finished.</>}>
    <div className="x46"><b>404</b><div className="x46-track"><div className="x46-fill" /></div><small>Error · page not found</small></div>
  </Page>
);

/* 47 ─ Phone */
const V47 = (p) => (
  <Page p={p} title="Nothing on this screen" text={<>Your phone opened <Path asked={p.asked} /> but it's blank.</>}>
    <div className="x47"><div className="x47-phone"><span className="x47-notch" /><div className="x47-face"><i /><i /><em /></div><b>404</b></div></div>
  </Page>
);

/* 48 ─ Arcade */
const V48 = (p) => (
  <Page p={p} title="Game over" text={<>You reached <Path asked={p.asked} /> — a level that doesn't exist.</>}>
    <div className="x48"><small>Game over</small><strong>404</strong><em>Insert coin to continue</em></div>
  </Page>
);

/* 49 ─ Rubber stamp */
const V49 = (p) => (
  <Page p={p} title="Request denied" text={<>Your order for <Path asked={p.asked} /> was rejected.</>}>
    <div className="x49"><div className="x49-stamp"><small>Page</small><strong>404</strong><em>Not found</em></div></div>
  </Page>
);

/* 50 ─ Vinyl */
const V50 = (p) => (
  <Page p={p} title="Track not found" text={<>The needle can't find <Path asked={p.asked} />.</>}>
    <div className="x50"><div className="x50-disc"><div className="x50-label"><b>404</b></div></div><span className="x50-arm" /></div>
  </Page>
);

export default [V31, V32, V33, V34, V35, V36, V37, V38, V39, V40, V41, V42, V43, V44, V45, V46, V47, V48, V49, V50];
