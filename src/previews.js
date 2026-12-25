/* ================= PREVIEWS — v2.2: thumbnails for every file type, Quick Look, smart labels,
   visual file pickers in every tool, list export and preferences.
   Everything is drawn on this device; thumbnails are cached in the local database only.
   Faces are never enhanced or compared here — thumbnails can even be blurred (Settings → Previews). ================= */
const PVT={mem:new Map(),pend:new Map(),q:[],run:0,ac:null,idx:null};
const TH_COL={image:'#4f7fd8',video:'#c0504d',audio:'#8e5bb5',pdf:'#cf4b43',document:'#2f6fb5',text:'#5d6b78',archive:'#b8913f',other:'#7a7f86'};
function pvKind(ev){const d=ev&&ev.det||{};const k=d.kind||'other';if(k==='document'&&/mail|eml|msg|mbox/i.test((d.fmt||'')+ev.name))return 'mail';return k}
function pvExt(ev){const m=/\.([a-z0-9]{1,6})$/i.exec(ev.name||'');return (m?m[1]:(ev.det&&ev.det.fmt)||'?').toUpperCase().slice(0,5)}
function pvSet(k,d){const v=S.settings[k];return v===undefined?d:v}
function thKey(ev){return 'th2:'+((ev.hashes&&ev.hashes.sha256)||ev.id)}
async function thIndex(){if(PVT.idx)return PVT.idx;let L=null;try{L=await DB.get('kv','th2:idx')}catch(e){}PVT.idx=new Set(Array.isArray(L)?L:[]);return PVT.idx}
const thSaveIdx=debounce(()=>{PVT.idx&&DB.put('kv','th2:idx',[...PVT.idx].slice(-4000))},1500);
function thumbOf(ev){if(!ev||!ev.file)return Promise.resolve(null);const k=thKey(ev);if(PVT.mem.has(k))return Promise.resolve(PVT.mem.get(k));if(PVT.pend.has(k))return PVT.pend.get(k);
  const p=(async()=>{let u=null;if(ev.hashes){try{u=await DB.get('kv',k)}catch(e){}}
    if(!u){u=await thQueue(()=>thMake(ev));if(u&&ev.hashes){try{await DB.put('kv',k,u);(await thIndex()).add(k);thSaveIdx()}catch(e){}}}
    PVT.mem.set(k,u);PVT.pend.delete(k);return u})();PVT.pend.set(k,p);return p}
function thQueue(fn){return new Promise(res=>{PVT.q.push([fn,res]);thPump()})}
function thPump(){while(PVT.run<2&&PVT.q.length){const [fn,res]=PVT.q.shift();PVT.run++;let done=false;const fin=v=>{if(done)return;done=true;PVT.run--;res(v||null);thPump()};setTimeout(()=>fin(null),9000);Promise.resolve().then(fn).then(fin,()=>fin(null))}}
function thCanvas(){const c=document.createElement('canvas');c.width=240;c.height=180;return c}
function thCover(g,src,sw,sh){const r=Math.max(240/sw,180/sh),w=sw*r,h=sh*r;g.drawImage(src,(240-w)/2,(180-h)/2,w,h)}
function thBadge(g,txt,col,right){g.font='bold 15px system-ui,sans-serif';const w=g.measureText(txt).width+12;const x=right?240-w-6:6;g.fillStyle=col||'rgba(0,0,0,.72)';g.beginPath();g.roundRect?g.roundRect(x,152,w,22,5):g.rect(x,152,w,22);g.fill();g.fillStyle='#fff';g.fillText(txt,x+6,168)}
function thLoadImg(url){return new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=url})}
async function thMake(ev){const k=pvKind(ev),c=thCanvas(),g=c.getContext('2d');const col=TH_COL[k]||TH_COL[ev.det&&ev.det.kind]||TH_COL.other;
  try{
    if(k==='image'){let b=null;try{b=await createImageBitmap(ev.file)}catch(e){}if(b){g.fillStyle='#111';g.fillRect(0,0,240,180);thCover(g,b,b.width,b.height);ev._dims=[b.width,b.height];b.close&&b.close()}
      else if(ev.thumbURL){const i=await thLoadImg(ev.thumbURL);thCover(g,i,i.naturalWidth,i.naturalHeight)}else return thCard(ev,g,c,col);
      thBadge(g,pvExt(ev),'rgba(0,0,0,.6)',true);return c.toDataURL('image/jpeg',.8)}
    if(k==='video'){const v=document.createElement('video');v.muted=true;v.preload='auto';v.playsInline=true;v.src=evURL(ev);
      await new Promise((res,rej)=>{v.onloadedmetadata=res;v.onerror=rej;setTimeout(rej,6000)});const d=v.duration;ev._dur=isFinite(d)?d:ev._dur;
      v.currentTime=isFinite(d)&&d>0?Math.min(d*.1,3):0;await new Promise((res,rej)=>{v.onseeked=res;v.onerror=rej;setTimeout(res,4000)});
      g.fillStyle='#111';g.fillRect(0,0,240,180);if(v.videoWidth){thCover(g,v,v.videoWidth,v.videoHeight);ev._dims=[v.videoWidth,v.videoHeight]}
      g.fillStyle='rgba(0,0,0,.45)';g.beginPath();g.arc(120,90,22,0,7);g.fill();g.fillStyle='#fff';g.beginPath();g.moveTo(113,78);g.lineTo(133,90);g.lineTo(113,102);g.fill();
      if(isFinite(d))thBadge(g,fmtDur(Math.round(d)),'rgba(0,0,0,.7)',true);thBadge(g,pvExt(ev),col);v.removeAttribute('src');v.load();return c.toDataURL('image/jpeg',.8)}
    if(k==='audio'){const pk=await pvPeaks(ev,110);g.fillStyle='#1d1830';g.fillRect(0,0,240,180);g.fillStyle='#2a2342';g.fillRect(0,88,240,1);
      if(pk){const gr=g.createLinearGradient(0,30,0,150);gr.addColorStop(0,'#c9a2ff');gr.addColorStop(1,col);g.fillStyle=gr;pk.p.forEach((v,i)=>{const h=Math.max(1,v*110);g.fillRect(8+i*2,89-h/2,1.4,h)});ev._dur=pk.d;thBadge(g,fmtDur(Math.round(pk.d)),'rgba(0,0,0,.6)',true)}
      else{g.fillStyle=col;g.font='54px system-ui';g.fillText('♪',98,108)}thBadge(g,pvExt(ev),col);return c.toDataURL('image/jpeg',.82)}
    return thCard(ev,g,c,col)}catch(e){try{return thCard(ev,g,c,col)}catch(x){return null}}}
