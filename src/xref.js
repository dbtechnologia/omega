/* ================= XREF — markers (manual + automatic), event indexing, cross-referencing between tools ================= */
IC.xref='<circle cx="8" cy="9" r="4.5"/><circle cx="16" cy="15" r="4.5"/><path d="M11.5 11.8l1.2 1"/><path d="M3 20l3-3M21 4l-3 3"/>';
IC.mark='<path d="M6 3h12v18l-6-4.5L6 21z"/>';
const MCATS=['key','suspect','contra','alibi','follow','verified'];
const MCOL={key:'#d8b04f',suspect:'#d0453a',contra:'#e07b2f',alibi:'#4f9a6a',follow:'#5b8fd0',verified:'#93a1ad',auto:'#a08ad0'};
const MKINDS=['ev','event','hit','entity','finding','watch','hash','lens','link','cluster','place','target','note'];
let XREV=1;['change','tags','intel','lens','targets','links','custody'].forEach(e=>BUS.on(e,()=>{XREV++}));
const XC={};function xc(k,f){const c=XC[k];if(c&&c.r===XREV)return c.v;const v=f();XC[k]={r:XREV,v};return v}
const nrm=s=>String(s==null?'':s).toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g,'');
const lensKey=s=>nrm(s).replace(/[^a-z0-9]/g,'');
function ensureX(){if(!Array.isArray(S.links))S.links=[];if(!Array.isArray(S.mdis))S.mdis=[]}

/* ---------- automatic markers: every analysis becomes an indexed marker ---------- */
const FIND_EVK={mod_before_create:['create','modify','meta','fs'],future:['create','modify','capture','meta','fs','comm'],fs_before:['fs','create','modify'],exif_mod_diff:['capture','modify','meta'],pdf_dates_diff:['create','modify','meta'],pdf_sig_after:['sign','modify'],pdf_incr:['revision','modify'],mail_hops:['comm'],sun_night:['capture'],sun_dark:['capture'],layer_of:['modify','revision']};
function autoMarks(){return xc('am',()=>{ensureX();const out=[],dis=new Set(S.mdis),seen=new Set();
  const add=m=>{m.id='a:'+m.rule+':'+m.ref;if(seen.has(m.id))return;seen.add(m.id);m.auto=true;m.cat='auto';m.dismissed=dis.has(m.id);out.push(m)};
  for(const ev of S.evidence){if(!ev.R)continue;
    for(const f of allFindings(ev))if(f.sev==='high'||f.sev==='med')add({rule:'finding',kind:'finding',sev:f.sev,ref:ev.id+'|'+f.key,evId:ev.id,evName:ev.name,fkey:f.key,label:t('f.'+f.key,f.p),src:'inspector'});
    const wh=watchHits(ev);if(wh.length)add({rule:'watch',kind:'watch',sev:'med',ref:ev.id,evId:ev.id,evName:ev.name,terms:wh.map(x=>x.w),label:t('xr.r.watch')+': '+wh.map(x=>x.w+' ('+x.n+')').join(', '),src:'search'});
    const hm=hashMatch(ev);if(hm)add({rule:'hash',kind:'hash',sev:hm.kind==='bad'?'high':'info',ref:ev.id,evId:ev.id,evName:ev.name,label:t(hm.kind==='bad'?'se.hbad':'se.hgood')+': '+hm.label,src:'search'});
    for(const a of (S.lens&&S.lens[ev.id])||[])if(a.text||a.note)add({rule:'lens',kind:'lens',sev:'info',ref:ev.id+'|'+a.id,evId:ev.id,evName:ev.name,aid:a.id,t:a.t,label:t('lk.'+a.type)+': '+(a.text||a.note),src:'lens'});
  }
  for(const x of sharedIds().slice(0,80))add({rule:'shared',kind:'link',sev:'med',ref:'id:'+x.value.toLowerCase(),value:x.value,evIds:[...x.evs].map(e=>e.id),label:t('xr.r.shared')+': '+x.value,text:[...x.evs].map(e=>e.name).join(' · '),src:'xref'});
  const LX=new Map();for(const ev of S.evidence)for(const a of (S.lens&&S.lens[ev.id])||[]){const k=lensKey(a.text);if(k.length<4)continue;const g=LX.get(k)||{text:a.text,evs:new Set()};g.evs.add(ev.id);LX.set(k,g)}
  for(const [k,g] of LX)if(g.evs.size>1)add({rule:'lensx',kind:'link',sev:'med',ref:'lens:'+k,value:g.text,evIds:[...g.evs],label:t('xr.r.lensx')+': '+g.text,text:[...g.evs].map(id=>(getEv(id)||{}).name).join(' · '),src:'lens'});
  for(const tg of S.targets){const hits=searchAll(tg.value,{meta:true,ids:true,events:false,text:true,targets:false}).filter(h=>h.ev);const evs=[...new Set(hits.map(h=>h.ev.id))];if(evs.length)add({rule:'target',kind:'target',sev:'med',ref:'tg:'+tg.value,value:tg.value,evIds:evs,label:t('xr.r.target')+': '+tg.value,text:evs.map(id=>getEv(id).name).join(' · '),src:'targets'})}
  timeClusters().slice(0,15).forEach(cl=>add({rule:'cluster',kind:'cluster',sev:'info',ref:'tc:'+cl.a,ts:cl.a,ts2:cl.b,evIds:[...cl.files].map(e=>e.id),label:t('xr.r.cluster',{n:cl.files.size,e:cl.events.length}),text:fmtDate(cl.a)+' → '+fmtDate(cl.b),src:'timeline'}));
  if(allLocs().length<1500)nearLocs(250).slice(0,15).forEach(p=>add({rule:'place',kind:'place',sev:'info',ref:'pl:'+[p.a.ev.id,p.b.ev.id].sort().join('|'),evIds:[p.a.ev.id,p.b.ev.id],lat:p.a.lat,lon:p.a.lon,label:t('xr.r.place',{d:fmtDist(p.d)}),text:p.a.ev.name+' · '+p.b.ev.name,src:'map'}));
  return out})}
