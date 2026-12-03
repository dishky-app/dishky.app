/**
 * listTools — the in-canvas "add / duplicate / move / delete" controls and click-to-change-image used by both the website and
 * the e-mail editors. LIST_JS runs inside the preview iframe (edit mode only):
 *   • every repeated element (a dish, a review, an opening-hours row …) gets a small toolbar on hover (Up, Down, Copy, Delete)
 *     and a dashed "+ Add another …" button after the last one → posts {cmsList:{list,index,action}} to the editor
 *   • every picture carries data-img="<content path>" (read from the #cmsimg=<path> marker the renderer puts on image URLs)
 *     so clicking it selects the image field (posts {cmsSelect:path}).
 * listMap() builds the {list path → {label,max}} table the script needs from the editor schema.
 */
const sing = (s) => String(s || "item").toLowerCase().replace(/ies$/, "y").replace(/(ss|sh|ch|x)es$/, "$1").replace(/([^s])s$/, "$1");

function listMap(schema, sectioned) {
  const out = {};
  const walk = (fields, base) => {
    for (const f of fields || []) {
      if (f.type !== "list") continue;
      const p = base ? `${base}.${f.key}` : f.key;
      out[p.replace(/\.\d+/g, ".*")] = { label: f.itemName || sing(f.label), max: f.max || 10 };
      walk(f.items, `${p}.*`);
    }
  };
  if (sectioned) for (const s of schema) walk(s.fields, s.key); else walk(schema, "");
  return out;
}

const LIST_JS = `(function(){
var LISTS=window.__CMS_LISTS||{};
function norm(p){return p.replace(/\\.\\d+/g,'.*')}
function tagImages(){
  document.querySelectorAll('img').forEach(function(i){var m=/#cmsimg=([\\w.]+)/.exec(i.getAttribute('src')||'');if(m)i.setAttribute('data-img',m[1])});
  document.querySelectorAll('[style*="cmsimg="]').forEach(function(n){var m=/#cmsimg=([\\w.]+)/.exec(n.getAttribute('style')||'');if(m&&!n.hasAttribute('data-img'))n.setAttribute('data-img',m[1])});
}
function lca(els){var n=els[0];if(els.length===1)return n;while(n&&!els.every(function(e){return n.contains(e)}))n=n.parentElement;return n}
function build(){
  tagImages();
  var groups={};
  document.querySelectorAll('[data-f],[data-img]').forEach(function(n){
    var p=n.getAttribute('data-f')||n.getAttribute('data-img');if(!p||n.closest('.cms-lt,.cms-addbtn'))return;var a=p.split('.');
    for(var k=1;k<a.length-1;k++){if(/^\\d+$/.test(a[k])){var list=a.slice(0,k).join('.'),idx=+a[k],key=list+'|'+idx;(groups[key]=groups[key]||{list:list,idx:idx,els:[]}).els.push(n)}}
  });
  var byList={};
  Object.keys(groups).forEach(function(k){var g=groups[k];var el=lca(g.els);if(!el||el===document.body||el===document.documentElement)return;if(el.hasAttribute('data-f')||el.tagName==='IMG')el=el.parentElement;if(!el||el===document.body)return;g.el=el;(byList[g.list]=byList[g.list]||[]).push(g)});
  Object.keys(byList).forEach(function(list){
    var gs=byList[list].sort(function(a,b){return a.idx-b.idx});
    // skip lists whose item containers overlap (items of one list sharing one element)
    var uniq=gs.every(function(g,i){return gs.every(function(h,j){return i===j||g.el!==h.el})});if(!uniq)return;
    var info=LISTS[norm(list)]||{label:'item',max:10};
    gs.forEach(function(g){
      var el=g.el;if(getComputedStyle(el).position==='static')el.style.position='relative';
      el.classList.add('cms-li');
      var bar=document.createElement('div');bar.className='cms-lt';bar.setAttribute('data-cms-ui','1');
      var tag=document.createElement('span');tag.textContent=info.label+' '+(g.idx+1);bar.appendChild(tag);
      [['up','Up','Move earlier'],['down','Down','Move later'],['duplicate','Copy','Duplicate'],['delete','Delete','Delete']].forEach(function(b){
        var x=document.createElement('button');x.type='button';x.textContent=b[1];x.title=b[2]+' '+info.label;if(b[0]==='delete')x.className='del';
        if((b[0]==='up'&&g.idx===0)||(b[0]==='down'&&g.idx===gs.length-1)||(b[0]==='duplicate'&&gs.length>=info.max))x.disabled=true;
        x.addEventListener('click',function(e){e.preventDefault();e.stopPropagation();parent.postMessage({cmsList:{list:list,index:g.idx,action:b[0]}},'*')},true);
        bar.appendChild(x)});
      el.appendChild(bar);
    });
    if(gs.length<info.max){
      var last=gs[gs.length-1],el=last.el,btn=document.createElement('button');btn.type='button';btn.className='cms-addbtn-b';btn.textContent='+ Add another '+info.label;
      btn.addEventListener('click',function(e){e.preventDefault();e.stopPropagation();parent.postMessage({cmsList:{list:list,index:last.idx,action:'add'}},'*')},true);
      var wrap;if(el.tagName==='TR'){wrap=document.createElement('tr');var td=document.createElement('td');td.colSpan=9;td.appendChild(btn);wrap.appendChild(td);wrap.className='cms-addbtn'}else{wrap=document.createElement('div');wrap.className='cms-addbtn';wrap.appendChild(btn)}
      wrap.setAttribute('data-cms-ui','1');el.parentNode.insertBefore(wrap,el.nextSibling);
    }
  });
  document.addEventListener('mouseover',function(e){var li=e.target.closest&&e.target.closest('.cms-li');document.querySelectorAll('.cms-li-hot').forEach(function(n){if(n!==li)n.classList.remove('cms-li-hot')});if(li)li.classList.add('cms-li-hot')});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',build);else build();
})();`;