async function thCard(ev,g,c,col){let txt='';try{txt=(typeof textOf==='function'?textOf(ev):'')||''}catch(e){}
  if(!txt&&ev.size<4e6&&['text','document','mail','other'].includes(pvKind(ev))){try{const s=await ev.file.slice(0,6000).text();if(!/[\x00-\x08\x0e-\x1f]/.test(s.slice(0,400)))txt=s}catch(e){}}
  g.fillStyle='#e9e6df';g.fillRect(0,0,240,180);g.fillStyle='#fffdf8';g.fillRect(22,10,196,170);g.fillStyle=col;g.fillRect(22,10,196,5);
  if(txt){txt=txt.replace(/<[^>]{0,200}>/g,' ').replace(/\s+/g,' ').trim();g.fillStyle='#3a3a3a';g.font='9.5px system-ui,sans-serif';const words=txt.slice(0,700).split(' ');let line='',y=30;
    for(const w of words){const tst=line?line+' '+w:w;if(g.measureText(tst).width>180){g.fillText(line,30,y);y+=12;line=w;if(y>140)break}else line=tst}if(y<=140&&line)g.fillText(line,30,y)}
  else{g.fillStyle=col;g.globalAlpha=.18;for(let y=34;y<140;y+=13)g.fillRect(32,y,150-(y%39),5);g.globalAlpha=1;g.font='bold 34px system-ui';g.fillStyle=col;g.textAlign='center';g.fillText(pvExt(ev),120,108);g.textAlign='left'}
  thBadge(g,pvExt(ev),col);return c.toDataURL('image/jpeg',.82)}
/* audio peaks (shared by thumbnails and Quick Look) */
async function pvPeaks(ev,n){if(ev.size>80e6)return null;ev._pk=ev._pk||{};if(ev._pk[n])return ev._pk[n];try{PVT.ac=PVT.ac||new (window.OfflineAudioContext||window.webkitOfflineAudioContext)(1,1,22050);
  const buf=await PVT.ac.decodeAudioData(await ev.file.arrayBuffer());const d=buf.getChannelData(0),step=Math.max(1,Math.floor(d.length/n)),p=[];let mx=0;
  for(let i=0;i<n;i++){let m=0;for(let j=i*step,e=Math.min(d.length,j+step);j<e;j+=4){const a=Math.abs(d[j]);if(a>m)m=a}p.push(m);if(m>mx)mx=m}
  const r={p:p.map(v=>mx?v/mx:0),d:buf.duration};ev._pk[n]=r;return r}catch(e){return null}}
/* ---------- markup + lazy hydration ---------- */
function thumbHTML(ev,cls){if(!ev||!pvSet('thumbs',true))return '';return `<span class="thb ${cls||''}${thBlurred(ev)?' blur':''}" data-thumb="${esc(ev.id)}" style="--thc:${TH_COL[pvKind(ev)]||TH_COL.other}"><i>${esc(pvExt(ev))}</i></span>`}
function thBlurred(ev){return pvSet('thBlur','none')==='all'&&['image','video'].includes(pvKind(ev))}
const TH_IO='IntersectionObserver' in window?new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){TH_IO.unobserve(e.target);thFill(e.target)}}),{rootMargin:'120px'}):null;
function thFill(el){const ev=getEv(el.dataset.thumb);if(!ev)return;thumbOf(ev).then(u=>{if(!u||!el.isConnected||el.querySelector('img'))return;const i=document.createElement('img');i.alt='';i.decoding='async';i.src=u;el.appendChild(i);el.classList.add('ok')})}
function thScan(root){if(!root||!root.querySelectorAll)return;const L=root.matches&&root.matches('[data-thumb]')?[root]:[];L.push(...root.querySelectorAll('[data-thumb]:not([data-tho])'));
  for(const el of L){if(el.dataset.tho)continue;el.dataset.tho=1;TH_IO?TH_IO.observe(el):thFill(el)}
  if(pvSet('thumbs',true))root.querySelectorAll('.spr[data-evid][data-ty=ev]:not([data-tho]) .spic').forEach(sp=>{const b=sp.closest('.spr');b.dataset.tho=1;const ev=getEv(b.dataset.evid);if(ev){sp.innerHTML=thumbHTML(ev,'sp');sp.classList.add('spth');thScan(sp)}});
  if(pvSet('pvPickers',true))root.querySelectorAll('select:not([data-pvd])').forEach(pvDecorate)}
{const pend=new Set();let raf=0;new MutationObserver(ms=>{for(const m of ms)for(const n of m.addedNodes)if(n.nodeType===1)pend.add(n);if(!raf)raf=requestAnimationFrame(()=>{raf=0;const L=[...pend];pend.clear();L.forEach(n=>n.isConnected&&thScan(n))})}).observe(document.documentElement,{childList:true,subtree:true})}
/* ---------- visual pickers: any tool's file <select> gets a live thumbnail, 👁 and a picture grid ---------- */
function pvDecorate(sel){sel.dataset.pvd=1;if(sel.multiple||sel.closest('#ql,.pvpop'))return;const vals=[...sel.options].map(o=>o.value).filter(Boolean);if(!vals.length||!vals.every(v=>getEv(v)))return;
  const box=document.createElement('span');box.className='pvsel';sel.insertAdjacentElement('beforebegin',box);
  const draw=()=>{const ev=getEv(sel.value);box.innerHTML=(ev?thumbHTML(ev,'xs'):'')+`<button type="button" class="btn sm pvq" title="${esc(t('pv.ql'))}" aria-label="${esc(t('pv.ql'))}">${icon('eye')}</button><button type="button" class="btn sm pvg" title="${esc(t('pv.pick'))}" aria-label="${esc(t('pv.pick'))}">▦</button>`;
    $('.pvq',box).onclick=()=>sel.value&&quickLook(sel.value,vals);$('.pvg',box).onclick=e=>pvPick(sel,e.currentTarget);thScan(box)};
  draw();sel.addEventListener('change',draw)}
