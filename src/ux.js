/* ================= UX — drag & drop everywhere, folders, paste, internal drags, context menu, keyboard, HD redraws ================= */
const DT_EV='application/x-omega-ev';
/* --- files: folders are walked recursively; exact duplicates already in the case are not added twice --- */
function dtEntries(dt){try{return [...(dt.items||[])].filter(i=>i.kind==='file').map(i=>i.webkitGetAsEntry&&i.webkitGetAsEntry()).filter(Boolean)}catch(e){return []}}
async function entriesToFiles(entries,fallback){if(!entries.length||!entries.some(e=>e.isDirectory))return [...(fallback||[])];const out=[];
  const walk=async en=>{if(out.length>=5000)return;if(en.isFile){if(/^\.(ds_store|_)|^thumbs\.db$|^desktop\.ini$/i.test(en.name))return;try{out.push(await new Promise((res,rej)=>en.file(res,rej)))}catch(e){}}
    else if(en.isDirectory){const rd=en.createReader();let b;do{b=await new Promise((res,rej)=>rd.readEntries(res,rej)).catch(()=>[]);for(const c of b)await walk(c)}while(b.length&&out.length<5000)}};
  for(const en of entries)await walk(en);if(out.length>=5000)toast(t('dd.cap',{n:5000}));return out}
function splitDup(files){const fresh=[],dup=[];for(const f of files){const ex=S.evidence.find(e=>e.name===f.name&&e.size===f.size&&(!e.file||!e.file.lastModified||e.file.lastModified===f.lastModified));if(ex)dup.push(ex.id);else fresh.push(f)}return {fresh,dup}}
{const _af=addFiles;addFiles=function(list,meta){if(meta)return _af(list,meta);const {fresh,dup}=splitDup(Array.from(list||[]));if(dup.length)toast(t('dd.dup',{n:dup.length}));if(!fresh.length)return Promise.resolve();return _af(fresh,meta)}}
function routeIds(id,ids){if(!ids.length)return;let w=WM.wins[id];if(!w)w=openApp(id);if(DROP_TO[id])DROP_TO[id](w,ids);else if(['inspector'].includes(id))w.arg=ids[0];focusWin(id);renderWin(id)}
dropOnWindow=async function(id,files){const fl=Array.from(files);if(id==='vault'&&fl.length===1){vaultOpen({file:fl[0],handle:null});return}
  if(id==='cases'&&fl.length===1&&detectType(new Uint8Array(await fl[0].slice(0,64).arrayBuffer()),fl[0].name).fmt==='bin'){importBackup({file:fl[0],handle:null});return}
  if(id==='search'&&fl.every(f=>/\.(txt|csv|md5|sha1|sha256|hash|lst)$/i.test(f.name))&&WM.wins.search&&WM.wins.search.tab==='hash'){const tx=(await Promise.all(fl.map(f=>f.text()))).join('\n');const L=parseHashList(tx,'bad',fl[0].name);const have=new Set(S.hashset.map(x=>x.h));S.hashset.push(...L.filter(x=>!have.has(x.h)));logC('c.hashset','',fl[0].name+' · '+L.length);saveCase();BUS.emit('intel');toast(t('se.himported',{n:L.length}));return}
  const {fresh,dup}=splitDup(fl);if(dup.length)toast(t('dd.dup',{n:dup.length}));const before=new Set(S.evidence.map(e=>e.id));const p=fresh.length?addFiles(fresh):Promise.resolve();await new Promise(r=>setTimeout(r,60));
  const ids=[...S.evidence.filter(e=>!before.has(e.id)).map(e=>e.id),...dup];if(!ids.length)return;if(!WM.wins[id])openApp(id);const w=WM.wins[id];if(w&&DROP_TO[id]){DROP_TO[id](w,ids);focusWin(id)}await p;if(WM.wins[id])renderWin(id)};
