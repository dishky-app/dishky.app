/**
 * layers.js — pictures the owner can drop ANYWHERE on a page and then drag, resize, rotate and fade.
 *
 *   Website  free layers  (content.layers): absolutely positioned on the page — x (% of page width), y (px from top), width %, rotation, opacity, corner radius.
 *   E-mail   flow images  (content.images): e-mail clients ignore free positioning, so these stay in the layout; dragging moves them
 *            between sections (up / down) and left / centre / right, the handle sets their width, opacity and corners are in the panel.
 *
 * LAYER_JS runs ONLY inside the editor's preview iframe. It draws the selection frame + handles, applies changes live while
 * the pointer moves, and posts one { cmsLayer: { list, index, patch } } message when the pointer is released, which the editor
 * turns into a normal (undoable) content change. Nothing in here ever ends up in a published page or an exported e-mail.
 */
const num = (v, min, max, d) => { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n * 10) / 10)) : d; };
const SEL = (key, label, options, def) => ({ key, label, type: "select", options, def });
const RANGE = (key, label, min, max, step, def, unit = "") => ({ key, label, type: "range", min, max, step, def, unit });
const PAGES = [{ value: "all", label: "Every page" }, { value: "home", label: "Home page" }, { value: "menu", label: "Menu page" }, { value: "about", label: "About page" }, { value: "contact", label: "Contact page" }];

/** editor schema for a website layer */
const SITE_LAYER_FIELDS = [
  { key: "src", label: "Image", type: "image" },
  { key: "alt", label: "Description (for screen readers)", type: "text", max: 120 },
  { key: "link", label: "Link when clicked (optional)", type: "url" },
  SEL("page", "Show on", PAGES, "all"),
  RANGE("x", "Left position", -20, 100, 0.5, 10, "%"),
  RANGE("y", "Top position", 0, 6000, 5, 120, "px"),
  RANGE("w", "Width", 3, 100, 0.5, 30, "%"),
  RANGE("opacity", "Opacity", 5, 100, 1, 100, "%"),
  RANGE("rotate", "Rotation", -180, 180, 1, 0, "°"),
  RANGE("radius", "Rounded corners", 0, 50, 1, 0, "px"),
  SEL("hideMobile", "On phones", [{ value: "no", label: "Show" }, { value: "yes", label: "Hide" }], "no"),
];
const SITE_LAYER_DEFAULTS = { src: "", alt: "", link: "", page: "all", x: 10, y: 120, w: 30, opacity: 100, rotate: 0, radius: 0, hideMobile: "no" };
const SITE_LAYER_MAX = 20;

const linkOk = (u) => { const t = String(u || "").trim().slice(0, 500); return /^(https?:\/\/|mailto:|tel:)/i.test(t) ? t : ""; };
const srcOk = (u) => String(u || "").replace(/[\u0000-\u001f\u0006]/g, "").trim().slice(0, 600);

function cleanLayers(list) {
  return (Array.isArray(list) ? list : []).slice(0, SITE_LAYER_MAX).map((l) => {
    l = l && typeof l === "object" ? l : {};
    return {
      src: srcOk(l.src), alt: String(l.alt || "").replace(/[\u0000-\u001f]/g, "").slice(0, 120), link: linkOk(l.link),
      page: PAGES.some((p) => p.value === l.page) ? l.page : "all",
      x: num(l.x, -20, 100, 10), y: num(l.y, 0, 6000, 120), w: num(l.w, 3, 100, 30), opacity: num(l.opacity, 5, 100, 100),
      rotate: num(l.rotate, -180, 180, 0), radius: num(l.radius, 0, 50, 0), hideMobile: l.hideMobile === "yes" ? "yes" : "no",
    };
  });
}