function manualMarks(){return S.tags.map(x=>Object.assign(x,{cat:x.cat||'key',auto:false}))}
function allMarks(o={}){const a=autoMarks().filter(m=>o.dismissed||!m.dismissed);return o.auto===false?manualMarks():o.manual===false?a:[...manualMarks(),...a]}
function markEvIds(m){return m.evIds||(m.evId?[m.evId]:[])}
function findMark(id){return S.tags.find(x=>x.id===id)||autoMarks().find(x=>x.id===id)}
function pinMark(id,cat){const m=autoMarks().find(x=>x.id===id);if(!m)return;const {auto,dismissed,id:_i,...rest}=m;addTag({...rest,cat:cat||'key',origin:m.rule,label:m.label,ref:'pin:'+m.ref});BUS.emit('tags')}
function dismissMark(id,undo){ensureX();if(undo)S.mdis=S.mdis.filter(x=>x!==id);else if(!S.mdis.includes(id))S.mdis.push(id);saveCase();BUS.emit('tags')}
function setMark(id,o){const m=S.tags.find(x=>x.id===id);if(!m)return;Object.assign(m,o);saveCase();BUS.emit('tags')}
function delMark(id){const i=S.tags.findIndex(x=>x.id===id);if(i<0)return;const m=S.tags[i];S.tags.splice(i,1);logC('c.untag',m.evName||'',m.label.slice(0,120));saveCase();BUS.emit('tags')}
function markColor(m){return MCOL[m.auto?'auto':(m.cat||'key')]}
/* ---------- event indexing: which markers touch each timeline event ---------- */
function evKey(e){return e.ev.id+'|'+e.ts+'|'+e.label}
function eventMarkMap(){return xc('emm',()=>{const M=new Map();const put=(k,m)=>{let a=M.get(k);if(!a)M.set(k,a=[]);if(!a.includes(m))a.push(m)};
  for(const x of S.tags)if(x.kind==='event')put(x.ref,x);
  const EV=allEvents();const A=autoMarks().filter(m=>!m.dismissed);
  const byEv=new Map();for(const e of EV){let a=byEv.get(e.ev.id);if(!a)byEv.set(e.ev.id,a=[]);a.push(e)}
  for(const m of A){
    if(m.kind==='cluster'){for(const id of m.evIds)for(const e of byEv.get(id)||[])if(e.ts>=m.ts&&e.ts<=m.ts2&&!['fs','content','case'].includes(e.kind))put(evKey(e),m)}
    else if(m.kind==='finding'&&FIND_EVK[m.fkey]){for(const e of byEv.get(m.evId)||[])if(FIND_EVK[m.fkey].includes(e.kind))put(evKey(e),m)}
    else if(m.kind==='watch'){const res=m.terms.map(mkRegex).filter(Boolean);for(const e of byEv.get(m.evId)||[]){const s=evLabel(e)+' '+e.detail;if(res.some(r=>{r.lastIndex=0;return r.test(s)}))put(evKey(e),m)}}
    else if(m.kind==='link'&&m.rule==='shared'){const v=nrm(m.value);if(v.length<3)continue;for(const id of m.evIds)for(const e of byEv.get(id)||[])if(nrm(e.detail).includes(v))put(evKey(e),m)}
    else if(m.kind==='lens'&&m.t!=null){for(const e of byEv.get(m.evId)||[])if(e.kind==='capture')put(evKey(e),m)}}
  return M})}
function marksForEvent(e){return eventMarkMap().get(evKey(e))||[]}
function markEvent(e,cat,note){return addTag({kind:'event',ref:evKey(e),evId:e.ev.id,evName:e.ev.name,ts:e.ts,cat:cat||'key',note:note||'',label:fmtDate(e.ts,{noTz:e.floating})+' · '+evLabel(e),text:e.src+(e.detail?' · '+e.detail:'')})}

/* ---------- cross-reference index: every identifier, hash, place, plate, target and marker → the items that hold it ---------- */
const XW={person:3,email:4,phone:4,device:4,account:3,ip:2,domain:1,org:2,hash:6,place:2,lens:3,target:3,watch:1,cluster:1,near:2,chat:3,carved:4,manual:5,mark:1};
function xindex(){return xc('xi',()=>{const K=new Map();
  const put=(key,type,label,r)=>{let n=K.get(key);if(!n)K.set(key,n={key,type,label,refs:[]});if(!n.refs.some(x=>x.k===r.k&&x.id===r.id))n.refs.push(r)};
  for(const ev of S.evidence){if(!ev.R)continue;
    for(const i of ev.R.ids)for(const [ty,v] of idToEntities(i)){if(ty==='software')continue;put(entKey(ty,v),ty,v,{k:'ev',id:ev.id,why:i.role})}
    if(ev.hashes)put('sha:'+ev.hashes.sha256,'hash',ev.hashes.sha256,{k:'ev',id:ev.id,why:'sha256'});
    for(const l of ev.R.locs){let g='';try{g=geoLabel(l.lat,l.lon)}catch(e){}put('place:'+l.lat.toFixed(3)+','+l.lon.toFixed(3),'place',l.lat.toFixed(4)+', '+l.lon.toFixed(4)+(g?' — '+g:''),{k:'ev',id:ev.id,why:'gps'})}
    for(const a of (S.lens&&S.lens[ev.id])||[]){const k=lensKey(a.text);if(k.length>=3)put('lens:'+k,'lens',a.text,{k:'ev',id:ev.id,why:a.type,aid:a.id})}
    for(const w of watchHits(ev))put('watch:'+nrm(w.w),'watch',w.w,{k:'ev',id:ev.id,why:'watch'})}
  for(const tg of S.targets){const ty=tg.type==='url'?'domain':tg.type;let v=tg.value;if(ty==='domain'){try{v=new URL(/^[a-z]+:/i.test(v)?v:'https://'+v).hostname}catch(e){}}put(entKey(ty,v),ty,v,{k:'target',id:tg.value,why:tg.type});
    const pk=lensKey(tg.value);if(pk.length>=5&&K.has('lens:'+pk))put('lens:'+pk,'lens',tg.value,{k:'target',id:tg.value,why:'plate'})}
  for(const x of S.tags)if(x.kind==='entity'&&K.has(x.ref))put(x.ref,K.get(x.ref).type,K.get(x.ref).label,{k:'mark',id:x.id,why:x.cat||'key'});
  return K})}
