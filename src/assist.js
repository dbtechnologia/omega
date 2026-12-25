/* ================= ASSISTANT — learns from use, suggests next actions and priorities; catalogue; drop on any tool ================= */
const LEARN={data:{v:1,apps:{},kindApp:{},sug:{},seq:{}},last:null,
  async load(){const d=await DB.get('kv','learn');if(d&&d.v)this.data=Object.assign({v:1,apps:{},kindApp:{},sug:{},seq:{}},d)},
  save:debounce(()=>DB.put('kv','learn',LEARN.data),900),
  app(id,arg){const D=this.data;D.apps[id]=(D.apps[id]||0)+1;if(this.last&&this.last!==id){const k=this.last;(D.seq[k]=D.seq[k]||{})[id]=(D.seq[k][id]||0)+1}this.last=id;
    const ev=typeof arg==='string'&&getEv(arg.split('::')[0]);if(ev&&ev.det){const k=ev.det.kind;(D.kindApp[k]=D.kindApp[k]||{})[id]=(D.kindApp[k][id]||0)+1;ev.tools=ev.tools||[];if(!ev.tools.includes(id)){ev.tools.push(id);if(id==='inspector')ev.viewed=true;saveCase()}}this.save()},
  sug(type,what){const s=this.data.sug[type]=this.data.sug[type]||{shown:0,done:0,dis:0};s[what]=(s[what]||0)+1;this.save()},
  weight(type){const s=this.data.sug[type];if(!s)return 1;return clamp((1+s.done*1.2)/(1+s.dis*1.5),0.3,2.4)},
  habit(kind){const m=this.data.kindApp[kind];if(!m)return null;const [a,n]=Object.entries(m).filter(([k])=>!['inspector','evidence','overview'].includes(k)).sort((x,y)=>y[1]-x[1])[0]||[];return n>=3?a:null},
  next(app){const m=this.data.seq[app];if(!m)return [];return Object.entries(m).sort((a,b)=>b[1]-a[1]).slice(0,3).map(x=>x[0])},
  frequent(n=6){return Object.entries(this.data.apps).filter(([k])=>APPS[k]).sort((a,b)=>b[1]-a[1]).slice(0,n).map(x=>x[0])}};
{const _open=openApp;openApp=function(id,arg){try{LEARN.app(id,arg)}catch(e){}return _open(id,arg)}}

/* ---------- catalogue ---------- */
const CATS=['comms','docs','images','audio','video','web','contacts','archives','derived','other'];
const CAT_IC={comms:'mail',docs:'evidence',images:'imagelab',audio:'audiolab',video:'videolab',web:'targets',contacts:'pattern',archives:'hex',derived:'layers',other:'hex'};
function catOf(ev){if(ev.parent)return 'derived';const d=ev.det||{},f=d.fmt,k=d.kind,n=ev.name||'';
  if((ev.R&&ev.R.flags&&ev.R.flags.chat)||f==='eml'||/\.(eml|mbox|msg)$/i.test(n))return 'comms';if(/\.(html?|mhtml?|har|url|webloc)$/i.test(n))return 'web';if(/\.(vcf|ics)$/i.test(n))return 'contacts';
  if(k==='image'||f==='psd')return 'images';if(k==='audio')return 'audio';if(k==='video')return 'video';if(f==='zip'||k==='archive')return 'archives';if(['document','pdf','text'].includes(k))return 'docs';return 'other'}
function autoTags(ev){const tg=[];if(!ev.R)return tg;const s=evScore(ev);if(s<50)tg.push(['sev-high',t('ct.risk')]);else if(s<80)tg.push(['sev-med',t('ct.attention')]);
  if(ev.R.gps)tg.push(['',t('ct.gps')]);const ids=ev.R.ids||[];const dev=ids.filter(i=>i.type==='device').map(i=>i.value);if(dev.length)tg.push(['',dev[0]]);const per=ids.filter(i=>i.type==='person').map(i=>i.value);if(per.length)tg.push(['',per.slice(0,2).join(', ')]);
  const ts=(ev.R.events||[]).map(e=>e.ts).filter(Boolean);if(ts.length)tg.push(['',fmtDate(Math.min(...ts)).slice(0,10)+(Math.max(...ts)-Math.min(...ts)>864e5?' → '+fmtDate(Math.max(...ts)).slice(0,10):'')]);
  const nl=(ev._layers||[]).filter(l=>!l.detect).length;if(nl)tg.push(['sev-low',t('ct.layers',{n:nl})]);if(ev.parent)tg.push(['sev-low',ev.layer?t('ct.isolated'):t('ct.carved')]);return tg}
