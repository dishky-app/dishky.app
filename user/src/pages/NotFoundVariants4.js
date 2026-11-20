import React from "react";
import Button3D from "./shared/Button3D";
import "./NotFoundVariants.css";
import "./NotFoundVariants4.css";

/* 404 designs 51–75. */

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

/* 51 Cheese */
const V51 = (p) => (<Page p={p} title="Full of holes" text={<>Just like <Path asked={p.asked} /> — there's nothing there.</>}><div className="y51"><b>404</b></div></Page>);
/* 52 Donut */
const V52 = (p) => (<Page p={p} title="All hole, no donut" text={<>We couldn't find <Path asked={p.asked} />.</>}><div className="y52"><b>4</b><div className="y52-donut"><i /><i /><i /><i /><i /><i /></div><b>4</b></div></Page>);
/* 53 Sushi */
const V53 = (p) => (<Page p={p} title="Roll with it" text={<><Path asked={p.asked} /> isn't on the sushi belt.</>}><div className="y53">{[0, 1].map((i) => (<div key={i} className="y53-n"><span className="y53-fish" /><span className="y53-rice" /></div>))}<div className="y53-roll"><b>404</b></div></div></Page>);
/* 54 Taco */
const V54 = (p) => (<Page p={p} title="Taco 'bout lost" text={<>No filling at <Path asked={p.asked} />.</>}><div className="y54"><span className="y54-fill" /><div className="y54-shell"><b>404</b></div></div></Page>);
/* 55 Hot dog */
const V55 = (p) => (<Page p={p} title="Hot dog… no dog" text={<>We lost <Path asked={p.asked} /> in the bun.</>}><div className="y55"><span className="y55-bun t" /><span className="y55-dog"><i /></span><span className="y55-bun b" /><b>404</b></div></Page>);
/* 56 Fries */
const V56 = (p) => (<Page p={p} title="Fries are gone" text={<>The box for <Path asked={p.asked} /> is empty.</>}><div className="y56"><div className="y56-f">{[0, 1, 2, 3, 4, 5].map((i) => <i key={i} style={{ "--i": i }} />)}</div><div className="y56-box"><b>404</b></div></div></Page>);
/* 57 Watermelon */
const V57 = (p) => (<Page p={p} title="One in a melon" text={<>Seeds, but no <Path asked={p.asked} />.</>}><div className="y57"><div className="y57-rind"><i /><i /><i /><i /><b>404</b></div></div></Page>);
/* 58 Apple core */
const V58 = (p) => (<Page p={p} title="Only the core left" text={<>Someone ate <Path asked={p.asked} />.</>}><div className="y58"><span className="y58-leaf" /><div className="y58-core"><b>404</b></div></div></Page>);
/* 59 Cupcake */
const V59 = (p) => (<Page p={p} title="Cherry on top, nothing below" text={<>The cupcake for <Path asked={p.asked} /> is missing.</>}><div className="y59"><span className="y59-cherry" /><div className="y59-frost"><i /><i /><i /></div><div className="y59-cup"><b>404</b></div></div></Page>);
/* 60 Soup */
const V60 = (p) => (<Page p={p} title="Soup's off" text={<>Nothing's simmering at <Path asked={p.asked} />.</>}><div className="y60"><div className="y60-steam"><i /><i /><i /></div><div className="y60-bowl"><b>404</b></div></div></Page>);
/* 61 Chopsticks */
const V61 = (p) => (<Page p={p} title="Nothing to pick up" text={<>We looked for <Path asked={p.asked} /> noodle by noodle.</>}><div className="y61"><span className="y61-s a" /><span className="y61-s b" /><div className="y61-bowl"><b>404</b></div></div></Page>);
/* 62 Beer */
const V62 = (p) => (<Page p={p} title="Just foam" text={<>The tap for <Path asked={p.asked} /> ran dry.</>}><div className="y62"><div className="y62-foam"><i /><i /><i /></div><div className="y62-mug"><b>404</b></div><span className="y62-h" /></div></Page>);
/* 63 Ketchup */
const V63 = (p) => (<Page p={p} title="Squeezed dry" text={<>Not a drop of <Path asked={p.asked} /> left.</>}><div className="y63"><span className="y63-cap" /><div className="y63-bottle"><b>404</b></div><span className="y63-drop" /></div></Page>);
/* 64 Board */
const V64 = (p) => (<Page p={p} title="Chopped to bits" text={<><Path asked={p.asked} /> didn't survive the knife.</>}><div className="y64"><div className="y64-board"><i /><b>404</b></div><span className="y64-knife" /></div></Page>);
/* 65 Pan */
const V65 = (p) => (<Page p={p} title="Sunny side… missing" text={<>The pan for <Path asked={p.asked} /> is empty.</>}><div className="y65"><div className="y65-pan"><div className="y65-egg"><b>404</b></div></div><span className="y65-handle" /></div></Page>);
/* 66 Chalkboard */
const V66 = (p) => (<Page p={p} title="Today's special: nothing" text={<>The board doesn't list <Path asked={p.asked} />.</>}><div className="y66"><small>Today's special</small><strong>404</strong><em>Page not found</em></div></Page>);
/* 67 Tip jar */
const V67 = (p) => (<Page p={p} title="No tips for this one" text={<>Even the jar can't help find <Path asked={p.asked} />.</>}><div className="y67"><div className="y67-jar"><b>404</b><i /><i /></div><small>Tips</small></div></Page>);
/* 68 Kitchen ticket */
const V68 = (p) => (<Page p={p} title="Order slipped off the rail" text={<>Ticket <Path asked={p.asked} /> never reached the kitchen.</>}><div className="y68"><span className="y68-rail" /><div className="y68-t"><strong>Order #404</strong><p>1 × <em>{p.asked}</em></p><p className="y68-x">Not found</p></div></div></Page>);
/* 69 Table stand */
const V69 = (p) => (<Page p={p} title="No such table" text={<>We don't have a table at <Path asked={p.asked} />.</>}><div className="y69"><div className="y69-disc"><small>Table</small><b>404</b></div><span className="y69-pole" /><span className="y69-base" /></div></Page>);
/* 70 QR sticker */
const V70 = (p) => (<Page p={p} title="This QR is dead" text={<>Scanning <Path asked={p.asked} /> leads nowhere.</>}><div className="y70"><div className="y70-qr">{Array.from({ length: 36 }).map((_, i) => <i key={i} className={(i * 5 + 2) % 3 === 0 ? "on" : ""} />)}</div><b className="y70-x">✕</b><small>Scan me</small></div></Page>);
/* 71 Flip cards */
const V71 = (p) => (<Page p={p} title="Flipped out" text={<><Path asked={p.asked} /> isn't on any card.</>}><div className="y71">{["4", "0", "4"].map((d, i) => (<div key={i} className="y71-c" style={{ animationDelay: `${i * .25}s` }}><b>{d}</b></div>))}</div></Page>);
/* 72 TV static */
const V72 = (p) => (<Page p={p} title="No signal" text={<>The channel <Path asked={p.asked} /> is off air.</>}><div className="y72"><div className="y72-screen"><b>404</b></div><span className="y72-ant" /></div></Page>);
/* 73 Dialog */
const V73 = (p) => (<Page p={p} title="Something went wrong" text={<>The system can't find <Path asked={p.asked} />.</>}><div className="y73"><div className="y73-bar"><span>Error</span><i>✕</i></div><div className="y73-body"><em>!</em><div><strong>Error 404</strong><p>Page not found.</p></div></div><div className="y73-foot"><span>OK</span></div></div></Page>);
/* 74 Browser */
const V74 = (p) => (<Page p={p} title="Tab can't load" text={<>The address <Path asked={p.asked} /> doesn't exist.</>}><div className="y74"><div className="y74-tabs"><i /><i /><i /><span>☹ 404</span></div><div className="y74-url">{p.asked}</div><div className="y74-body"><b>:(</b><small>This page can't be reached</small></div></div></Page>);
/* 75 Toasts */
const V75 = (p) => (<Page p={p} title="Notifications" text={<>None of them can find <Path asked={p.asked} />.</>}><div className="y75">{[["404", "Page not found"], ["Oops", "Link may be broken"], ["Tip", "Try the menu"]].map(([a, b], i) => (<div key={i} className="y75-t" style={{ animationDelay: `${i * .25}s` }}><i>{a[0]}</i><span><strong>{a}</strong><small>{b}</small></span></div>))}</div></Page>);

export default [V51, V52, V53, V54, V55, V56, V57, V58, V59, V60, V61, V62, V63, V64, V65, V66, V67, V68, V69, V70, V71, V72, V73, V74, V75];