function pivots(){return xc('pv',()=>[...xindex().values()].map(n=>({...n,nev:new Set(n.refs.filter(r=>r.k==='ev').map(r=>r.id)).size,nsrc:new Set(n.refs.map(r=>r.k)).size})).filter(n=>n.nev+(n.refs.some(r=>r.k==='target')?1:0)>=2&&n.type!=='hash'||n.type==='hash'&&n.nev>=2).sort((a,b)=>(XW[b.type]||1)*b.refs.length-(XW[a.type]||1)*a.refs.length))}
function refLabel(r){if(r.k==='ev'){const e=getEv(r.id);return e?e.name:'?'}if(r.k==='target')return r.id;if(r.k==='mark'){const m=findMark(r.id);return m?m.label:'?'}if(r.k==='entity'){const n=xindex().get(r.id);return n?n.label:r.id.replace(/^\w+:/,'')}if(r.k==='event'){const p=r.id.split('|');const e=getEv(p[0]);return (e?e.name+' · ':'')+fmtDate(+p[1])}return r.label||r.id}
function refIcon(k){return {ev:'evidence',target:'targets',mark:'mark',entity:'graph',event:'timeline',lens:'lens'}[k]||'xref'}
function openRef(r){if(!r)return;if(r.k==='ev'){openApp('inspector',r.id);return}if(r.k==='target'){openApp('targets','q:'+r.id);return}if(r.k==='entity'){openApp('graph',r.id);return}
  if(r.k==='lens'){openApp('lens',r.id);return}if(r.k==='event'){const p=r.id.split('|');focusEvent(p[0],+p[1],p.slice(2).join('|'));return}
  if(r.k==='mark'){const m=findMark(r.id);if(!m)return;openMark(m)}}
function openMark(m){if(m.kind==='event'&&m.ref){const p=m.ref.split('|');focusEvent(p[0],+p[1],p.slice(2).join('|'));return}if(m.kind==='cluster'){const w=openApp('timeline',(m.ts-6e4)+'|'+(m.ts2+6e4));return}
  if(m.kind==='place'&&m.lat!=null){openApp('map');return}if(m.kind==='lens'){openApp('lens',m.evId);return}if(m.kind==='target'){openApp('targets','q:'+m.value);return}
  if(m.kind==='entity'){openApp('graph',m.ref);return}if(m.kind==='link'){const k=m.rule==='shared'?xKeyForValue(m.value):null;if(k){openApp('graph',k);return}}
  if(m.kind==='web'){const w=openApp('weblab');w.mode='links';const st=Object.values(WEB.sites).find(x=>x.items.has(m.url||m.ref));if(st){w.site=st.id;w.sel=m.url||m.ref;w.tab='files'}else{w.url=m.url||m.ref}renderWin('weblab');return}
  if(m.kind==='hit'){const w=openApp('search');w.tab='search';w.q=m.label.split(': ').slice(1).join(': ');renderWin('search');return}
  if(m.evId){const w=openApp('inspector',m.evId);if(m.kind==='finding'){w.tab='find';renderWin('inspector')}else if(m.kind==='note'){w.tab='notes';renderWin('inspector')}return}
  if(m.evIds&&m.evIds[0]){openApp('inspector',m.evIds[0]);return}openApp('xref')}
function xKeyForValue(v){const n=nrm(v);for(const [k,x] of xindex())if(nrm(x.label)===n)return k;return null}
function focusEvent(evId,ts,label){const w=openApp('timeline',(ts-36e5)+'|'+(ts+36e5));const e=allEvents().find(x=>x.ev.id===evId&&x.ts===ts&&(!label||x.label===label));if(e&&w){w.sel=e;const A=APPS.timeline,c=$('.wc',w.el);setTimeout(()=>{try{A.draw(w);A.detail(c,w)}catch(x){}},60)}}
/* related items for any reference */
function xrefOf(r){return xc('xr:'+r.k+':'+r.id,()=>{const out=new Map();const add=(rr,why,w,val)=>{if(rr.k===r.k&&rr.id===r.id)return;const k=rr.k+'\u0001'+rr.id;let o=out.get(k);if(!o)out.set(k,o={ref:rr,score:0,why:[]});o.score+=w;if(o.why.length<6&&!o.why.some(x=>x.t===why&&x.v===val))o.why.push({t:why,v:val})};
  const K=xindex();const mine=[];if(r.k==='entity'){const n=K.get(r.id);if(n)mine.push(n)}else for(const n of K.values())if(n.refs.some(x=>x.k===r.k&&x.id===r.id))mine.push(n);
  for(const n of mine){for(const x of n.refs)add({k:x.k,id:x.id},n.type,(XW[n.type]||1)*(n.type==='place'?1:1),n.label);if(r.k!=='entity'&&n.type!=='hash'&&n.type!=='watch'&&n.refs.length>1)add({k:'entity',id:n.key},n.type,.5,n.label)}
  if(r.k==='ev'){const ev=getEv(r.id);if(ev){
    (ev.cross||[]).forEach(c=>{if(c.key==='chat_link'){const o=S.evidence.find(x=>x.name===c.p.name&&x!==ev)||S.evidence.find(x=>x.name===c.p.chat&&x!==ev);if(o)add({k:'ev',id:o.id},'chat',XW.chat,c.p.chat)}});
    if(ev.parent)add({k:'ev',id:ev.parent},'carved',XW.carved,'');S.evidence.filter(x=>x.parent===ev.id).forEach(x=>add({k:'ev',id:x.id},'carved',XW.carved,''));
    for(const m of autoMarks())if(!m.dismissed&&m.evIds&&m.evIds.includes(ev.id)){if(m.kind==='cluster')m.evIds.forEach(id=>add({k:'ev',id},'cluster',XW.cluster,fmtDate(m.ts).slice(0,16)));if(m.kind==='place')m.evIds.forEach(id=>add({k:'ev',id},'near',XW.near,m.label))}
    for(const m of allMarks())if(markEvIds(m).includes(ev.id)&&!m.evIds)add({k:'mark',id:m.id},'mark',XW.mark,m.auto?t('xr.auto'):t('mc.'+m.cat))
    for(const c of S.cmps||[])if(c.a===ev.id||c.b===ev.id){const o=c.a===ev.id?c.b:c.a;if(getEv(o))add({k:'ev',id:o},'cmp',2,'')}
    for(const h of S.ach.hyps){const v=S.ach.cells[ev.id+'|'+h.id];if(v&&v!=='NA'&&v!=='N')add({k:'ach',id:h.id,label:h.text},'ach',1,v)}}}
  if(r.k==='target'){for(const h of searchAll(r.id,{meta:true,ids:true,events:true,text:true,targets:false}).slice(0,200))if(h.ev)add({k:'ev',id:h.ev.id},'mention',2,h.where)}
  for(const L of S.links||[]){const a=L.a,b=L.b;if(a.k===r.k&&a.id===r.id)add(b,'manual',XW.manual,L.note||'');else if(b.k===r.k&&b.id===r.id)add(a,'manual',XW.manual,L.note||'')}
  return [...out.values()].filter(x=>x.ref.k!=='ev'||getEv(x.ref.id)).sort((a,b)=>b.score-a.score)})}