function pvPick(sel,anchor){$('.pvpop')&&$('.pvpop').remove();const vals=[...sel.options].map(o=>o.value).filter(Boolean);const p=document.createElement('div');p.className='pvpop';p.setAttribute('role','dialog');
  p.innerHTML=`<div class="row"><input class="in grow" placeholder="${esc(t('ui.filter'))}"><button class="btn sm" data-x>${icon('close')}</button></div><div class="pvgrid"></div>`;document.body.appendChild(p);
  const grid=$('.pvgrid',p),inp=$('input',p);const draw=()=>{const q=inp.value.toLowerCase();grid.innerHTML=vals.map(getEv).filter(e=>!q||e.name.toLowerCase().includes(q)).map(e=>`<button class="pvit${e.id===sel.value?' on':''}" data-v="${e.id}" title="${esc(e.name)}">${thumbHTML(e,'md')}<b>${esc(e.name)}</b><small>${esc(e.det?e.det.label:'')}</small></button>`).join('')||`<p class="muted small">${esc(t('ui.nores'))}</p>`;thScan(grid)};
  draw();inp.oninput=draw;$('[data-x]',p).onclick=()=>p.remove();grid.onclick=e=>{const b=e.target.closest('[data-v]');if(!b)return;sel.value=b.dataset.v;sel.dispatchEvent(new Event('change',{bubbles:true}));sel.dispatchEvent(new Event('input',{bubbles:true}));p.remove()};
  const r=anchor.getBoundingClientRect();const W=Math.min(460,innerWidth-12);p.style.width=W+'px';p.style.left=Math.max(6,Math.min(innerWidth-W-6,r.right-W))+'px';const top=r.bottom+6;p.style.top=(top+320>innerHeight?Math.max(6,r.top-326):top)+'px';
  setTimeout(()=>{const off=e=>{if(!p.contains(e.target)){p.remove();document.removeEventListener('pointerdown',off,true)}};document.addEventListener('pointerdown',off,true)},0);inp.focus()}
/* ---------- smart labels (detections shown everywhere, filterable) ---------- */
function autoLabels(ev){if(!ev)return [];return xc('al:'+ev.id,()=>{const L=[],R=ev.R||{},v=(S.vis||{})[ev.id],tr=(S.tr||{})[ev.id],lg=(S.lang||{})[ev.id];const add=(k,txt,cls)=>L.push({k,txt,cls:cls||''});
  if(S.tags.some(x=>x.kind==='ev'&&x.ref===ev.id))add('star','★ '+t('pv.l.star'),'gold');
  if((R.findings||[]).some(f=>f.sev==='high'))add('high','! '+t('pv.l.high'),'sev-high');
  if((ev.cross||[]).some(c=>c.key==='hash_dup'))add('dup','⧉ '+t('pv.l.dup'));
  let sn=0;try{sn=typeof evSensitive==='function'?evSensitive(ev).length:0}catch(e){}if(sn)add('sens','⚠ '+t('pv.l.sens')+' '+sn,'sev-med');
  if(v&&v.faces)add('faces','👤 '+v.faces);if(v&&v.scene&&v.scene.m&&v.scene.m.graphic)add('graphic','◩ '+t('pv.l.graphic'));
  if((R.locs||[]).length)add('gps','📍 GPS');
  if(tr&&tr.segs&&tr.segs.length){const n=new Set(tr.segs.map(s=>s.spk).filter(Boolean)).size;add('tr','🎙 '+t('pv.l.tr')+(n>1?' · '+n:''))}
  if((R.text||'').trim().length>40)add('text','¶ '+t('pv.l.text'));if(lg&&lg.lang)add('lang:'+lg.lang,'🌐 '+lg.lang.toUpperCase());
  const ct=(R.emails||[]).length+(R.phones||[]).length;if(ct)add('contacts','@ '+ct);if((R.urls||[]).length)add('links','🔗 '+R.urls.length);
  if((R.attach||[]).length)add('attach','📎 '+R.attach.length);const ch=S.evidence.filter(e=>e.parent===ev.id).length;if(ch)add('kids','↳ '+ch);
  if(ev.parent)add('derived','⤷ '+t('pv.l.derived'));return L})}