/* --- where a drag points to: a window, a taskbar button, a tool in the menu, or the case (desktop) --- */
function dropTarget(e){const el=document.elementFromPoint(e.clientX,e.clientY);if(!el||!el.closest)return {kind:'case'};
  const tk=el.closest('[data-task]');if(tk)return {kind:'app',id:tk.dataset.task,el:tk};
  const sa=el.closest('#start .sapp[data-open]');if(sa)return {kind:'app',id:sa.dataset.open,el:sa,open:true};
  if(el.closest('#startbtn'))return {kind:'menu',el:$('#startbtn')};if(el.closest('#spotbtn'))return {kind:'spot',el:$('#spotbtn')};
  const w=el.closest('.win');if(w&&!w.classList.contains('hide')&&w.dataset.app)return {kind:'app',id:w.dataset.app,el:w};return {kind:'case'}}
function dragKind(e){const T=Array.from((e.dataTransfer&&e.dataTransfer.types)||[]);if(T.includes(DT_EV))return 'ev';if(T.includes('Files'))return 'files';if(!UXS.inner&&(T.includes('text/uri-list')||T.includes('text/plain')))return 'text';return null}
const UXS={inner:false,hot:null,dc:0,menuTimer:null};
function bindDrops(){const drop=$('#drop');
  const clear=()=>{if(UXS.hot){UXS.hot.classList.remove('dropping');UXS.hot=null}};
  addEventListener('dragenter',e=>{const k=dragKind(e);if(!k)return;UXS.dc++;drop.classList.add('on');drop.dataset.k=k});
  addEventListener('dragleave',()=>{UXS.dc=Math.max(0,UXS.dc-1);if(!UXS.dc){drop.classList.remove('on');clear()}});
  addEventListener('dragover',e=>{const k=dragKind(e);if(!k)return;e.preventDefault();e.dataTransfer.dropEffect=k==='ev'?'link':'copy';drop.style.pointerEvents='none';const d=dropTarget(e);drop.style.pointerEvents='';
    if(d.kind==='menu'){clearTimeout(UXS.menuTimer);if(!$('#start').classList.contains('on'))UXS.menuTimer=setTimeout(()=>{if(!$('#start').classList.contains('on'))toggleStart()},450)}
    const el=d.el||null;if(el!==UXS.hot){clear();UXS.hot=el;el&&el.classList.add('dropping')}
    $('#droplbl').textContent=d.kind==='app'?(k==='text'?t('dd.text',{a:t('app.'+d.id)}):k==='ev'?t('dd.route',{a:t('app.'+d.id)}):dropLabel(d.id)):d.kind==='menu'?t('dd.menu'):d.kind==='spot'?t('dd.spot'):k==='ev'?t('dd.already'):k==='text'?t('dd.texttarget'):t('dz.case',{n:caseName(curCase())})});
  addEventListener('drop',async e=>{const k=dragKind(e);UXS.inner=false;if(!k)return;e.preventDefault();UXS.dc=0;drop.classList.remove('on');clearTimeout(UXS.menuTimer);drop.style.pointerEvents='none';const d=dropTarget(e);drop.style.pointerEvents='';clear();
    const dt=e.dataTransfer;
    if(k==='ev'){let ids=[];try{ids=JSON.parse(dt.getData(DT_EV)).filter(getEv)}catch(x){}if(d.kind==='app'){if(d.open)closeStart();routeIds(d.id,ids)}else if(d.kind==='spot'){const ev=getEv(ids[0]);ev&&openSpot(ev.name)}else toast(t('dd.already'));return}
    if(k==='text'){const v=(dt.getData('text/uri-list')||dt.getData('text/plain')||'').split(/\r?\n/).map(s=>s.trim()).filter(s=>s&&!s.startsWith('#'));if(!v.length)return;
      if(d.kind==='spot'||d.kind==='app'&&d.id==='search'){openSpot(v[0]);return}let n=0;for(const x of v.slice(0,200)){if(addTarget(null,x,true))n++}if(n){BUS.emit('targets');toast(t('dd.targets',{n}));if(!WM.wins.targets)openApp('targets')}else openSpot(v[0]);return}
    const entries=dtEntries(dt);const files=await entriesToFiles(entries,dt.files);if(!files.length)return;if(entries.some(x=>x.isDirectory))toast(t('dd.folder',{n:files.length}));
    if(d.kind==='app'){if(d.open){closeStart()}dropOnWindow(d.id,files)}else addFiles(files)});
  /* paste files (screenshots, copied files) — into the focused tool, or the case */
  addEventListener('paste',e=>{const a=document.activeElement;if(a&&(/^(INPUT|TEXTAREA)$/.test(a.tagName)||a.isContentEditable))return;const fl=[...((e.clipboardData&&e.clipboardData.files)||[])];if(!fl.length)return;e.preventDefault();
    const named=fl.map((f,i)=>f.name&&f.name!=='image.png'?f:new File([f],'colado-'+new Date().toISOString().replace(/[:.]/g,'-')+(i?'-'+i:'')+'.'+((f.type.split('/')[1]||'bin').replace('jpeg','jpg')),{type:f.type,lastModified:Date.now()}));
    const id=WM.focus&&WM.wins[WM.focus]&&!WM.wins[WM.focus].min?WM.focus:null;toast(t('dd.pasted',{n:named.length}));if(id&&id!=='overview')dropOnWindow(id,named);else addFiles(named)})}