function xMatrix(E){return xc('xm:'+E.map(e=>e.id).join(','),()=>{const idx=new Map(E.map((e,i)=>[e.id,i]));const M=E.map(()=>E.map(()=>({s:0,why:new Set()})));
  for(const e of E)for(const x of xrefOf({k:'ev',id:e.id}))if(x.ref.k==='ev'&&idx.has(x.ref.id)){const c=M[idx.get(e.id)][idx.get(x.ref.id)];c.s=Math.max(c.s,x.score);x.why.forEach(w=>c.why.add(t('xr.w.'+w.t)))}
  return M})}
/* manual cross-links */
function addLink(a,b,note){ensureX();if(!a||!b||a.k===b.k&&a.id===b.id)return false;if(S.links.some(L=>(L.a.k===a.k&&L.a.id===a.id&&L.b.k===b.k&&L.b.id===b.id)||(L.a.k===b.k&&L.a.id===b.id&&L.b.k===a.k&&L.b.id===a.id)))return false;
  const la=a.label||refLabel(a),lb=b.label||refLabel(b);S.links.push({id:uid(),a:{k:a.k,id:a.id,label:la},b:{k:b.k,id:b.id,label:lb},note:note||'',created:Date.now(),by:S.settings.investigator||''});logC('c.xlink','',la.slice(0,60)+' ⟷ '+lb.slice(0,60)+(note?' · '+note.slice(0,80):''));saveCase();BUS.emit('links');BUS.emit('intel');return true}
function delLink(id){ensureX();const L=S.links.find(x=>x.id===id);if(!L)return;S.links=S.links.filter(x=>x.id!==id);logC('c.xunlink','',L.a.label.slice(0,60)+' ⟷ '+L.b.label.slice(0,60));saveCase();BUS.emit('links');BUS.emit('intel')}
/* graph: manual links become edges (before centrality and layout) */
{const _fg=finishGraph;finishGraph=function(nodes,edges){ensureX();if(S.links.length){const tk=new Map();for(const n of xindex().values())for(const r of n.refs)if(r.k==='target'&&!tk.has(r.id))tk.set(r.id,n.key);
  const keyOf=r=>r.k==='ev'?'file:'+r.id:r.k==='entity'?r.id:r.k==='target'?tk.get(r.id):null;const idx=new Map(nodes.map((n,i)=>[n.key,i]));const need=k=>{if(idx.has(k)||!k||!k.startsWith('file:'))return;const ev=getEv(k.slice(5));if(!ev)return;nodes.push({key:k,type:'file',label:ev.name,files:new Set(),roles:new Set(),ev,deg:0,adj:[]});idx.set(k,nodes.length-1)};
  for(const L of S.links){need(keyOf(L.a));need(keyOf(L.b));const a=idx.get(keyOf(L.a)),b=idx.get(keyOf(L.b));if(a==null||b==null||a===b)continue;const ex=edges.find(e=>e.s===a&&e.t===b||e.s===b&&e.t===a);if(ex){if(!ex.roles.includes('manual'))ex.roles.push('manual')}else{edges.push({s:a,t:b,roles:['manual'],w:2});nodes[a].deg++;nodes[b].deg++;nodes[a].adj.push(b);nodes[b].adj.push(a)}}}
  return _fg(nodes,edges)}}

/* ---------- UI pieces ---------- */
function markChip(m,o={}){return `<span class="mchip" style="--mc:${markColor(m)}" title="${esc(m.auto?t('xr.auto')+' · '+t('xr.rule.'+m.rule):t('mc.'+m.cat))}">${m.auto?'◆':'★'} ${esc((o.short?m.label.slice(0,48):m.label))}</span>`}
function catSelect(v,attr){return `<select class="in mcat" ${attr}>${MCATS.map(k=>`<option value="${k}"${k===v?' selected':''}>${esc(t('mc.'+k))}</option>`).join('')}</select>`}
function xrefListHTML(r,lim=40){const L=xrefOf(r);if(!L.length)return `<p class="small muted">${esc(t('xr.none'))}</p>`;
  return `<div class="xrl">${L.slice(0,lim).map(x=>`<div class="xri"><button class="lnk" data-xopen='${esc(JSON.stringify(x.ref))}'>${icon(refIcon(x.ref.k))} ${esc(refLabel(x.ref).slice(0,80))}</button><span class="xrw">${x.why.map(w=>`<span class="tag">${esc(t('xr.w.'+w.t))}${w.v?': '+esc(String(w.v).slice(0,40)):''}</span>`).join('')}</span><b class="mono small" title="${esc(t('xr.score'))}">${Math.round(x.score*10)/10}</b></div>`).join('')}</div>`}
document.addEventListener('click',e=>{const o=e.target.closest('[data-xopen]');if(o){e.preventDefault();try{const r=JSON.parse(o.dataset.xopen);if(r.k==='ach'){openApp('ach');return}openRef(r)}catch(x){}return}
  const p=e.target.closest('[data-xpin]');if(p){pinMark(p.dataset.xpin,(p.closest('.mrow')||document).querySelector('.mcat')?.value);toast(t('tg2.tagged'));return}
  const d=e.target.closest('[data-xdis]');if(d){dismissMark(d.dataset.xdis,d.dataset.undo==='1');return}
  const dl=e.target.closest('[data-xdel]');if(dl){delMark(dl.dataset.xdel);return}
  const om=e.target.closest('[data-xmark]');if(om){const m=findMark(om.dataset.xmark);if(m)openMark(m);return}
  const ul=e.target.closest('[data-xunlink]');if(ul){delLink(ul.dataset.xunlink);return}});