function labelsHTML(ev,max){if(!pvSet('smartLabels',true))return '';const L=autoLabels(ev);if(!L.length)return '';const m=max||6;return `<span class="albs">${L.slice(0,m).map(l=>`<span class="alb ${l.cls}">${esc(l.txt)}</span>`).join('')}${L.length>m?`<span class="alb">+${L.length-m}</span>`:''}</span>`}
function labelCounts(){return xc('alc',()=>{const M=new Map();for(const e of S.evidence)for(const l of autoLabels(e)){const k=l.k.startsWith('lang:')?l.k:l.k;const o=M.get(k)||{k,txt:l.txt.replace(/\s\d+(\s·\s\d+)?$/,''),n:0};o.n++;M.set(k,o)}return [...M.values()].sort((a,b)=>b.n-a.n)})}
/* ---------- suggested next tools ---------- */
function pvSuggest(ev){const k=pvKind(ev),R=ev.R||{},v=(S.vis||{})[ev.id],tr=(S.tr||{})[ev.id],out=[];const add=(app,why,run)=>{if(APPS[app]&&!out.some(o=>o.app===app))out.push({app,why,run:run||(()=>routeIds(app,[ev.id]))})};
  if(k==='audio'||k==='video'){if(!(tr&&tr.segs&&tr.segs.length))add('transcribe',t('pv.w.tr'));}
  if(k==='image'||k==='video'){if(!v)add('lens',t('pv.w.lens'),()=>{const w=openApp('lens',ev.id);w.t=0});add('restore',t('pv.w.restore'))}
  if(k==='pdf'||k==='document')add('restore',t('pv.w.redact'));
  if((R.locs||[]).length)add('map',t('pv.w.map'),()=>openApp('map'));
  if((R.attach||[]).length||k==='archive'||k==='pdf'||k==='document'||k==='mail')add('extract',t('pv.w.extract'),()=>openApp('extract',ev.id));
  if(k==='image')add('imagelab',t('pv.w.ela'));if(k==='video')add('videolab',t('pv.w.video'));if(k==='audio')add('audiolab',t('pv.w.audio'));
  if((R.urls||[]).length)add('weblab',t('pv.w.links'),()=>openApp('weblab'));
  if((ev.cross||[]).length)add('xref',t('pv.w.xref'),()=>{const w=openApp('inspector',ev.id);w.tab='xref';renderWin('inspector')});
  add('layers',t('pv.w.layers'));add('timeline',t('pv.w.time'),()=>openApp('timeline','ev:'+ev.id));add('hex',t('pv.w.hex'));return out}
/* ---------- Quick Look ---------- */
const QL={id:null,list:null,urls:[]};
function quickLook(id,list){const ev=getEv(id);if(!ev)return;QL.list=(list&&list.length?list:S.evidence.map(e=>e.id)).filter(getEv);if(!QL.list.includes(id))QL.list.unshift(id);QL.id=id;S.sel=id;
  let o=$('#ql');if(!o){o=document.createElement('div');o.id='ql';o.setAttribute('role','dialog');o.setAttribute('aria-modal','true');document.body.appendChild(o);
    o.addEventListener('pointerdown',e=>{if(e.target===o)qlClose()})}
  delete o.dataset.wx;qlRender()}
function qlClose(){const o=$('#ql');if(!o)return;$$('video,audio',o).forEach(m=>{try{m.pause()}catch(e){}});o.remove();QL.urls.forEach(u=>URL.revokeObjectURL(u));QL.urls=[]}
function qlStep(d){if(!QL.list||!QL.id)return;const i=QL.list.indexOf(QL.id);const n=QL.list[(i+d+QL.list.length)%QL.list.length];if(n){QL.id=n;S.sel=n;qlRender()}}
function qlRender(){const o=$('#ql'),ev=getEv(QL.id);if(!o||!ev)return;$$('video,audio',o).forEach(m=>{try{m.pause()}catch(e){}});const k=pvKind(ev),i=QL.list.indexOf(ev.id);
  const lg=(S.lang||{})[ev.id];const fm=ev.file&&ev.file.lastModified?new Date(ev.file.lastModified):null;const dims=(ev.R&&ev.R.dims)||ev._dims;
  const info=[[t('col.type'),ev.det?ev.det.label:'…'],[t('col.size'),fmtSize(ev.size||0)],[t('ct.category'),t('cat.'+catOf(ev))],dims?[t('pv.dims'),(dims.w||dims[0])+' × '+(dims.h||dims[1])]:null,ev._dur?[t('pv.dur'),fmtDur(Math.round(ev._dur))]:null,fm?[t('pv.mod'),fm.toLocaleString(S.settings.lang)]:null,lg?[t('pv.lang'),typeof langChip==='function'?langChip(lg):esc(lg.lang)]:null].filter(Boolean);
  const sg=pvSuggest(ev);const R=ev.R||{};const ents=[...(R.emails||[]).slice(0,6),...(R.phones||[]).slice(0,6),...(R.urls||[]).slice(0,6)].map(x=>typeof x==='string'?x:(x.v||x.value||x.url||x.email||x.phone||''));
  o.innerHTML=`<div class="qlbox"><div class="qlh"><button class="btn sm" data-q="prev" title="← ${esc(t('pv.prev'))}" aria-label="${esc(t('pv.prev'))}">‹</button><span class="qln">${thumbHTML(ev,'xs')}<b title="${esc(ev.name)}">${esc(ev.name)}</b><span class="muted small">${i+1} / ${QL.list.length}</span></span><button class="btn sm" data-q="next" title="→ ${esc(t('pv.next'))}" aria-label="${esc(t('pv.next'))}">›</button><button class="btn sm" data-q="insp">${icon('inspector')} <span class="hm">${esc(t('app.inspector'))}</span></button><button class="btn sm" data-q="x" title="Esc" aria-label="${esc(t('wm.close'))}">${icon('close')}</button></div>
  <div class="qlb"><div class="qlv" id="qlv"><div class="muted small" style="padding:20px">…</div></div>
   <aside class="qls"><div>${scoreBadge(ev)}</div>${labelsHTML(ev,20)}<table class="t qlinfo">${info.map(([a,b])=>`<tr><th>${esc(a)}</th><td>${b}</td></tr>`).join('')}<tr><th>SHA-256</th><td class="mono small qlsha" data-q="sha" title="${esc(t('ctx.sha'))}">${ev.hashes?esc(ev.hashes.sha256.slice(0,24))+'…':'…'}</td></tr></table>
    ${ents.filter(Boolean).length?`<h4 class="h">${esc(t('pv.found'))}</h4><div class="albs">${ents.filter(Boolean).map(x=>`<button class="alb click" data-sq="${esc(x)}">${esc(String(x).slice(0,40))}</button>`).join('')}</div>`:''}
    <h4 class="h">${esc(t('pv.next2'))}</h4><div class="qlsg">${sg.map((s,j)=>`<button class="btn sm${j<2?' pri':''}" data-sg="${j}">${icon(s.app)} <span><b>${esc(t('app.'+s.app))}</b><small>${esc(s.why)}</small></span></button>`).join('')}</div>
    <h4 class="h">${esc(t('pv.act'))}</h4><div class="row wrap"><button class="btn sm" data-q="tag">★ ${esc(t('tg2.tag'))}</button><button class="btn sm" data-q="dl">${icon('dl')} ${esc(t('pv.dl'))}</button><button class="btn sm" data-q="meta">{ } ${esc(t('pv.meta'))}</button><button class="btn sm" data-q="ex">📦 ${esc(t('app.extract'))}</button><button class="btn sm" data-q="sha">${esc(t('ctx.sha'))}</button></div>
    <p class="small muted">${esc(t('pv.keys'))}</p></aside></div></div>`;
  const B=$('.qlbox',o);B.onclick=e=>{const b=e.target.closest('[data-q],[data-sg],[data-sq]');if(!b)return;const q=b.dataset.q;
    if(b.dataset.sg){const s=sg[+b.dataset.sg];qlClose();s.run();return}if(b.dataset.sq){qlClose();openSpot(b.dataset.sq);return}
    if(q==='x')qlClose();else if(q==='prev')qlStep(-1);else if(q==='next')qlStep(1);else if(q==='insp'){qlClose();openApp('inspector',ev.id)}
    else if(q==='tag'){if(addTag({kind:'ev',ref:ev.id,evId:ev.id,evName:ev.name,label:ev.name,cat:'key'}))toast(t('tg2.tagged'));else toast(t('sp.already'));qlRender()}
    else if(q==='dl')download(ev.name,ev.file,ev.file.type||'application/octet-stream');else if(q==='meta')download(baseName(ev.name)+'_metadados.json',JSON.stringify(pvMeta(ev),null,2),'application/json');
    else if(q==='ex'){qlClose();openApp('extract',ev.id)}else if(q==='sha')ev.hashes&&copyText(ev.hashes.sha256)};
  thScan(B);qlView(ev,k,$('#qlv',o)).catch(e=>{const v=$('#qlv',o);v&&(v.innerHTML=`<p class="muted">${esc(t('pv.nopv'))}</p>`)});$('[data-q=x]',o).focus({preventScroll:true})}
