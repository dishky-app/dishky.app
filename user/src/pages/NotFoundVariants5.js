import React from "react";
import Button3D from "./shared/Button3D";
import "./NotFoundVariants.css";
import "./NotFoundVariants5.css";

/* 404 designs 76–100. */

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

const GLYPH = { 4: ["1.1", "1.1", "111", "..1", "..1"], 0: ["111", "1.1", "1.1", "1.1", "111"] };
const pixels = () => {
  const rows = [0, 1, 2, 3, 4].map((r) => ["4", "0", "4"].map((d) => GLYPH[d][r]).join("."));
  return rows.join("").split("");
};

/* 76 Radar */
const V76 = (p) => (<Page p={p} title="No signal found" text={<>Scanning for <Path asked={p.asked} /> — nothing nearby.</>}><div className="z76"><i className="z76-sweep" /><span className="z76-r a" /><span className="z76-r b" /><b>404</b></div></Page>);
/* 77 Sunset */
const V77 = (p) => (<Page p={p} title="End of the road" text={<>The trail to <Path asked={p.asked} /> fades into the sunset.</>}><div className="z77"><span className="z77-sun" /><span className="z77-hill a" /><span className="z77-hill b" /><span className="z77-post" /><span className="z77-board">404 →</span></div></Page>);
/* 78 Moon */
const V78 = (p) => (<Page p={p} title="Lost in space" text={<>Even the moon can't see <Path asked={p.asked} />.</>}><div className="z78"><span className="z78-star a" /><span className="z78-star b" /><span className="z78-star c" /><div className="z78-moon"><i className="a" /><i className="b" /><b>404</b></div></div></Page>);
/* 79 Ghost */
const V79 = (p) => (<Page p={p} title="Boo! Nothing here" text={<>A ghost ate <Path asked={p.asked} />.</>}><div className="z79"><div className="z79-g"><i /><i /><em /></div><b>404</b></div></Page>);
/* 80 Robot */
const V80 = (p) => (<Page p={p} title="Does not compute" text={<>Robot can't locate <Path asked={p.asked} />.</>}><div className="z80"><span className="z80-ant" /><div className="z80-head"><i>×</i><i>×</i><em /></div><b>404</b></div></Page>);
/* 81 Cat */
const V81 = (p) => (<Page p={p} title="Cat knocked it off" text={<>The cat pushed <Path asked={p.asked} /> off the table.</>}><div className="z81"><span className="z81-ear l" /><span className="z81-ear r" /><div className="z81-face"><i /><i /><em /><u className="l" /><u className="r" /></div><b>404</b></div></Page>);
/* 82 Duck */
const V82 = (p) => (<Page p={p} title="Quack… not found" text={<>The duck searched <Path asked={p.asked} /> and shrugged.</>}><div className="z82"><div className="z82-body"><span className="z82-head"><i /><em /></span><b>404</b></div><span className="z82-wave" /></div></Page>);
/* 83 Mountain */
const V83 = (p) => (<Page p={p} title="Lost at the summit" text={<>Climbed all the way for <Path asked={p.asked} />.</>}><div className="z83"><span className="z83-m a" /><span className="z83-m b" /><span className="z83-flag"><i>404</i></span></div></Page>);
/* 84 Lighthouse */
const V84 = (p) => (<Page p={p} title="Searching the shore" text={<>The beam can't find <Path asked={p.asked} />.</>}><div className="z84"><span className="z84-beam" /><div className="z84-tower"><i /><i /><b>404</b></div><span className="z84-sea" /></div></Page>);
/* 85 Rain */
const V85 = (p) => (<Page p={p} title="Rained out" text={<><Path asked={p.asked} /> got washed away.</>}><div className="z85"><div className="z85-cloud"><i /><i /><i /></div><div className="z85-rain">{["4", "0", "4"].map((d, i) => <b key={i} style={{ animationDelay: `${i * .4}s` }}>{d}</b>)}</div></div></Page>);
/* 86 Marquee */
const V86 = (p) => (<Page p={p} title="Breaking news" text={<>Page <Path asked={p.asked} /> reported missing.</>}><div className="z86"><div className="z86-band a"><span>404 · PAGE NOT FOUND · 404 · PAGE NOT FOUND · 404 · PAGE NOT FOUND ·</span></div><div className="z86-band b"><span>PAGE NOT FOUND · 404 · PAGE NOT FOUND · 404 · PAGE NOT FOUND · 404 ·</span></div></div></Page>);
/* 87 Diagonal poster */
const V87 = (p) => (<Page p={p} title="Not found" text={<>There's no <Path asked={p.asked} /> here.</>}><div className="z87"><b>404</b></div></Page>);
/* 88 Brutalist */
const V88 = (p) => (<Page p={p} title="NO PAGE." text={<>Zero results for <Path asked={p.asked} />.</>}><div className="z88"><small>Error</small><strong>404</strong></div></Page>);
/* 89 Minimal line */
const V89 = (p) => (<Page p={p} title="Nothing here" text={<>The page <Path asked={p.asked} /> is not available.</>}><div className="z89"><span>4</span><i /><span>4</span></div></Page>);
/* 90 Glow */
const V90 = (p) => (<Page p={p} title="Gone dark" text={<>Nothing is lit at <Path asked={p.asked} />.</>}><div className="z90"><b>404</b></div></Page>);
/* 91 Stickers */
const V91 = (p) => (<Page p={p} title="Collect them all" text={<>…but <Path asked={p.asked} /> isn't in the album.</>}><div className="z91"><span className="a">404</span><span className="b">Oops!</span><span className="c">Not found</span><span className="d">?</span></div></Page>);
/* 92 Pixel */
const V92 = (p) => (<Page p={p} title="Level not found" text={<>No such stage as <Path asked={p.asked} />.</>}><div className="z92">{pixels().map((c, i) => <i key={i} className={c === "1" ? "on" : ""} style={{ animationDelay: `${(i % 11) * 60}ms` }} />)}</div></Page>);
/* 93 Halftone */
const V93 = (p) => (<Page p={p} title="Printed wrong" text={<>The press missed <Path asked={p.asked} />.</>}><div className="z93">404</div></Page>);
/* 94 Stripes */
const V94 = (p) => (<Page p={p} title="Caught in the stripes" text={<>No sign of <Path asked={p.asked} />.</>}><div className="z94">404</div></Page>);
/* 95 3D extruded */
const V95 = (p) => (<Page p={p} title="Page not found" text={<>Solid proof that <Path asked={p.asked} /> is missing.</>}><div className="z95">404</div></Page>);
/* 96 Cube */
const V96 = (p) => (<Page p={p} title="Every side says no" text={<>Turn it any way — <Path asked={p.asked} /> isn't here.</>}><div className="z96"><div className="z96-cube"><span className="f">4</span><span className="k">0</span><span className="r">4</span><span className="l">4</span><span className="t">0</span><span className="b">4</span></div></div></Page>);
/* 97 Flip clock */
const V97 = (p) => (<Page p={p} title="Time's up" text={<>The clock stopped at <Path asked={p.asked} />.</>}><div className="z97">{["4", "0", "4"].map((d, i) => <div key={i} className="z97-d"><b>{d}</b></div>)}</div></Page>);
/* 98 Slot machine */
const V98 = (p) => (<Page p={p} title="Jackpot… of nothing" text={<>The reels landed on <Path asked={p.asked} />.</>}><div className="z98"><div className="z98-reels">{["4", "0", "4"].map((d, i) => <div key={i} className="z98-r"><span style={{ animationDelay: `${i * .15}s` }}>{`${d}\n${(i + 5) % 10}\n${d}`}</span></div>)}</div><small>Try again</small></div></Page>);
/* 99 Torn paper */
const V99 = (p) => (<Page p={p} title="Page torn out" text={<>Someone ripped out <Path asked={p.asked} />.</>}><div className="z99"><div className="z99-top"><b>404</b></div><div className="z99-bot"><small>Page not found</small></div></div></Page>);
/* 100 Dice */
const V100 = (p) => (<Page p={p} title="Roll again" text={<>The dice didn't land on <Path asked={p.asked} />.</>}><div className="z100">{["4", "0", "4"].map((d, i) => (<div key={i} className={`z100-d d${d}`} style={{ animationDelay: `${i * .2}s` }}>{d === "4" ? [0, 1, 2, 3].map((k) => <i key={k} />) : null}</div>))}</div></Page>);

export default [V76, V77, V78, V79, V80, V81, V82, V83, V84, V85, V86, V87, V88, V89, V90, V91, V92, V93, V94, V95, V96, V97, V98, V99, V100];