const LIST_CSS = `.cms-lt{display:none;position:absolute;top:-34px;right:0;z-index:60;gap:3px;align-items:center;background:#111827;color:#fff;border-radius:10px;padding:3px 4px 3px 9px;font:600 11px/1 system-ui,sans-serif;box-shadow:0 6px 18px rgba(0,0,0,.35);cursor:default;letter-spacing:0;text-transform:none;-webkit-text-stroke:0}
.cms-li-hot>.cms-lt{display:flex}.cms-li-hot{outline:2px dashed #6366f1;outline-offset:3px}
.cms-lt span{margin-right:4px;opacity:.75;white-space:nowrap}.cms-lt button{all:unset;cursor:pointer;min-width:24px;height:24px;padding:0 7px;border-radius:7px;display:grid;place-items:center;font:600 11px system-ui,sans-serif;color:#fff}.cms-lt button:hover{background:#374151}.cms-lt button.del:hover{background:#dc2626}.cms-lt button:disabled{opacity:.3;cursor:not-allowed}
.cms-addbtn{grid-column:1/-1;flex-basis:100%;width:100%;text-align:center;margin:10px 0;display:block}
.cms-addbtn-b{all:unset;box-sizing:border-box;cursor:pointer;display:inline-block;padding:10px 22px;border:2px dashed #6366f1;color:#4f46e5!important;background:rgba(99,102,241,.07)!important;border-radius:12px;font:700 13px system-ui,sans-serif!important;letter-spacing:0!important;text-transform:none!important;transition:background .15s}.cms-addbtn-b:hover{background:rgba(99,102,241,.16)!important}
[data-img]{cursor:pointer}[data-img]:hover{outline:2px solid #a5b4fc;outline-offset:-2px}.cms-sel[data-img]{outline:3px solid #6366f1!important;outline-offset:-3px}
.cms-ph{display:inline-grid;place-items:center;width:100%;height:100%;cursor:pointer}.lg-add{font:700 11px system-ui,sans-serif;border:2px dashed #6366f1;color:#4f46e5;border-radius:8px;padding:3px 8px;font-style:normal;white-space:nowrap}`;

module.exports = { LIST_JS, LIST_CSS, listMap, sing };