/* --- internal drags: any evidence row, link or card can be dragged onto a tool --- */
const DRAG_SEL='tr[data-arg],a[data-arg][data-open],button.lnk[data-xopen],.catcard[data-arg],.spr[data-evid]';
function evIdOf(el){if(!el)return null;if(el.dataset.arg&&getEv(el.dataset.arg))return el.dataset.arg;if(el.dataset.evid&&getEv(el.dataset.evid))return el.dataset.evid;if(el.dataset.xopen){try{const r=JSON.parse(el.dataset.xopen);if(r.k==='ev'&&getEv(r.id))return r.id}catch(e){}}return null}
new MutationObserver(()=>{for(const el of document.querySelectorAll(DRAG_SEL+':not([data-dg])')){el.dataset.dg='1';if(evIdOf(el)){el.draggable=true;el.classList.add('dragev')}}
  for(const el of document.querySelectorAll('tr.click:not([tabindex]),tr[data-open]:not([tabindex]),.catcard:not([tabindex])')){el.tabIndex=0;el.setAttribute('role','button')}}).observe(document.body,{childList:true,subtree:true});
document.addEventListener('dragstart',e=>{const el=e.target.closest&&e.target.closest('.dragev');if(!el)return;const id=evIdOf(el);if(!id)return;UXS.inner=true;e.dataTransfer.setData(DT_EV,JSON.stringify([id]));e.dataTransfer.setData('text/plain',getEv(id).name);e.dataTransfer.effectAllowed='copyLink'});
document.addEventListener('dragend',()=>{UXS.inner=false;UXS.dc=0;$('#drop').classList.remove('on');if(UXS.hot){UXS.hot.classList.remove('dropping');UXS.hot=null}});
/* --- context menu: right-click, long-press on touch, or the Menu key / Shift+F10 --- */
function ctxItems(ev){const k=(ev.det||{}).kind;const it=[['inspector',t('app.inspector'),()=>openApp('inspector',ev.id)]];
  if(k==='image'||k==='video')it.push(['lens',t('app.lens'),()=>{const w=openApp('lens',ev.id);w.t=0}]);
  const lab={image:'imagelab',audio:'audiolab',video:'videolab'}[k];if(lab)it.push([lab,t('app.'+lab),()=>routeIds(lab,[ev.id])]);
  it.push(['layers',t('app.layers'),()=>routeIds('layers',[ev.id])],['compare',t('ctx.compare'),()=>routeIds('compare',[ev.id])],['hex',t('app.hex'),()=>routeIds('hex',[ev.id])],['timeline',t('app.timeline'),()=>openApp('timeline','ev:'+ev.id)]);
  if(ev.R&&ev.R.locs&&ev.R.locs.length)it.push(['map',t('app.map'),()=>openApp('map')]);
  it.push(null,['star','★ '+t('tg2.tag'),()=>{if(addTag({kind:'ev',ref:ev.id,evId:ev.id,evName:ev.name,label:ev.name,cat:'key'}))toast(t('tg2.tagged'));else toast(t('sp.already'))}],['xref',t('xr.related'),()=>{const w=openApp('inspector',ev.id);w.tab='xref';renderWin('inspector')}],['search',t('sp.open2'),()=>openSpot(ev.name)],
    ['copy',t('ctx.sha'),()=>ev.hashes&&copyText(ev.hashes.sha256)]);return it}