const LAYER_CSS = `body{position:relative;overflow-x:clip}
.cms-layer-root{position:absolute;left:0;top:0;width:100%;height:0;z-index:60;pointer-events:none}
.cms-layer{position:absolute;pointer-events:auto;line-height:0;transform-origin:50% 50%}.cms-layer img{display:block;width:100%;height:auto;max-width:none;border:0}
@media(max-width:640px){.cms-layer.hm{display:none}}`;

/** the layers markup for one page. edit = editor preview (wrapper + handles are added by LAYER_JS). */
function layersHtml(layers, { page = "all", edit = false, url, esc } = {}) {
  const out = (layers || []).map((l, i) => {
    if (!l.src || !(l.page === "all" || page === "all" || l.page === page)) return "";
    const style = `left:${l.x}%;top:${l.y}px;width:${l.w}%;${l.rotate ? `transform:rotate(${l.rotate}deg);` : ""}`;
    const img = `<img src="${url(l.src)}" alt="${esc(l.alt)}" loading="lazy" style="opacity:${l.opacity / 100};${l.radius ? `border-radius:${l.radius}px` : ""}"${edit ? ` data-img="layers.${i}.src" draggable="false"` : ""}>`;
    const cls = `cms-layer${l.hideMobile === "yes" ? " hm" : ""}`;
    if (edit) return `<div class="${cls}" data-layer="${i}" data-list="layers" data-mode="free" style="${style}">${img}</div>`;
    const link = linkOk(l.link);
    return `<div class="${cls}" style="${style}">${link ? `<a href="${esc(link)}" target="_blank" rel="noopener">${img}</a>` : img}</div>`;
  }).join("");
  return out ? `<div class="cms-layer-root">${out}</div>` : "";
}

/** editor-only styles: selection frame + handles */
const LAYER_EDIT_CSS = `.cms-layer[data-layer],.cms-fl{cursor:move;outline:1px dashed rgba(37,99,235,.0)}
.cms-layer[data-layer]:hover,.cms-fl:hover{outline:1px dashed rgba(37,99,235,.7)}
.cms-layer.cms-sel,.cms-fl.cms-sel{outline:2px solid #2563eb!important;outline-offset:0}
.cms-fl{display:inline-block;position:relative;max-width:100%;line-height:0}.cms-fl img{width:100%!important}
.cms-hd{position:absolute;width:14px;height:14px;background:#fff;border:2px solid #2563eb;border-radius:50%;z-index:5;display:none;box-sizing:border-box;touch-action:none}
.cms-sel>.cms-hd{display:block}
.cms-hd.se{right:-8px;bottom:-8px;cursor:nwse-resize}.cms-hd.e{right:-8px;top:calc(50% - 7px);cursor:ew-resize;border-radius:4px;height:22px;top:calc(50% - 11px)}
.cms-hd.rot{left:calc(50% - 7px);top:-30px;cursor:grab;background:#2563eb}
.cms-hd.rot::after{content:"";position:absolute;left:4px;top:12px;width:2px;height:16px;background:#2563eb}
.cms-badge{position:absolute;left:0;top:-26px;background:#1e293b;color:#fff;font:600 11px/1 Arial,sans-serif;padding:5px 7px;border-radius:6px;white-space:nowrap;z-index:6;display:none;pointer-events:none}
.cms-sel>.cms-badge.on{display:block}
.cms-dropline{position:absolute;left:0;width:100%;height:0;border-top:3px solid #2563eb;z-index:2147483000;pointer-events:none;display:none}`;