function pvMeta(ev){try{if(typeof exMeta==='function')return Object.assign(exMeta(ev),{labels:autoLabels(ev).map(l=>l.txt)})}catch(e){}return {name:ev.name,size:ev.size,type:ev.det&&ev.det.label,sha256:ev.hashes&&ev.hashes.sha256,labels:autoLabels(ev).map(l=>l.txt)}}
function qlURL(ev){return evURL(ev)}
async function qlView(ev,k,V){const auto=pvSet('qlAuto',false),mute=pvSet('qlMute',true);
  if(k==='image'){V.innerHTML=`<div class="qlimg${thBlurred(ev)?' blur':''}"><img src="${qlURL(ev)}" alt="${esc(ev.name)}"></div><div class="row small muted qlbar"><button class="btn sm" data-z>🔍 1:1</button>${thBlurred(ev)?`<button class="btn sm" data-ub>${esc(t('pv.unblur'))}</button>`:''}<span>${esc(t('pv.facenote'))}</span></div>`;
    const im=$('img',V);im.onerror=async()=>{if(ev.thumbURL)im.src=ev.thumbURL;else V.innerHTML=`<p class="muted">${esc(t('pv.nopv'))}</p>`};const box=$('.qlimg',V);$('[data-z]',V).onclick=()=>box.classList.toggle('z');const ub=$('[data-ub]',V);ub&&(ub.onclick=()=>{box.classList.remove('blur');ub.remove()});return}
  if(k==='video'){V.innerHTML=`<video controls playsinline preload="metadata" ${mute?'muted':''} ${auto?'autoplay':''} src="${qlURL(ev)}"></video><div class="qlstrip" id="qlst"></div>${qlTr(ev)}`;const vd=$('video',V);qlBindTr(V,vd);qlStrip(ev,$('#qlst',V),vd);return}
  if(k==='audio'){V.innerHTML=`<canvas class="qlwave" width="900" height="140"></canvas><audio controls preload="metadata" ${auto?'autoplay':''} src="${qlURL(ev)}"></audio>${qlTr(ev)}`;const au=$('audio',V),cv=$('canvas',V);qlBindTr(V,au);
    const pk=await pvPeaks(ev,450);const draw=()=>{const g=cv.getContext('2d'),W=cv.width,H=cv.height;g.clearRect(0,0,W,H);if(!pk){g.fillStyle='#888';g.fillText(t('pv.nowave'),10,70);return}const pos=au.duration?au.currentTime/au.duration:0;pk.p.forEach((v,i)=>{g.fillStyle=i/pk.p.length<pos?'#c9a55c':'#8e5bb5';const h=Math.max(1,v*(H-10));g.fillRect(i*2,(H-h)/2,1.4,h)})};
    draw();au.ontimeupdate=draw;cv.onclick=e=>{const r=cv.getBoundingClientRect();if(au.duration)au.currentTime=(e.clientX-r.left)/r.width*au.duration};return}
  if(k==='pdf'){if(typeof ensurePdfText==='function'){try{await ensurePdfText(ev)}catch(e){}}const tx=(ev.R&&ev.R.text)||'';
    V.innerHTML=`<div class="seg qlseg"><button class="on" data-m="t">¶ ${esc(t('pv.text'))}</button><button data-m="r">${esc(t('pv.render'))}</button></div><div class="qldoc"><pre class="qlpre">${tx?esc(tx.slice(0,60000)):esc(t('pv.notext'))}</pre></div><p class="small muted">${esc(t('pv.pdfnote'))}</p>`;
    $$('[data-m]',V).forEach(b=>b.onclick=()=>{$$('[data-m]',V).forEach(x=>x.classList.toggle('on',x===b));$('.qldoc',V).innerHTML=b.dataset.m==='t'?`<pre class="qlpre">${tx?esc(tx.slice(0,60000)):esc(t('pv.notext'))}</pre>`:`<object type="application/pdf" data="${qlURL(ev)}" class="qlobj"><p class="muted">${esc(t('pv.nopv'))}</p></object>`});return}
  let raw='';const big=ev.size>3e6;if(k==='text'||k==='mail'||/^(html?|xml|json|csv|tsv|txt|md|log|eml|vcf|ics|srt|vtt|js|css)$/i.test(pvExt(ev))){try{raw=await ev.file.slice(0,big?300000:ev.size).text()}catch(e){}}
  const ext=pvExt(ev);
  if(raw&&/^HTML?$/.test(ext)){V.innerHTML=`<div class="seg qlseg"><button class="on" data-m="v">${esc(t('pv.render'))}</button><button data-m="s">&lt;/&gt;</button></div><div class="qldoc"></div><p class="small muted">${esc(t('pv.htmlnote'))}</p>`;const D=$('.qldoc',V);
    const show=m=>{D.innerHTML='';if(m==='v'){const f=document.createElement('iframe');f.className='qlobj';f.setAttribute('sandbox','');f.setAttribute('referrerpolicy','no-referrer');f.srcdoc='<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data:; style-src \'unsafe-inline\'">'+pvSafeHTML(raw);D.appendChild(f)}else D.innerHTML=`<pre class="qlpre">${esc(raw.slice(0,200000))}</pre>`};show('v');$$('[data-m]',V).forEach(b=>b.onclick=()=>{$$('[data-m]',V).forEach(x=>x.classList.toggle('on',x===b));show(b.dataset.m)});return}
  if(raw&&/^(CSV|TSV)$/.test(ext)){const sep=ext==='TSV'?'\t':(raw.split('\n')[0].split(';').length>raw.split('\n')[0].split(',').length?';':',');const rows=raw.split(/\r?\n/).filter(Boolean).slice(0,200).map(l=>l.split(sep));
    V.innerHTML=`<div class="qldoc"><table class="t small">${rows.map((r,i)=>`<tr>${r.slice(0,30).map(c=>i?`<td>${esc(c.slice(0,80))}</td>`:`<th>${esc(c.slice(0,80))}</th>`).join('')}</tr>`).join('')}</table></div><p class="small muted">${esc(t('pv.rows',{n:rows.length}))}</p>`;return}
  if(raw&&ext==='JSON'){let p=raw;try{p=JSON.stringify(JSON.parse(raw),null,2)}catch(e){}V.innerHTML=`<div class="qldoc"><pre class="qlpre">${esc(p.slice(0,200000))}</pre></div>`;return}
  let tx=raw;if(!tx){try{tx=(typeof textOf==='function'?textOf(ev):'')||''}catch(e){}}
  if(tx&&!/[\x00-\x08\x0e-\x1f]/.test(tx.slice(0,500))){V.innerHTML=`<div class="qldoc"><pre class="qlpre">${esc(tx.slice(0,200000))}</pre></div>${big?`<p class="small muted">${esc(t('pv.partial'))}</p>`:''}`;return}
  const b=new Uint8Array(await ev.file.slice(0,1024).arrayBuffer());let h='';for(let o=0;o<b.length;o+=16){const r=b.slice(o,o+16);h+=o.toString(16).padStart(6,'0')+'  '+[...r].map(x=>x.toString(16).padStart(2,'0')).join(' ').padEnd(48)+'  '+[...r].map(x=>x>31&&x<127?String.fromCharCode(x):'.').join('')+'\n'}
  V.innerHTML=`<p class="small muted">${esc(t('pv.hex'))}</p><div class="qldoc"><pre class="qlpre">${esc(h)}</pre></div>`}