function openCtx(ev,x,y){closeCtx();const m=document.createElement('div');m.id='ctx';m.setAttribute('role','menu');const items=ctxItems(ev);
  m.innerHTML=`<div class="ctxh">${esc(ev.name)}</div>`+items.map((i,n)=>i?`<button role="menuitem" data-ci="${n}">${icon(i[0]==='star'?'mark':i[0])}<span>${esc(i[1])}</span></button>`:'<hr>').join('');document.body.appendChild(m);
  const r=m.getBoundingClientRect();m.style.left=Math.max(4,Math.min(innerWidth-r.width-4,x))+'px';m.style.top=Math.max(4,Math.min(innerHeight-r.height-4,y))+'px';
  $$('[data-ci]',m).forEach(b=>b.onclick=()=>{closeCtx();try{items[+b.dataset.ci][2]()}catch(e){console.error(e)}});const f=$('[data-ci]',m);f&&f.focus();
  m.onkeydown=e=>{const B=$$('[data-ci]',m);const i=B.indexOf(document.activeElement);if(e.key==='ArrowDown'){e.preventDefault();B[(i+1)%B.length].focus()}else if(e.key==='ArrowUp'){e.preventDefault();B[(i-1+B.length)%B.length].focus()}else if(e.key==='Home'){e.preventDefault();B[0].focus()}else if(e.key==='End'){e.preventDefault();B[B.length-1].focus()}}}
function closeCtx(){const m=$('#ctx');if(m)m.remove()}
document.addEventListener('contextmenu',e=>{const el=e.target.closest&&e.target.closest('[data-arg],[data-xopen],[data-evid]');const id=evIdOf(el);if(!id)return;e.preventDefault();openCtx(getEv(id),e.clientX,e.clientY)});
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#ctx'))closeCtx();if(e.pointerType!=='touch')return;const el=e.target.closest&&e.target.closest('[data-arg],[data-xopen],[data-evid]');const id=evIdOf(el);if(!id)return;
  const sx=e.clientX,sy=e.clientY;let done=false;const tm=setTimeout(()=>{done=true;openCtx(getEv(id),sx,sy);if(navigator.vibrate)try{navigator.vibrate(12)}catch(x){}},560);
  const cancel=ev=>{if(ev.type==='pointermove'&&Math.hypot(ev.clientX-sx,ev.clientY-sy)<10)return;clearTimeout(tm);off()};const off=()=>{removeEventListener('pointermove',cancel,true);removeEventListener('pointerup',up,true);removeEventListener('pointercancel',cancel,true)};
  const up=ev=>{clearTimeout(tm);off();if(done){const kill=c=>{c.preventDefault();c.stopPropagation();removeEventListener('click',kill,true)};addEventListener('click',kill,true);setTimeout(()=>removeEventListener('click',kill,true),400)}};
  addEventListener('pointermove',cancel,true);addEventListener('pointerup',up,true);addEventListener('pointercancel',cancel,true)},true);