const LAYER_JS = `(function(){
var sel=null,drag=null,drop=null;
function post(o){parent.postMessage({cmsLayer:o},'*')}
function all(){return document.querySelectorAll('[data-layer]')}
function pathOf(el){return el.getAttribute('data-list')+'.'+el.getAttribute('data-layer')+'.src'}
function addHandles(el){if(el.querySelector(':scope>.cms-hd'))return;var free=el.getAttribute('data-mode')==='free';
 var h=[['se','resize'],['e','resize']].concat(free?[['rot','rotate']]:[]);
 h.forEach(function(x){var d=document.createElement('i');d.className='cms-hd '+x[0];d.setAttribute('data-cms-ui','1');d.setAttribute('data-act',x[1]);el.appendChild(d)});
 var b=document.createElement('span');b.className='cms-badge';b.setAttribute('data-cms-ui','1');el.appendChild(b)}
function select(el){if(sel&&sel!==el)sel.classList.remove('cms-sel');sel=el;if(el){el.classList.add('cms-sel');addHandles(el)}}
function wrapFlow(){document.querySelectorAll('img[data-layer-flow]').forEach(function(im){if(im.parentNode.classList&&im.parentNode.classList.contains('cms-fl'))return;
 var w=document.createElement('span');w.className='cms-fl';w.setAttribute('data-layer',im.getAttribute('data-layer-flow'));w.setAttribute('data-list','images');w.setAttribute('data-mode','flow');
 w.style.width=im.getAttribute('data-w')+'%';im.parentNode.insertBefore(w,im);w.appendChild(im);im.removeAttribute('style');im.style.cssText='display:block;width:100%;height:auto;border:0;opacity:'+im.getAttribute('data-o')+';border-radius:'+im.getAttribute('data-r')+'px'})}
wrapFlow();
function root(el){return el.getAttribute('data-mode')==='free'?{w:document.documentElement.clientWidth,left:0}:(function(){var r=el.parentNode.getBoundingClientRect();return{w:r.width,left:r.left}})()}
function badge(el,t){var b=el.querySelector(':scope>.cms-badge');if(b){b.textContent=t;b.classList.add('on')}}
function unbadge(el){var b=el.querySelector(':scope>.cms-badge');if(b)b.classList.remove('on')}
function rows(){return Array.prototype.slice.call(document.querySelectorAll('[data-cms-row]'))}
function dropLine(){var d=document.querySelector('.cms-dropline');if(!d){d=document.createElement('div');d.className='cms-dropline';d.setAttribute('data-cms-ui','1');document.body.appendChild(d)}return d}
document.addEventListener('mousedown',function(e){
 var hd=e.target.closest&&e.target.closest('.cms-hd'),el=e.target.closest&&e.target.closest('[data-layer]');
 if(!el){if(sel){sel.classList.remove('cms-sel');sel=null}return}
 if(e.button!==0)return;e.preventDefault();e.stopPropagation();select(el);
 var free=el.getAttribute('data-mode')==='free',r=el.getBoundingClientRect(),cs=root(el);
 drag={el:el,act:hd?hd.getAttribute('data-act'):'move',free:free,x0:e.clientX,y0:e.clientY,rect:r,root:cs,
  left:parseFloat(el.style.left)||0,top:parseFloat(el.style.top)||0,w:free?parseFloat(el.style.width)||30:parseFloat(el.style.width)||100,rot:0,moved:false,patch:{},
  cx:r.left+r.width/2,cy:r.top+r.height/2,rowsY:rows().map(function(x){var b=x.getBoundingClientRect();return b.top+window.scrollY+b.height/2}),
  rowEdges:rows().map(function(x){var b=x.getBoundingClientRect();return b.top+window.scrollY})};
 var m=/rotate\\((-?[\\d.]+)deg\\)/.exec(el.style.transform||'');drag.rot=m?parseFloat(m[1]):0;
 post({select:pathOf(el)})},true);
document.addEventListener('mousemove',function(e){if(!drag)return;var d=drag,el=d.el,dx=e.clientX-d.x0,dy=e.clientY-d.y0;
 if(!d.moved&&Math.abs(dx)+Math.abs(dy)<3)return;d.moved=true;
 if(d.act==='resize'){var w=d.free?d.w+dx/d.root.w*100:(d.rect.width+dx)/d.root.w*100;w=Math.max(d.free?3:10,Math.min(100,w));w=Math.round(w*2)/2;el.style.width=w+'%';d.patch=d.free?{w:w}:{width:Math.round(w)};badge(el,Math.round(w)+'% wide');return}
 if(d.act==='rotate'){var a=Math.atan2(e.clientY-d.cy,e.clientX-d.cx)*180/Math.PI+90;a=Math.round(a);if(a>180)a-=360;if(Math.abs(a)<4)a=0;if(Math.abs(Math.abs(a)-90)<4)a=a<0?-90:90;el.style.transform='rotate('+a+'deg)';d.patch={rotate:a};badge(el,a+'°');return}
 if(d.free){var x=d.left+dx/d.root.w*100,y=d.top+dy;x=Math.round(Math.max(-20,Math.min(100,x))*2)/2;y=Math.round(Math.max(0,y)/5)*5;el.style.left=x+'%';el.style.top=y+'px';d.patch={x:x,y:y};badge(el,Math.round(x)+'% · '+y+'px');return}
 var cr=el.parentNode.getBoundingClientRect(),fx=(e.clientX-cr.left)/cr.width,al=fx<.34?'left':fx>.66?'right':'center';
 el.parentNode.style.textAlign=al;el.parentNode.setAttribute('align',al);
 var py=e.clientY+window.scrollY,k=0;for(var i=0;i<d.rowsY.length;i++)if(py>d.rowsY[i])k=i+1;
 var n=d.rowsY.length,pos=k<=0?'top':k>=n?'bottom':String(Math.min(k,6));var ly=k<=0?d.rowEdges[0]:k>=n?(d.rowEdges[n-1]+rows()[n-1].getBoundingClientRect().height):d.rowEdges[k];
 var dl=dropLine();dl.style.display='block';dl.style.top=ly+'px';
 d.patch={align:al,position:pos};badge(el,al+' · '+(pos==='top'?'top':pos==='bottom'?'bottom':'after section '+pos))},true);
document.addEventListener('mouseup',function(){if(!drag)return;var d=drag;drag=null;var dl=document.querySelector('.cms-dropline');if(dl)dl.style.display='none';unbadge(d.el);
 if(d.moved&&Object.keys(d.patch).length)post({list:d.el.getAttribute('data-list'),index:+d.el.getAttribute('data-layer'),patch:d.patch})},true);
document.addEventListener('keydown',function(e){if(!sel||sel.getAttribute('data-mode')!=='free'||/INPUT|TEXTAREA/.test((e.target||{}).tagName||''))return;
 var k=e.key,s=e.shiftKey?10:1,dx=0,dy=0;if(k==='ArrowLeft')dx=-s;else if(k==='ArrowRight')dx=s;else if(k==='ArrowUp')dy=-s;else if(k==='ArrowDown')dy=s;else return;e.preventDefault();
 var x=Math.max(-20,Math.min(100,(parseFloat(sel.style.left)||0)+dx*.5)),y=Math.max(0,(parseFloat(sel.style.top)||0)+dy*5);sel.style.left=x+'%';sel.style.top=y+'px';
 clearTimeout(window.__lt);window.__lt=setTimeout(function(){post({list:'layers',index:+sel.getAttribute('data-layer'),patch:{x:x,y:y}})},350)});
window.addEventListener('message',function(e){var d=e.data;if(!d||d.cmsHighlight===undefined)return;var m=/^(layers|images)\\.(\\d+)\\./.exec(d.cmsHighlight||'');
 if(!m){if(sel){sel.classList.remove('cms-sel');sel=null}return}
 var el=document.querySelector('[data-layer="'+m[2]+'"][data-list="'+m[1]+'"]');if(el)select(el)});
})();`;

module.exports = { SITE_LAYER_FIELDS, SITE_LAYER_DEFAULTS, SITE_LAYER_MAX, cleanLayers, layersHtml, LAYER_CSS, LAYER_EDIT_CSS, LAYER_JS, num };