function catalogue(){const g={};for(const ev of S.evidence){const c=catOf(ev);(g[c]=g[c]||[]).push(ev)}return CATS.filter(c=>g[c]).map(c=>[c,g[c]])}
/* background deep pass: identify layers and indicators for every new item */
const AUTO={q:[],run:false,async push(ev){if(S.settings.autoDeep===false)return;this.q.push(ev);if(this.run)return;this.run=true;
  while(this.q.length){const e=this.q.shift();if(!S.evidence.includes(e))continue;try{if(!(['audio','video'].includes(e.det&&e.det.kind)&&e.size>40e6))await extractLayers(e);await sunCheck(e)}catch(x){}await new Promise(r=>setTimeout(r,30))}
  this.run=false;refreshAll('assist');BUS.emit('change')}};

/* ---------- suggestions ---------- */
function simName(a,b){const n=s=>s.toLowerCase().replace(/\.[^.]+$/,'').replace(/[_\-\s.]+/g,' ').replace(/\b(v|ver|versao|version|rev|final|copia|copy|original|editad[ao]|edited|new|novo|old|antigo)\b/g,'').replace(/\d+/g,'#').trim();const x=n(a),y=n(b);if(!x||!y)return 0;if(x===y)return 1;return 1-levCap(x,y)/Math.max(x.length,y.length)}
function levCap(a,b){if(a.length>60||b.length>60)return Math.abs(a.length-b.length)+10;const d=[...Array(b.length+1).keys()];for(let i=1;i<=a.length;i++){let p=d[0];d[0]=i;for(let j=1;j<=b.length;j++){const q=d[j];d[j]=Math.min(d[j]+1,d[j-1]+1,p+(a[i-1]===b[j-1]?0:1));p=q}}return d[b.length]}
function suggestions(){const out=[];const E=S.evidence.filter(e=>e.R);const A=S.assist||{dismissed:[],done:[]};
  const add=(type,key,sev,title,text,act)=>{const id=type+':'+key;if(A.dismissed.includes(id)||A.done.includes(id))return;out.push({id,type,sev,prio:({high:90,med:60,low:35,info:18}[sev])*LEARN.weight(type),title,text,act})};
  for(const e of E){const F=allFindings(e);const keys=F.map(f=>f.key);const hi=F.filter(f=>f.sev==='high');const tools=e.tools||[];
    if(keys.includes('hash_bad')||keys.includes('watch_hit'))add('alert',e.id,'high',t('as.alert',{n:e.name}),t('as.alertd'),{app:'inspector',arg:e.id});
    if(hi.length&&!e.viewed)add('review',e.id,'high',t('as.review',{n:e.name,c:hi.length}),hi.slice(0,2).map(f=>t('f.'+f.key,f.p||{})).join(' · '),{app:'inspector',arg:e.id});
    if(e.det.kind==='image'&&!tools.includes('imagelab')&&keys.some(k=>['thumb_diff','clone','edit_sw','dims_diff','exif_mod_diff','ai_gen','xmp_hist','frozen'].includes(k)))add('imagelab',e.id,'med',t('as.imagelab',{n:e.name}),t('as.imagelabd'),{app:'imagelab',arg:e.id});
    const lyKey=keys.find(k=>['psd_hidden','pdf_incr','pdf_sig_after','xmp_hist','media_elst'].includes(k)||/^off_(track|rev)/.test(k));if(lyKey&&!tools.includes('layers'))add('layers',e.id,'med',t('as.layers',{n:e.name}),t('f.'+lyKey,(F.find(f=>f.key===lyKey)||{}).p||{}),{app:'layers',arg:e.id});
    else if((e._layers||[]).filter(l=>l.overlay).length&&!tools.includes('layers'))add('layers',e.id,'low',t('as.layers',{n:e.name}),t('as.layersd',{n:(e._layers||[]).filter(l=>l.overlay).length}),{app:'layers',arg:e.id});
    if(e.det.kind==='audio'&&keys.includes('audio_disc')&&!tools.includes('layers'))add('isolate',e.id,'med',t('as.isolate',{n:e.name}),t('as.isolated'),{app:'layers',arg:e.id,sel:'@iso'});
    const hb=LEARN.habit(e.det.kind);if(hb&&!tools.includes(hb)&&APPS[hb])add('habit',e.id+hb,'info',t('as.habit',{n:e.name,a:t('app.'+hb)}),t('as.habitd',{k:t('kind.'+e.det.kind)}),{app:hb,arg:e.id})}
  for(let i=0;i<E.length;i++)for(let j=i+1;j<E.length;j++){const a=E[i],b=E[j];if(a.det.kind!==b.det.kind||a.parent===b.id||b.parent===a.id)continue;if(a.hashes&&b.hashes&&a.hashes.sha256===b.hashes.sha256)continue;if(simName(a.name,b.name)>=0.75){const [x,y]=a.added<=b.added?[a,b]:[b,a];add('compare',x.id+y.id,'med',t('as.compare',{a:x.name,b:y.name}),t('as.compared'),{app:'compare',a:x.id,b:y.id})}if(out.length>80)break}
  try{const ind=collectIndicators();const known=new Set(S.targets.map(x=>targetKey(x.type,x.value)));const fresh=ind.filter(x=>!known.has(targetKey(x.type,x.value)));if(fresh.length)add('targets','ind'+fresh.length,fresh.length>5?'med':'low',t('as.targets',{n:fresh.length}),fresh.slice(0,3).map(x=>x.value).join(' · '),{app:'targets'})}catch(e){}
  if(E.length>=3&&E.filter(e=>!e.grade).length>=E.length*0.6)add('grade','g','low',t('as.grade',{n:E.filter(e=>!e.grade).length}),t('as.graded'),{app:'inspector',arg:(E.find(e=>!e.grade)||E[0]).id});
  if(E.length>=3&&S.ach.hyps.length<2)add('ach','h','low',t('as.ach'),t('as.achd'),{app:'ach'});
  const nHi=E.reduce((s,e)=>s+allFindings(e).filter(f=>f.sev==='high').length,0);if(nHi&&!S.bluf)add('bluf','b','med',t('as.bluf'),t('as.blufd',{n:nHi}),{app:'report'});
  const nEv=E.reduce((s,e)=>s+e.R.events.length,0);if(nEv>20&&!(LEARN.data.apps.timeline>0))add('timeline','t','low',t('as.timeline',{n:nEv}),t('as.timelined'),{app:'timeline'});
  if(E.length>=3&&!(LEARN.data.apps.graph>0))add('graph','gr','low',t('as.graph'),t('as.graphd'),{app:'graph'});
  const lastSnap=VAULT.history.length?VAULT.history[VAULT.history.length-1].stats.custody:0;if(E.length&&(!VAULT.history.length||S.custody.length-lastSnap>=8))add('vault','v'+Math.floor(S.custody.length/8),VAULT.history.length?'low':'med',t(VAULT.history.length?'as.vault2':'as.vault'),t('as.vaultd'),{app:'vault'});
  const lb=LEARN.data.lastBackup||0;if(E.length&&Date.now()-lb>7*864e5)add('backup','bk'+Math.floor(Date.now()/(7*864e5)),'low',t('as.backup'),lb?t('as.backupd',{d:fmtDate(lb)}):t('as.backupnever'),{app:'cases'});
  return out.sort((a,b)=>b.prio-a.prio)}