/* --- keyboard --- */
addEventListener('keydown',e=>{
  if(e.key==='Escape'&&$('#ctx')){e.preventDefault();e.stopImmediatePropagation();closeCtx();return}
  const a=document.activeElement;const inField=a&&(/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)||a.isContentEditable);
  if((e.key==='ContextMenu'||e.shiftKey&&e.key==='F10')&&a){const id=evIdOf(a.closest&&a.closest('[data-arg],[data-xopen],[data-evid]'));if(id){e.preventDefault();const r=a.getBoundingClientRect();openCtx(getEv(id),r.left+12,r.bottom)}return}
  if((e.key==='Enter'||e.key===' ')&&!inField&&a&&a.matches&&a.matches('tr.click,tr[data-open],.catcard,[role=button]:not(button)')){e.preventDefault();a.click();return}
  if((e.ctrlKey||e.metaKey)&&e.shiftKey&&(e.key==='ArrowRight'||e.key==='ArrowLeft')&&!inField){const L=Object.values(WM.wins).filter(w=>!w.min).sort((x,y)=>(+x.el.style.zIndex||0)-(+y.el.style.zIndex||0));if(L.length<2)return;e.preventDefault();
    const ids=Object.keys(WM.wins).filter(id=>!WM.wins[id].min);const i=ids.indexOf(WM.focus);const n=ids[(i+(e.key==='ArrowRight'?1:ids.length-1))%ids.length];focusWin(n);const f=WM.wins[n].el.querySelector('.wc button,.wc input,.wc select,.wc [tabindex="0"]');f&&f.focus({preventScroll:true});return}
  if(e.key==='F6'&&!e.ctrlKey){e.preventDefault();const w=WM.wins[WM.focus];const inBar=a&&a.closest&&a.closest('#bar');if(inBar&&w){const f=w.el.querySelector('.wc button,.wc input,.wc select,.wc [tabindex="0"]');(f||w.el).focus()}else{const b=$('#startbtn');b&&b.focus()}return}
  /* start menu: arrow keys move between tools */
  if($('#start').classList.contains('on')&&['ArrowDown','ArrowUp','ArrowLeft','ArrowRight','Home','End'].includes(e.key)&&!(a&&a.id==='startq'&&(e.key==='ArrowLeft'||e.key==='ArrowRight'||e.key==='Home'||e.key==='End'))){
    const B=$$('#start .sapp');if(!B.length)return;e.preventDefault();let i=B.indexOf(a);if(i<0){B[0].focus();return}
    if(e.key==='Home'){B[0].focus();return}if(e.key==='End'){B[B.length-1].focus();return}
    const r=a.getBoundingClientRect();const cx=r.left+r.width/2,cy=r.top+r.height/2;let best=null,bd=1e9;
    for(const b of B){if(b===a)continue;const q=b.getBoundingClientRect();const qx=q.left+q.width/2,qy=q.top+q.height/2;const dx=qx-cx,dy=qy-cy;
      const ok=e.key==='ArrowDown'?dy>4:e.key==='ArrowUp'?dy<-4:e.key==='ArrowRight'?dx>4&&Math.abs(dy)<r.height:dx<-4&&Math.abs(dy)<r.height;if(!ok)continue;const d=e.key==='ArrowDown'||e.key==='ArrowUp'?Math.abs(dy)*3+Math.abs(dx):Math.abs(dx)+Math.abs(dy)*3;if(d<bd){bd=d;best=b}}
    if(best)best.focus();else if(e.key==='ArrowUp'){$('#startq').focus()}return}},true);
/* --- HD: redraw everything when the pixel ratio changes (window moved to another screen, browser zoom) or the theme changes --- */
(()=>{let mq=null;const rer=()=>{_CP=null;for(const id in WM.wins){try{renderWin(id)}catch(e){}}};const arm=()=>{try{mq&&mq.removeEventListener('change',on);mq=matchMedia(`(resolution: ${devicePixelRatio}dppx)`);mq.addEventListener('change',on)}catch(e){}};const on=()=>{arm();rer()};arm();
  let last=null;const _ad=applyDisplay;applyDisplay=function(){_ad();const k=document.documentElement.dataset.theme+'|'+document.documentElement.dataset.ui;if(last&&k!==last){_CP=null;setTimeout(rer,30)}last=k}})();
/* --- offline: a copy of this exact program, and an indicator --- */
function downloadOffline(){if(!SELF_HTML){toast(t('off.fail'));return}download('omega-offline-v'+APP_VERSION+'.html',SELF_HTML,'text/html');toast(t('off.saved'))}
function offPaint(){const b=$('#offbadge');if(!b)return;b.hidden=navigator.onLine!==false;b.title=t('off.badge')}
addEventListener('online',offPaint);addEventListener('offline',()=>{offPaint();toast(t('off.now'))});
if(location.protocol==='https:'){try{const l=document.createElement('link');l.rel='manifest';l.href='manifest.webmanifest';document.head.appendChild(l);const a=document.createElement('link');a.rel='apple-touch-icon';a.href='icon-192.png';document.head.appendChild(a)}catch(e){}}
if('serviceWorker' in navigator&&location.protocol==='https:'){addEventListener('load',()=>{navigator.serviceWorker.register('sw.js').catch(()=>{})})}