/* HTML is cleaned before display: no scripts, frames, embeds, prefetch hints or remote addresses survive (the frame is also sandboxed with a strict CSP) */
function pvSafeHTML(raw){try{const d=new DOMParser().parseFromString(raw,'text/html');d.querySelectorAll('script,noscript,iframe,frame,frameset,object,embed,applet,base,meta[http-equiv],portal').forEach(x=>x.remove());d.querySelectorAll('link').forEach(x=>{if(!/^\s*data:/i.test(x.getAttribute('href')||'')||/prefetch|preconnect|preload|dns/i.test(x.getAttribute('rel')||''))x.remove()});
  const remote=/^\s*(https?:|\/\/|ftp:|wss?:)/i,cssu=/url\(\s*(['"]?)\s*(https?:|\/\/)[^)]*\)/gi;
  d.querySelectorAll('*').forEach(e=>{for(const a of [...e.attributes]){const n=a.name.toLowerCase();if(n.startsWith('on')||n==='ping'||n==='formaction')e.removeAttribute(a.name);else if(['src','srcset','poster','background','data','lowsrc','dynsrc','imagesrcset'].includes(n)&&!/^\s*data:/i.test(a.value))e.setAttribute(a.name,'');else if(['href','action','xlink:href'].includes(n)&&(remote.test(a.value)||/^\s*javascript:/i.test(a.value)||n!=='href'))e.setAttribute(a.name,n==='href'?'#':'');else if(n==='style'&&cssu.test(a.value))e.setAttribute('style',a.value.replace(cssu,'none'))}});
  d.querySelectorAll('style').forEach(st=>{st.textContent=st.textContent.replace(/@import[^;]+;/gi,'').replace(cssu,'none')});return '<!doctype html>'+d.documentElement.outerHTML}catch(e){return '<pre>'+esc(raw)+'</pre>'}}
function qlTr(ev){const tr=(S.tr||{})[ev.id];if(!tr||!tr.segs||!tr.segs.some(s=>(s.text||'').trim()))return '';return `<div class="qltr">${tr.segs.filter(s=>(s.text||'').trim()).slice(0,400).map(s=>`<button class="qlseg2" data-ts="${s.a||0}"><span class="mono small">${fmtDur(Math.round(s.a||0))}</span>${s.spk?` <b class="small">${esc(s.spk)}</b>`:''} ${esc(s.text||'')}</button>`).join('')}</div>`}
function qlBindTr(V,m){$$('[data-ts]',V).forEach(b=>b.onclick=()=>{m.currentTime=+b.dataset.ts;m.play&&m.play().catch(()=>{})});m.addEventListener('timeupdate',()=>{let cur=null;$$('[data-ts]',V).forEach(b=>{const on=+b.dataset.ts<=m.currentTime;if(on)cur=b;b.classList.remove('on')});cur&&cur.classList.add('on')})}
async function qlStrip(ev,host,main){if(!host)return;const v=document.createElement('video');v.muted=true;v.preload='auto';v.src=evURL(ev);try{await new Promise((res,rej)=>{v.onloadedmetadata=res;v.onerror=rej;setTimeout(rej,6000)})}catch(e){return}
  const d=v.duration;if(!isFinite(d)||d<=0)return;const N=Math.min(10,Math.max(4,Math.round(d/5)));for(let i=0;i<N;i++){if(!host.isConnected)break;const tt=d*(i+.5)/N;v.currentTime=tt;await new Promise(r=>{v.onseeked=r;setTimeout(r,2500)});
    const c=document.createElement('canvas');c.width=128;c.height=Math.round(128*(v.videoHeight||9)/(v.videoWidth||16));c.getContext('2d').drawImage(v,0,0,c.width,c.height);const b=document.createElement('button');b.className='qlfr';b.title=fmtDur(Math.round(tt));b.append(c);const s=document.createElement('span');s.textContent=fmtDur(Math.round(tt));b.append(s);b.onclick=()=>{main.currentTime=tt};host.append(b)}
  v.removeAttribute('src');v.load()}
/* keyboard: Space opens Quick Look for the focused / hovered / selected file; arrows browse; Esc closes */
let PV_HOVER=null;document.addEventListener('pointerover',e=>{const r=e.target.closest&&e.target.closest('[data-evid],[data-arg],[data-thumb]');PV_HOVER=r||null},{passive:true});
function pvIdFrom(el){if(!el)return null;const id=el.dataset.evid||el.dataset.thumb||el.dataset.arg;return getEv(id)?id:null}
window.addEventListener('keydown',e=>{const o=$('#ql');
  if(o){if(e.key==='Escape'||(e.key===' '&&!/INPUT|TEXTAREA|SELECT|VIDEO|AUDIO|BUTTON/.test((e.target.tagName||'')))){e.preventDefault();e.stopImmediatePropagation();qlClose()}
    else if(e.key==='ArrowRight'&&!/VIDEO|AUDIO|INPUT/.test(e.target.tagName)){e.preventDefault();qlStep(1)}else if(e.key==='ArrowLeft'&&!/VIDEO|AUDIO|INPUT/.test(e.target.tagName)){e.preventDefault();qlStep(-1)}
    else if(e.key==='Enter'&&e.target===document.body&&QL.id){qlClose();openApp('inspector',QL.id)}return}
  if(e.key!==' '||e.ctrlKey||e.metaKey||e.altKey||!pvSet('qlSpace',true))return;const a=document.activeElement;if(a&&(/INPUT|TEXTAREA|SELECT|VIDEO|AUDIO/.test(a.tagName)||a.isContentEditable))return;if($('#spot')&&SPOT.open&&!a.closest('.spr'))return;
  if(typeof wxSpace==='function'&&wxSpace(e,a))return;const row=a&&a.closest&&a.closest('[data-evid],[data-arg],[data-thumb]');if(a&&/BUTTON|^A$/.test(a.tagName)&&(row!==a||!pvIdFrom(row)))return;const id=pvIdFrom(row)||pvIdFrom(PV_HOVER)||(getEv(S.sel)?S.sel:null);if(!id)return;
  e.preventDefault();const ctx=a&&a.closest&&a.closest('.win,.spbox');const list=ctx?[...new Set([...ctx.querySelectorAll('[data-evid],[data-arg],[data-thumb]')].map(pvIdFrom).filter(Boolean))]:null;quickLook(id,list)},true);
/* context menu: Quick Look first */
{const _ci=ctxItems;ctxItems=function(ev){const it=_ci(ev);it.unshift(['eye',t('pv.ql')+' (␣)',()=>quickLook(ev.id)]);return it}}
/* idle pre-warm so lists open with thumbnails ready */
{let tm=0;const warm=()=>{if(!pvSet('thumbs',true))return;const L=S.evidence.filter(e=>e.file&&!PVT.mem.has(thKey(e))).slice(0,40);let i=0;const step=dl=>{while(i<L.length&&(!dl||dl.timeRemaining()>6)){thumbOf(L[i++])}if(i<L.length)(window.requestIdleCallback||setTimeout)(step,{timeout:3000})};(window.requestIdleCallback||setTimeout)(step,{timeout:3000})};
  BUS.on('change',()=>{clearTimeout(tm);tm=setTimeout(warm,1500)})}
/* thumbnail size + blur preference as CSS */
function pvApply(){const d=document.documentElement;d.style.setProperty('--thsz',({s:'28px',m:'40px',l:'58px'})[pvSet('thSize','m')]||'40px');d.dataset.thumbs=pvSet('thumbs',true)?'on':'off'}
pvApply();
/* ---------- list export (CSV / JSON) for the evidence list ---------- */
function evListRows(L){return (L||S.evidence).map(e=>({name:e.name,category:t('cat.'+catOf(e)),type:e.det?e.det.label:'',size:e.size,modified:e.file&&e.file.lastModified?new Date(e.file.lastModified).toISOString():'',sha256:e.hashes?e.hashes.sha256:'',integrity:e.R?evScore(e):'',language:((S.lang||{})[e.id]||{}).lang||'',labels:autoLabels(e).map(l=>l.txt).join(' | '),parent:e.parent?((getEv(e.parent)||{}).name||''):''}))}
function evListExport(fmt,L){const R=evListRows(L);const stamp=new Date().toISOString().slice(0,10);if(fmt==='json'){download('evidencias_'+stamp+'.json',JSON.stringify({app:'Omega OS',version:APP_VERSION,exported:new Date().toISOString(),items:R},null,2),'application/json');return}
  const cols=Object.keys(R[0]||{name:1});const q=v=>{const s=String(v??'');return /[",;\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s};download('evidencias_'+stamp+'.csv','﻿'+[cols.join(','),...R.map(r=>cols.map(c=>q(r[c])).join(','))].join('\r\n'),'text/csv;charset=utf-8')}
/* ---------- Settings → Previews & preferences ---------- */
const PV_DEFAULTS={thumbs:true,thSize:'m',thBlur:'none',smartLabels:true,pvPickers:true,qlSpace:true,qlAuto:false,qlMute:true};
{const _r=APPS.settings.render;APPS.settings.render=function(c,w){if(w.tab!=='prev'){_r.call(this,c,w);const tb=$('.tabs',c);if(tb&&!tb.querySelector('[data-st=prev]')){const D=tb.querySelector('[data-st=data]');(D||tb.lastElementChild).insertAdjacentHTML(D?'beforebegin':'afterend',`<button data-st="prev">${esc(t('pv.tab'))}</button>`);tb.querySelector('[data-st=prev]').onclick=()=>{w.tab='prev';renderWin('settings')}}return}
  this.langs(c,w);const tabs=$('.tabs',c);$$('button',tabs).forEach(b=>b.classList.toggle('on',b.dataset.st==='prev'));[...c.children].forEach(x=>{if(x!==tabs)x.remove()});
  const tg=(k,l,h)=>`<label class="row pvrow"><input type="checkbox" data-pk="${k}"${pvSet(k,PV_DEFAULTS[k])?' checked':''}><span class="grow"><b>${esc(t(l))}</b>${h?`<br><span class="small muted">${esc(t(h))}</span>`:''}</span></label>`;
  const sel=(k,l,opts)=>`<label class="row pvrow"><span class="grow"><b>${esc(t(l))}</b></span><select class="in" data-pk="${k}">${opts.map(([v,lb])=>`<option value="${v}"${pvSet(k,PV_DEFAULTS[k])===v?' selected':''}>${esc(t(lb))}</option>`).join('')}</select></label>`;
  const div=document.createElement('div');div.className='pvset';div.innerHTML=`<h4 class="h">${esc(t('pv.s.thumbs'))}</h4>${tg('thumbs','pv.s.on','pv.s.onh')}${sel('thSize','pv.s.size',[['s','pv.s.sm'],['m','pv.s.md'],['l','pv.s.lg']])}${sel('thBlur','pv.s.blur',[['none','pv.s.bn'],['all','pv.s.ba']])}
   ${tg('smartLabels','pv.s.labels','pv.s.labelsh')}${tg('pvPickers','pv.s.pick','pv.s.pickh')}
   <h4 class="h">${esc(t('pv.ql'))}</h4>${tg('qlSpace','pv.s.space')}${tg('qlAuto','pv.s.auto')}${tg('qlMute','pv.s.mute')}
   <div class="row wrap"><span class="small muted grow" id="pvcache">…</span><button class="btn sm" id="pvclr">${esc(t('pv.s.clear'))}</button></div>
   <h4 class="h">${esc(t('pv.s.cfg'))}</h4><p class="small muted">${esc(t('pv.s.cfgh'))}</p><div class="row wrap"><button class="btn sm" id="pvexp">${icon('dl')} ${esc(t('pv.s.exp'))}</button><button class="btn sm" id="pvimp">${esc(t('pv.s.imp'))}</button><button class="btn sm" id="pvrst">${esc(t('pv.s.rst'))}</button></div>`;
  c.appendChild(div);
  $$('[data-pk]',div).forEach(x=>x.onchange=()=>{S.settings[x.dataset.pk]=x.type==='checkbox'?x.checked:x.value;saveSettings();pvApply();XREV++;BUS.emit('change');renderWin('settings')});
  thIndex().then(s=>{const e=$('#pvcache',div);e&&(e.textContent=t('pv.s.cache',{n:Math.max(s.size,PVT.mem.size)}))});
  $('#pvclr',div).onclick=async()=>{const s=await thIndex();for(const k of s){try{await DB.del('kv',k)}catch(e){}}s.clear();thSaveIdx();PVT.mem.clear();toast(t('ui.done'));BUS.emit('change');renderWin('settings')};
  $('#pvexp',div).onclick=()=>download('omega-os-configuracoes.json',JSON.stringify({format:'omega-settings',version:APP_VERSION,settings:S.settings},null,2),'application/json');
  $('#pvimp',div).onclick=()=>{const i=document.createElement('input');i.type='file';i.accept='.json,application/json';i.onchange=async()=>{try{const j=JSON.parse(await i.files[0].text());const s=j.settings||j;if(typeof s!=='object'||Array.isArray(s))throw 0;
      const keep={};['investigator','org','caseNo','caseTitle'].forEach(k=>keep[k]=S.settings[k]);Object.keys(s).forEach(k=>{const v=s[k];if(['string','number','boolean'].includes(typeof v)||v===null)S.settings[k]=v});Object.assign(S.settings,keep);pvSettingsApplied();toast(t('pv.s.impok'))}catch(e){toast(t('pv.s.impbad'))}};i.click()};
  $('#pvrst',div).onclick=()=>{if(!confirm(t('pv.s.rstq')))return;const keep={};['lang','investigator','org','caseNo','caseTitle','cc','tz'].forEach(k=>keep[k]=S.settings[k]);S.settings=Object.assign({ui:'dark',ctxMin:10},keep);pvSettingsApplied();toast(t('ui.done'))}}}
function pvSettingsApplied(){saveSettings();try{applyDisplay()}catch(e){}try{applyA11y()}catch(e){}pvApply();XREV++;BUS.emit('lang');BUS.emit('change');renderWin('settings')}