const SEEN=new Set();
function runSuggestion(s){LEARN.sug(s.type,'done');S.assist.done.push(s.id);saveCase();const a=s.act||{};
  if(a.app==='compare'){const w=openApp('compare');w.a=a.a;w.b=a.b;w.res=null;renderWin('compare')}else{const w=openApp(a.app,a.arg);if(a.sel&&w){w.sel=a.sel;renderWin(a.app)}}refreshAll('assist')}
function dismissSuggestion(id){const s=suggestions().find(x=>x.id===id);if(s)LEARN.sug(s.type,'dis');S.assist.dismissed.push(id);saveCase();refreshAll('assist')}
function assistHTML(max=6,compact){if(S.settings.assist===false)return '';const L=suggestions().slice(0,max);L.forEach(s=>{if(!SEEN.has(s.id)){SEEN.add(s.id);LEARN.sug(s.type,'shown')}});
  if(!L.length)return compact?'':`<div class="assist empty-a"><b>${icon('about')} ${esc(t('as.title'))}</b><p class="small muted">${esc(S.evidence.length?t('as.allclear'):t('as.start'))}</p></div>`;
  return `<div class="assist">${compact?'':`<div class="row"><b class="grow">${icon('about')} ${esc(t('as.title'))}</b><span class="small muted">${esc(t('as.learn'))}</span></div>`}<ol class="sugs">${L.map((s,i)=>`<li class="sug sv-${s.sev}"><span class="pr">${i+1}</span><div class="grow"><b>${esc(s.title)}</b>${compact?'':`<div class="small muted">${esc(s.text||'')}</div>`}</div><button class="btn sm pri" data-sugrun="${esc(s.id)}">${esc(t('as.go'))}</button>${compact?'':`<button class="btn sm" data-sugdis="${esc(s.id)}" title="${esc(t('as.dismiss'))}">✕</button>`}</li>`).join('')}</ol></div>`}