document.addEventListener('change',e=>{const c=e.target.closest('[data-mcat]');if(c){setMark(c.dataset.mcat,{cat:c.value});return}const n=e.target.closest('[data-mnote]');if(n)setMark(n.dataset.mnote,{note:n.value})});
/* the unified marker index (used by Cross-references and by Search → Markers) */
function marksPanel(B,w,rerender){w.mf=w.mf||{src:'all',cat:'all',kind:'all',ev:'all',q:'',dis:false};const f=w.mf;
  let L=allMarks({dismissed:f.dis});if(f.src!=='all')L=L.filter(m=>f.src==='auto'?m.auto:!m.auto);if(f.cat!=='all')L=L.filter(m=>(m.auto?'auto':m.cat)===f.cat);if(f.kind!=='all')L=L.filter(m=>m.kind===f.kind);if(f.ev!=='all')L=L.filter(m=>markEvIds(m).includes(f.ev));if(f.q){const q=nrm(f.q);L=L.filter(m=>nrm(m.label+' '+(m.text||'')+' '+(m.note||'')+' '+(m.evName||'')).includes(q))}
  const sevO={high:0,med:1,low:2,info:3};L.sort((a,b)=>(a.auto-b.auto)||(sevO[a.sev]??2)-(sevO[b.sev]??2)||(b.created||0)-(a.created||0));
  const all=allMarks();const nM=all.filter(m=>!m.auto).length,nA=all.length-nM;const kinds=[...new Set(all.map(m=>m.kind))];
  B.innerHTML=`<div class="cards" style="margin-bottom:8px"><div class="card stat"><b>${nM}</b><span>${esc(t('xr.manual'))}</span></div><div class="card stat"><b>${nA}</b><span>${esc(t('xr.automatic'))}</span></div><div class="card stat"><b>${all.filter(m=>m.sev==='high').length}</b><span>${esc(t('sev.high'))}</span></div><div class="card stat"><b>${(S.links||[]).length}</b><span>${esc(t('xr.links'))}</span></div></div>
   <div class="row mfilt" style="margin-bottom:8px"><input class="in grow" id="mfq" placeholder="${esc(t('ui.filter'))}" value="${esc(f.q)}" style="min-width:120px">
   <select class="in" id="mfs"><option value="all">${esc(t('xr.all'))}</option><option value="manual"${f.src==='manual'?' selected':''}>★ ${esc(t('xr.manual'))}</option><option value="auto"${f.src==='auto'?' selected':''}>◆ ${esc(t('xr.automatic'))}</option></select>
   <select class="in" id="mfc"><option value="all">${esc(t('xr.allcat'))}</option>${MCATS.map(k=>`<option value="${k}"${f.cat===k?' selected':''}>${esc(t('mc.'+k))}</option>`).join('')}<option value="auto"${f.cat==='auto'?' selected':''}>${esc(t('xr.automatic'))}</option></select>
   <select class="in" id="mfk"><option value="all">${esc(t('xr.allkind'))}</option>${kinds.map(k=>`<option value="${k}"${f.kind===k?' selected':''}>${esc(t('tg2.k.'+k))}</option>`).join('')}</select>
   <select class="in" id="mfe" style="max-width:200px"><option value="all">${esc(t('tl.allfiles'))}</option>${evOptions(f.ev)}</select>
   <label class="row small"><input type="checkbox" id="mfd"${f.dis?' checked':''}> ${esc(t('xr.showdis'))}</label><button class="btn sm" id="mfcsv">${icon('dl')} CSV</button></div>
   <p class="small muted" style="margin:0 0 6px">${esc(t('xr.markshelp'))}</p>
   ${L.length?`<div class="mlist">${L.slice(0,600).map(m=>`<div class="mrow${m.dismissed?' dis':''}" style="--mc:${markColor(m)}"><div class="mbar"></div><div class="grow" style="min-width:0"><div class="row" style="gap:6px"><span class="mk">${m.auto?'◆':'★'}</span><button class="lnk" data-xmark="${esc(m.id)}"><b>${esc(m.label.slice(0,200))}</b></button>${m.sev&&m.sev!=='info'?sevTag(m.sev):''}<span class="tag">${esc(t('tg2.k.'+m.kind))}</span>${m.auto?`<span class="tag" style="color:var(--mc)">${esc(t('xr.rule.'+m.rule))}</span>`:m.origin?`<span class="tag">${esc(t('xr.pinned'))}</span>`:''}</div>
     <div class="small muted">${esc([m.evName||(m.evIds?m.evIds.map(id=>(getEv(id)||{}).name).filter(Boolean).join(' · '):''),m.text&&m.text!==m.evName?m.text.slice(0,200):''].filter(Boolean).join(' — '))}</div>
     ${m.auto?'':`<input class="in mnote" data-mnote="${m.id}" value="${esc(m.note||'')}" placeholder="${esc(t('ins.notes'))}">`}</div>
     <div class="row mact">${m.auto?`${catSelect('key','aria-label="'+esc(t('xr.cat'))+'"')}<button class="btn sm" data-xpin="${esc(m.id)}" title="${esc(t('xr.pin'))}">★</button><button class="btn sm" data-xdis="${esc(m.id)}" data-undo="${m.dismissed?1:0}" title="${esc(t(m.dismissed?'xr.restore':'xr.dismiss'))}">${m.dismissed?'↺':'×'}</button>`:`${catSelect(m.cat,'data-mcat="'+m.id+'" aria-label="'+esc(t('xr.cat'))+'"')}<button class="btn sm" data-xdel="${m.id}" title="${esc(t('ui.delete'))}">${icon('trash')}</button>`}</div></div>`).join('')}</div>`:`<div class="empty"><b>${esc(t('xr.nomarks'))}</b>${esc(t('xr.nomarks2'))}</div>`}`;
  const go=()=>{rerender()};$('#mfq',B).oninput=debounce(()=>{f.q=$('#mfq',B).value;go();const n=$('#mfq',B);if(n){n.focus();n.setSelectionRange(n.value.length,n.value.length)}},250);
  $('#mfs',B).onchange=e=>{f.src=e.target.value;go()};$('#mfc',B).onchange=e=>{f.cat=e.target.value;go()};$('#mfk',B).onchange=e=>{f.kind=e.target.value;go()};$('#mfe',B).onchange=e=>{f.ev=e.target.value;go()};$('#mfd',B).onchange=e=>{f.dis=e.target.checked;go()};
  $('#mfcsv',B).onclick=()=>download('omega-markers.csv',['origin;category;kind;rule;severity;label;evidence;detail;note;created',...L.map(m=>[m.auto?'auto':'manual',m.auto?'':m.cat,m.kind,m.rule||m.origin||'',m.sev||'',m.label,m.evName||(m.evIds||[]).map(id=>(getEv(id)||{}).name).join(' | '),m.text||'',m.note||'',m.created?new Date(m.created).toISOString():''].map(x=>'"'+String(x).replace(/"/g,'""')+'"').join(';'))].join('\n'),'text/csv')}

/* ---------- Cross-references app ---------- */
APPS.xref={icon:'xref',w:1080,h:740,on:['change','lang','tags','intel','links','lens','targets'],render(c,w){ensureX();
  w.tab=w.tab||'pivots';const E=S.evidence.filter(e=>e.R);const P=pivots();
  c.innerHTML=`<div class="tabs">${['pivots','matrix','links','marks'].map(k=>`<button data-tab="${k}" class="${w.tab===k?'on':''}">${esc(t('xr.t.'+k))}${k==='pivots'?' ('+P.length+')':k==='links'?' ('+S.links.length+')':k==='marks'?' ('+allMarks().length+')':''}</button>`).join('')}<span class="grow"></span><button class="btn sm" id="xrsp" title="Ctrl/⌘ + K">${icon('search')} ${esc(t('sp.open2'))}</button></div><div id="xrb"></div>`;
  $$('[data-tab]',c).forEach(b=>b.onclick=()=>{w.tab=b.dataset.tab;renderWin('xref')});$('#xrsp',c).onclick=()=>openSpot('');const B=$('#xrb',c);
  if(!E.length&&w.tab!=='links'&&w.tab!=='marks'){B.innerHTML=`<div class="empty"><b>${esc(t('xr.empty'))}</b>${esc(t('xr.empty2'))}</div>`+dropZone();return}
  if(w.tab==='pivots'){w.pt=w.pt||'all';const types=[...new Set(P.map(p=>p.type))];const L=P.filter(p=>w.pt==='all'||p.type===w.pt);
    B.innerHTML=`<p class="small muted" style="margin-top:0">${esc(t('xr.pivhelp'))}</p><div class="chips" style="margin-bottom:8px"><button class="chip${w.pt==='all'?' on':''}" data-pt="all">${esc(t('xr.all'))}</button>${types.map(k=>`<button class="chip${w.pt===k?' on':''}" data-pt="${k}"><span class="swatch" style="background:${NT[k]||'#a08ad0'}"></span>${esc(t('xr.ty.'+k))} (${P.filter(p=>p.type===k).length})</button>`).join('')}</div>
     ${L.length?`<table class="t stack"><thead><tr><th>${esc(t('col.value'))}</th><th>${esc(t('col.type'))}</th><th>${esc(t('xr.sources'))}</th><th>${esc(t('xr.where'))}</th><th></th></tr></thead><tbody>${L.slice(0,400).map((p,i)=>`<tr><td><b class="small" style="overflow-wrap:anywhere">${esc(p.label.slice(0,120))}</b></td><td class="small"><span class="swatch" style="background:${NT[p.type]||'#a08ad0'}"></span>${esc(t('xr.ty.'+p.type))}</td><td class="mono small">${p.refs.length}</td><td class="small">${p.refs.slice(0,8).map(r=>`<button class="lnk small" data-xopen='${esc(JSON.stringify({k:r.k,id:r.id}))}'>${icon(refIcon(r.k))} ${esc(refLabel(r).slice(0,40))}${r.why?` <span class="muted">(${esc(t('role.'+r.why)===('role.'+r.why)?r.why:t('role.'+r.why))})</span>`:''}</button>`).join(' ')}${p.refs.length>8?' …':''}</td><td><div class="row" style="gap:4px;flex-wrap:nowrap">${p.type!=='hash'&&p.type!=='watch'&&p.type!=='lens'?`<button class="btn sm" data-open="graph" data-arg="${esc(p.key)}" title="${esc(t('app.graph'))}">${icon('graph')}</button>`:''}<button class="btn sm" data-pmark="${i}" title="${esc(t('tg2.tag'))}">${icon('star')}</button><button class="btn sm" data-pspot="${i}" title="${esc(t('sp.open2'))}">${icon('search')}</button></div></td></tr>`).join('')}</tbody></table>`:`<p class="muted small">${esc(t('xr.nopiv'))}</p>`}`;
    $$('[data-pt]',B).forEach(b=>b.onclick=()=>{w.pt=b.dataset.pt;renderWin('xref')});
    $$('[data-pmark]',B).forEach(b=>b.onclick=()=>{const p=L[+b.dataset.pmark];if(addTag({kind:'entity',ref:p.key,label:t('xr.ty.'+p.type)+': '+p.label,evName:'',evIds:[...new Set(p.refs.filter(r=>r.k==='ev').map(r=>r.id))],cat:'key'}))toast(t('tg2.tagged'))});
    $$('[data-pspot]',B).forEach(b=>b.onclick=()=>openSpot(L[+b.dataset.pspot].label));return}
  if(w.tab==='matrix'){const EE=E.slice(0,60);const M=xMatrix(EE);const mx=Math.max(1,...M.flat().map(x=>x.s));
    B.innerHTML=`<p class="small muted" style="margin-top:0">${esc(t('xr.mathelp'))}</p><div class="xmat" style="--n:${EE.length}"><div class="xmh"></div>${EE.map((e,i)=>`<div class="xmh xmcl" title="${esc(e.name)}">E${i+1}</div>`).join('')}${EE.map((e,i)=>`<div class="xmh xmrw" title="${esc(e.name)}">E${i+1} <span>${esc(e.name)}</span></div>${EE.map((f,j)=>{const x=M[i][j];const a=i===j?0:x.s/mx;return `<button class="xmc${i===j?' self':''}" data-mi="${i}" data-mj="${j}" style="--a:${a.toFixed(2)}" title="${esc(i===j?e.name:e.name+' ⟷ '+f.name+(x.s?' · '+[...x.why].join(', '):''))}">${i!==j&&x.s?Math.round(x.s):''}</button>`}).join('')}`).join('')}</div>${E.length>60?`<p class="small muted">${esc(t('xr.matcap',{n:60}))}</p>`:''}<div id="xmdet" style="margin-top:10px"></div>`;
    $$('.xmc',B).forEach(b=>b.onclick=()=>{const i=+b.dataset.mi,j=+b.dataset.mj;const a=EE[i],bb=EE[j];const d=$('#xmdet',B);if(i===j){d.innerHTML=`<div class="card"><b>${esc(a.name)}</b>${xrefListHTML({k:'ev',id:a.id})}</div>`;return}
      const x=xrefOf({k:'ev',id:a.id}).find(y=>y.ref.k==='ev'&&y.ref.id===bb.id);d.innerHTML=`<div class="card"><div class="row"><b class="grow">${esc(a.name)} ⟷ ${esc(bb.name)}</b><button class="btn sm" id="xmlk">${icon('xref')} ${esc(t('xr.linkthese'))}</button><button class="btn sm" data-open="compare">${icon('compare')}</button></div>${x?`<div class="small" style="margin-top:6px">${x.why.map(w=>`<span class="tag">${esc(t('xr.w.'+w.t))}${w.v?': '+esc(String(w.v).slice(0,60)):''}</span>`).join(' ')}</div>`:`<p class="small muted">${esc(t('xr.none'))}</p>`}</div>`;
      $('#xmlk',d).onclick=()=>{const note=prompt(t('xr.notep'))||'';if(addLink({k:'ev',id:a.id},{k:'ev',id:bb.id},note))toast(t('xr.linked'))}});return}
  if(w.tab==='links'){const opts=xRefOptions();
    B.innerHTML=`<p class="small muted" style="margin-top:0">${esc(t('xr.linkhelp'))}</p><div class="card col" style="gap:6px;margin-bottom:10px"><div class="grid2"><label class="f">A<select class="in" id="xla">${opts}</select></label><label class="f">B<select class="in" id="xlb">${opts}</select></label></div><div class="row"><input class="in grow" id="xln" placeholder="${esc(t('xr.notep'))}"><button class="btn pri" id="xlgo">${icon('xref')} ${esc(t('xr.linkthese'))}</button></div></div>
     ${S.links.length?`<table class="t stack"><thead><tr><th>A</th><th>B</th><th>${esc(t('ins.notes'))}</th><th>${esc(t('col.time'))}</th><th></th></tr></thead><tbody>${S.links.map(L=>`<tr><td class="small"><button class="lnk" data-xopen='${esc(JSON.stringify({k:L.a.k,id:L.a.id}))}'>${icon(refIcon(L.a.k))} ${esc(L.a.label.slice(0,70))}</button></td><td class="small"><button class="lnk" data-xopen='${esc(JSON.stringify({k:L.b.k,id:L.b.id}))}'>${icon(refIcon(L.b.k))} ${esc(L.b.label.slice(0,70))}</button></td><td class="small">${esc(L.note)}</td><td class="mono small">${esc(fmtDate(L.created).slice(0,16))}</td><td><button class="btn sm" data-xunlink="${L.id}">${icon('trash')}</button></td></tr>`).join('')}</tbody></table>`:`<p class="muted small">${esc(t('xr.nolinks'))}</p>`}`;
    $('#xlgo',B).onclick=()=>{const a=JSON.parse($('#xla',B).value),b=JSON.parse($('#xlb',B).value);if(addLink(a,b,$('#xln',B).value.trim()))toast(t('xr.linked'));else toast(t('xr.linkdup'))};return}
  marksPanel(B,w,()=>renderWin('xref'))}};
function xRefOptions(){const o=[];const g=(lab,items)=>items.length&&o.push(`<optgroup label="${esc(lab)}">${items.map(([r,l])=>`<option value='${esc(JSON.stringify(r))}'>${esc(l.slice(0,90))}</option>`).join('')}</optgroup>`);
  g(t('app.evidence'),S.evidence.filter(e=>e.R).map(e=>[{k:'ev',id:e.id},e.name]));g(t('app.targets'),S.targets.map(x=>[{k:'target',id:x.value},x.value]));
  g(t('xr.entities'),pivots().filter(p=>p.type!=='hash'&&p.type!=='watch').slice(0,300).map(p=>[{k:'entity',id:p.key},t('xr.ty.'+p.type)+': '+p.label]));g(t('xr.manual'),S.tags.map(m=>[{k:'mark',id:m.id},m.label]));return o.join('')}
DESK.push('xref');MENU_GROUPS[2][1].splice(0,0,'xref');HELP_MAP&&(HELP_MAP.xref='xref');

/* ---------- report sections ---------- */
function reportXref(o,E,T,N,e8){let h='';const inE=id=>E.some(e=>e.id===id);const En=id=>{const i=E.findIndex(e=>e.id===id);return i<0?'':'E'+(i+1)};
  if(o.marks){const M=allMarks().filter(m=>{const ids=markEvIds(m);return !ids.length||ids.some(inE)});const man=M.filter(m=>!m.auto),au=M.filter(m=>m.auto);
    if(M.length){h+=`<h2>${N()}. ${e8(T('xr.rp.marks'))}</h2><p class="muted">${e8(T('xr.rp.marksintro'))}</p>`;
      if(man.length)h+=`<h3>${e8(T('xr.manual'))} (${man.length})</h3>`+MCATS.map(cat=>{const L=man.filter(m=>m.cat===cat);return L.length?`<h4 style="margin:10px 0 4px;color:${MCOL[cat]}">★ ${e8(T('mc.'+cat))} (${L.length})</h4><table><thead><tr><th>${e8(T('col.type'))}</th><th>${e8(T('tg2.item'))}</th><th>${e8(T('ins.notes'))}</th><th>${e8(T('col.time'))}</th></tr></thead><tbody>${L.map(m=>`<tr><td>${e8(T('tg2.k.'+m.kind))}${m.origin?'<br><span class="muted">'+e8(T('xr.rule.'+m.origin))+'</span>':''}</td><td><b>${e8(m.label)}</b>${m.evName?'<br><span class="muted">'+e8(En(m.evId))+' '+e8(m.evName)+'</span>':''}${m.text?'<br><span class="muted">'+e8(m.text.slice(0,300))+'</span>':''}</td><td>${e8(m.note||'')}</td><td class="mono">${m.created?e8(new Date(m.created).toISOString().slice(0,16)):''}</td></tr>`).join('')}</tbody></table>`:''}).join('');
      if(au.length){const R=[...new Set(au.map(m=>m.rule))];h+=`<h3>${e8(T('xr.automatic'))} (${au.length})</h3><table><thead><tr><th>${e8(T('xr.rule'))}</th><th>${e8(T('tg2.item'))}</th><th>${e8(T('rp.items'))}</th></tr></thead><tbody>${R.map(r=>au.filter(m=>m.rule===r).slice(0,80).map((m,i)=>`<tr>${i===0?`<td rowspan="${Math.min(80,au.filter(x=>x.rule===r).length)}"><b>${e8(T('xr.rule.'+r))}</b></td>`:''}<td class="f ${m.sev||'info'}" style="margin:0">${e8(m.label)}${m.text?'<br><span class="muted">'+e8(m.text.slice(0,200))+'</span>':''}</td><td>${markEvIds(m).map(En).filter(Boolean).join(', ')}</td></tr>`).join('')).join('')}</tbody></table>`}}}
  if(o.xref){const P=pivots().filter(p=>p.refs.some(r=>r.k!=='ev'||inE(r.id)));const EE=E.slice(0,40);const M=xMatrix(EE);const L=(S.links||[]);
    h+=`<h2>${N()}. ${e8(T('xr.rp.xref'))}</h2><p class="muted">${e8(T('xr.rp.xrefintro'))}</p>`;
    if(P.length)h+=`<h3>${e8(T('xr.t.pivots'))} (${P.length})</h3><table><thead><tr><th>${e8(T('col.value'))}</th><th>${e8(T('col.type'))}</th><th>${e8(T('xr.where'))}</th></tr></thead><tbody>${P.slice(0,300).map(p=>`<tr><td class="mono">${e8(p.label.slice(0,160))}</td><td>${e8(T('xr.ty.'+p.type))}</td><td>${p.refs.map(r=>r.k==='ev'?En(r.id)+(r.why?' ('+e8(T('role.'+r.why)===('role.'+r.why)?r.why:T('role.'+r.why))+')':''):r.k==='target'?e8(T('app.targets'))+': '+e8(r.id):e8(T('xr.manual'))).filter(Boolean).join(', ')}</td></tr>`).join('')}</tbody></table>`;
    if(EE.length>1){const pairs=[];for(let i=0;i<EE.length;i++)for(let j=i+1;j<EE.length;j++)if(M[i][j].s)pairs.push([i,j,M[i][j]]);pairs.sort((a,b)=>b[2].s-a[2].s);
      if(pairs.length)h+=`<h3>${e8(T('xr.t.matrix'))}</h3><table><thead><tr><th>A</th><th>B</th><th>${e8(T('xr.score'))}</th><th>${e8(T('xr.reasons'))}</th></tr></thead><tbody>${pairs.slice(0,200).map(([i,j,x])=>`<tr><td>E${i+1} ${e8(EE[i].name)}</td><td>E${j+1} ${e8(EE[j].name)}</td><td>${Math.round(x.s*10)/10}</td><td>${e8([...x.why].join(', '))}</td></tr>`).join('')}</tbody></table>`}
    if(L.length)h+=`<h3>${e8(T('xr.t.links'))} (${L.length})</h3><table><thead><tr><th>A</th><th>B</th><th>${e8(T('ins.notes'))}</th><th>${e8(T('cu.actor'))}</th><th>${e8(T('col.time'))}</th></tr></thead><tbody>${L.map(x=>`<tr><td>${e8(x.a.label)}</td><td>${e8(x.b.label)}</td><td>${e8(x.note)}</td><td>${e8(x.by||'')}</td><td class="mono">${e8(new Date(x.created).toISOString().slice(0,16))}</td></tr>`).join('')}</tbody></table>`;
    if(!P.length&&!L.length)h+=`<p class="muted">${e8(T('xr.none'))}</p>`}
  return h}

/* ---------- backup: id remapping and merging a backed-up case into an existing one ---------- */
function remapMeta(m,remap){let js=JSON.stringify(m||{});for(const [o,n] of Object.entries(remap))if(o!==n&&o.length>=8)js=js.split(o).join(n);return JSON.parse(js)}
function mergeMeta(A,B){const a=JSON.parse(JSON.stringify(A||{})),b=B||{};const uniq=(x,y,key)=>{const out=[...(x||[])];const seen=new Set(out.map(key));for(const v of y||[]){const k=key(v);if(!seen.has(k)){seen.add(k);out.push(v)}}return out};
  a.tags=uniq(a.tags,b.tags,x=>x.kind+'|'+x.ref);a.links=uniq(a.links,b.links,x=>[x.a.k+x.a.id,x.b.k+x.b.id].sort().join('|'));a.targets=uniq(a.targets,b.targets,x=>x.type+'|'+x.value);a.watch=uniq(a.watch,b.watch,x=>x);a.hashset=uniq(a.hashset,b.hashset,x=>x.h);
  a.kj=uniq(a.kj,b.kj,x=>x.text);a.cmps=uniq(a.cmps,b.cmps,x=>x.id||JSON.stringify(x));a.mdis=uniq(a.mdis,b.mdis,x=>x);
  a.lens=a.lens||{};for(const [k,L] of Object.entries(b.lens||{}))a.lens[k]=uniq(a.lens[k],L,x=>x.id);a.labev=Object.assign({},b.labev||{},a.labev||{});a.vis=Object.assign({},b.vis||{},a.vis||{});a.lang=Object.assign({},b.lang||{},a.lang||{});a.web=Object.assign({},b.web||{},a.web||{});a.tr=a.tr||{};for(const [k,X] of Object.entries(b.tr||{}))if(!a.tr[k]||(X.updated||0)>(a.tr[k].updated||0))a.tr[k]=X;
  a.ach=a.ach&&a.ach.hyps?a.ach:{hyps:[],cells:{},rows:null};if(b.ach&&b.ach.hyps){const map={};for(const h of b.ach.hyps){const ex=a.ach.hyps.find(x=>x.text===h.text);if(ex)map[h.id]=ex.id;else{a.ach.hyps.push(h);map[h.id]=h.id}}for(const [k,v] of Object.entries(b.ach.cells||{})){const [e,h]=k.split('|');const nk=e+'|'+(map[h]||h);if(!a.ach.cells[nk])a.ach.cells[nk]=v}}
  if(b.bluf&&b.bluf!==a.bluf)a.bluf=a.bluf?a.bluf+'\n\n'+b.bluf:b.bluf;
  a.ev=a.ev||[];for(const e of b.ev||[]){const ex=a.ev.find(x=>x.id===e.id);if(!ex){a.ev.push(e);continue}if(e.notes&&e.notes!==ex.notes)ex.notes=ex.notes?ex.notes+'\n\n— '+e.notes:e.notes;ex.obs=uniq(ex.obs,e.obs,x=>x.ts+'|'+x.text);if(!ex.grade&&e.grade)ex.grade=e.grade;ex.tools=uniq(ex.tools,e.tools,x=>x)}
  return a}
async function mergeBackupCase(c,id,blobs){const existing=await DB.get('kv',caseMetaKey(id))||{};const have=new Map();for(const [k,v] of await caseFiles(id)){if(!v||!v.blob)continue;have.set(await sha('SHA-256',new Uint8Array(await v.blob.arrayBuffer())),k)}
  const remap={};let nf=0,dup=0,miss=0;for(const f of c.files){if(have.has(f.sha256)){remap[f.id]=have.get(f.sha256);dup++;continue}const b=blobs.get(f.sha256);if(!b){miss++;continue}const nk=uid();remap[f.id]=nk;await DB.put('files',nk,{name:f.name,type:f.type,lastModified:f.lastModified,blob:new File([b],f.name,{type:f.type,lastModified:f.lastModified}),case:id});have.set(f.sha256,nk);nf++}
  const merged=mergeMeta(existing,remapMeta(c.meta,remap));merged.custody=existing.custody||[];await DB.put('kv',caseMetaKey(id),merged);return {nf,dup,miss,marks:(merged.tags||[]).length-(existing.tags||[]).length,links:(merged.links||[]).length-((existing.links||[]).length)}}
async function reloadCurrentCase(){clearCaseMemory();Object.keys(WM.wins).forEach(k=>{if(k!=='cases')closeWin(k)});BUS.emit('change');renderDesk();await restore();BUS.emit('targets');BUS.emit('tags');BUS.emit('intel');refreshAll('cases')}
function caseCounts(meta){const m=meta||{};return {marks:(m.tags||[]).length,links:(m.links||[]).length,targets:(m.targets||[]).length,lens:Object.values(m.lens||{}).reduce((a,L)=>a+L.length,0),hyps:m.ach&&m.ach.hyps?m.ach.hyps.length:0}}
BUS.on('links',()=>refreshAll('links'));