function bindAssist(root){$$('[data-sugrun]',root).forEach(b=>b.onclick=e=>{e.stopPropagation();const s=suggestions().find(x=>x.id===b.dataset.sugrun);if(s){closeStart();runSuggestion(s)}});$$('[data-sugdis]',root).forEach(b=>b.onclick=e=>{e.stopPropagation();dismissSuggestion(b.dataset.sugdis)})}
BUS.on('assist',()=>refreshAll('assist'));

/* ---------- drop files on any tool: added as evidence, then handed to that tool ---------- */
const DROP_TO={lens:(w,ids)=>{const i=ids.find(x=>['image','video'].includes((getEv(x).det||{}).kind));if(i){w.arg=i;w.t=0}},inspector:(w,ids)=>{w.arg=ids[0];S.sel=ids[0]},layers:(w,ids)=>{w.arg=ids[0];w.sel=null},imagelab:(w,ids)=>{w.arg=ids.find(i=>(getEv(i).det||{}).kind==='image')||ids[0];w.base=null},audiolab:(w,ids)=>{w.arg=ids.find(i=>(getEv(i).det||{}).kind==='audio')||ids[0];w.res=null},
  videolab:(w,ids)=>{w.arg=ids.find(i=>(getEv(i).det||{}).kind==='video')||ids[0];w.res=null},hex:(w,ids)=>{w.arg=ids[0]},timeline:(w,ids)=>{w.arg='ev:'+ids[0]},
  compare:(w,ids)=>{if(ids.length>=2){w.a=ids[0];w.b=ids[1]}else{w.b=ids[0]}w.res=null;w.lyl=false},map:()=>{},graph:()=>{},pattern:()=>{},search:()=>{},ach:()=>{},targets:()=>{},report:(w,ids)=>{if(w.o)w.o.ev=[...new Set([...(w.o.ev||[]),...ids])]}};
async function dropOnWindow(id,files){const fl=Array.from(files);if(id==='vault'&&fl.length===1){vaultOpen({file:fl[0],handle:null});return}if(id==='cases'&&fl.length===1&&detectType(new Uint8Array(await fl[0].slice(0,64).arrayBuffer()),fl[0].name).fmt==='bin'){importBackup({file:fl[0],handle:null});return}
  if((id==='search'||id==='weblab')&&fl.every(f=>/\.(txt|csv|md5|sha1|sha256|hash|lst)$/i.test(f.name))&&WM.wins.weblab&&WM.wins.weblab.mode==='search'&&WM.wins.weblab.sw.tab==='hash'){const tx=(await Promise.all(fl.map(f=>f.text()))).join('\n');const L=parseHashList(tx,'bad',fl[0].name);const have=new Set(S.hashset.map(x=>x.h));S.hashset.push(...L.filter(x=>!have.has(x.h)));logC('c.hashset','',fl[0].name+' · '+L.length);saveCase();BUS.emit('intel');toast(t('se.himported',{n:L.length}));return}
  const before=new Set(S.evidence.map(e=>e.id));const p=addFiles(fl);await new Promise(r=>setTimeout(r,60));const ids=S.evidence.filter(e=>!before.has(e.id)).map(e=>e.id);if(!ids.length)return;
  const w=WM.wins[id];if(w&&DROP_TO[id]){DROP_TO[id](w,ids);focusWin(id)}await p;if(WM.wins[id])renderWin(id)}
function dropLabel(id){return t('dz.to',{a:t('app.'+id)})}
