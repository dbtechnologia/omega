/* ================= CASES — several investigations side by side + complete backup ================= */
const CASES={list:[],cur:null,busy:false};const LEGACY='c-legacy';
const caseMetaKey=id=>id===LEGACY?'case':'case:'+id;
const fileBelongs=(v,id)=>((v&&v.case)||LEGACY)===id;
async function casesInit(){let list=await DB.get('kv','cases');if(!Array.isArray(list)||!list.length){list=[{id:LEGACY,title:S.settings.caseTitle||'',caseNo:S.settings.caseNo||'',org:S.settings.org||'',created:Date.now(),updated:Date.now(),n:0,high:0,color:0}];await DB.put('kv','cases',list)}
  CASES.list=list;let cur=null;try{cur=localStorage.getItem('omega.case')}catch(e){}if(!list.find(c=>c.id===cur))cur=list[0].id;CASES.cur=cur;applyCaseInfo()}
function curCase(){return CASES.list.find(c=>c.id===CASES.cur)||CASES.list[0]}
function caseName(c){return (c&&(c.title||c.caseNo))||t('cs.untitled')}
function applyCaseInfo(){const c=curCase();if(!c)return;S.settings.caseTitle=c.title||'';S.settings.caseNo=c.caseNo||'';if(c.org)S.settings.org=c.org}
function syncCaseInfo(){const c=curCase();if(!c)return;c.title=S.settings.caseTitle||'';c.caseNo=S.settings.caseNo||'';c.org=S.settings.org||'';c.updated=Date.now();c.n=S.evidence.length;
  c.high=S.evidence.reduce((a,e)=>a+(e.R?allFindings(e).filter(f=>f.sev==='high').length:0),0);c.size=S.evidence.reduce((a,e)=>a+(e.size||0),0);DB.put('kv','cases',CASES.list)}
function caseMeta(){return {targets:S.targets,tags:S.tags,watch:S.watch,hashset:S.hashset,ach:S.ach,bluf:S.bluf,kj:S.kj,graphImg:S.graphImg,custody:S.custody,cmps:S.cmps,assist:S.assist,lens:S.lens,links:S.links||[],mdis:S.mdis||[],tr:S.tr||{},labev:S.labev||{},vis:S.vis||{},lang:S.lang||{},web:S.web||{},intel:S.intel||[],
  ev:S.evidence.map(e=>({id:e.id,notes:e.notes||'',obs:e.obs||[],added:e.added,grade:e.grade||null,parent:e.parent||null,poff:e.poff,layer:e.layer||null,viewed:!!e.viewed,tools:e.tools||[]}))}}
async function saveCaseNow(){await DB.put('kv',caseMetaKey(CASES.cur),caseMeta());syncCaseInfo()}
async function caseFiles(id){return (await DB.all('files')).filter(([k,v])=>fileBelongs(v,id))}
async function caseClearFiles(id){for(const [k] of await caseFiles(id))await DB.del('files',k)}
function clearCaseMemory(){for(const ev of S.evidence){if(ev.url)URL.revokeObjectURL(ev.url);if(ev.thumbURL)URL.revokeObjectURL(ev.thumbURL)}S.evidence.length=0;
  Object.assign(S,{custody:[],targets:[],tags:[],watch:[],hashset:[],ach:{hyps:[],cells:{},rows:null},bluf:'',kj:[],graphImg:null,cmps:[],assist:{dismissed:[],done:[]},lens:{},links:[],mdis:[],tr:{},labev:{},vis:{},lang:{},web:{},intel:[],sel:null});
  try{TCACHE.clear();WCACHE.clear()}catch(e){}Object.assign(VAULT,{name:null,handle:null,key:null,salt:null,history:[],blobs:new Map(),opened:null,savedAt:null})}
async function switchCase(id,keepWin){if(CASES.busy||id===CASES.cur&&!keepWin)return;if(S.evidence.some(e=>e.status==='queue'||e.status==='busy')){toast(t('vt.wait'));return}
  CASES.busy=true;try{await saveCaseNow();clearCaseMemory();Object.keys(WM.wins).forEach(k=>{if(k!=='cases')closeWin(k)});CASES.cur=id;try{localStorage.setItem('omega.case',id)}catch(e){}applyCaseInfo();saveSettings();
    BUS.emit('change');renderDesk();await restore();BUS.emit('targets');BUS.emit('tags');BUS.emit('intel');BUS.emit('vault');refreshAll('cases');toast(t('cs.opened',{n:caseName(curCase())}))}finally{CASES.busy=false}}
async function newCase(o={}){const c={id:'c-'+uid(),title:o.title||'',caseNo:o.caseNo||'',org:o.org||S.settings.org||'',created:Date.now(),updated:Date.now(),n:0,high:0,color:CASES.list.length%6};CASES.list.push(c);await DB.put('kv','cases',CASES.list);await switchCase(c.id);
  logC('c.casenew','',caseName(c));return c}
async function deleteCase(id){if(CASES.list.length<2){toast(t('cs.last'));return}const c=CASES.list.find(x=>x.id===id);if(!c)return;await caseClearFiles(id);await DB.del('kv',caseMetaKey(id));CASES.list=CASES.list.filter(x=>x.id!==id);await DB.put('kv','cases',CASES.list);
  if(id===CASES.cur)await switchCase(CASES.list[0].id,true);refreshAll('cases');toast(t('cs.deleted',{n:caseName(c)}))}
async function duplicateCase(id){await saveCaseNow();const src=CASES.list.find(x=>x.id===id);const meta=await DB.get('kv',caseMetaKey(id))||{};const files=await caseFiles(id);const nid='c-'+uid();const map={};
  for(const [k,v] of files){const nk=uid();map[k]=nk;await DB.put('files',nk,{...v,case:nid})}const m2=JSON.parse(JSON.stringify(meta));(m2.ev||[]).forEach(e=>{e.id=map[e.id]||e.id;if(e.parent)e.parent=map[e.parent]||e.parent});
  await DB.put('kv',caseMetaKey(nid),m2);CASES.list.push({...src,id:nid,title:(src.title||src.caseNo||t('cs.untitled'))+' ('+t('cs.copy')+')',created:Date.now(),updated:Date.now()});await DB.put('kv','cases',CASES.list);refreshAll('cases');toast(t('cs.duplicated'))}

/* ---------- complete backup (all cases, settings, learning) in the encrypted Omega container ---------- */
async function vPackAny(man,blobMap){const enc=new TextEncoder();const index={};let off=0;const parts=[];for(const [h,b] of blobMap){index[h]={off,len:b.size};parts.push(b);off+=b.size}
  const mj=enc.encode(JSON.stringify({...man,index}));const mg=enc.encode(VMAGIC);const head=new Uint8Array(mg.length+4);head.set(mg);new DataView(head.buffer).setUint32(mg.length,mj.length);
  const comp=await streamBytes(new Blob([head,mj,...parts]),new CompressionStream('deflate-raw'));const unit=65536;const total=Math.ceil((comp.length+8)/unit+1+Math.floor(Math.random()*12))*unit;const plain=new Uint8Array(total);
  for(let p=0;p<total;p+=65536)crypto.getRandomValues(plain.subarray(p,Math.min(total,p+65536)));const dv=new DataView(plain.buffer);dv.setUint32(0,Math.floor(comp.length/4294967296));dv.setUint32(4,comp.length>>>0);plain.set(comp,8);return plain}
async function vUnpackAny(plain){const dv=new DataView(plain.buffer,plain.byteOffset);const len=dv.getUint32(0)*4294967296+dv.getUint32(4);if(len<=0||len>plain.length-8)throw new Error('format');
  const raw=await streamBytes(new Blob([plain.subarray(8,8+len)]),new DecompressionStream('deflate-raw'));const mg=new TextEncoder().encode(VMAGIC).length;if(new TextDecoder().decode(raw.subarray(0,mg))!==VMAGIC)throw new Error('format');
  const ml=new DataView(raw.buffer,raw.byteOffset).getUint32(mg);const man=JSON.parse(new TextDecoder().decode(raw.subarray(mg+4,mg+4+ml)));const base=mg+4+ml;const blobs=new Map();for(const [h,x] of Object.entries(man.index||{}))blobs.set(h,new Blob([raw.subarray(base+x.off,base+x.off+x.len)]));return {man,blobs}}
async function backupAll(){if(S.evidence.some(e=>e.status==='queue'||e.status==='busy')){toast(t('vt.wait'));return}
  const d=new Date();const stamp=d.getFullYear()+String(d.getMonth()+1).padStart(2,'0')+String(d.getDate()).padStart(2,'0')+'-'+String(d.getHours()).padStart(2,'0')+String(d.getMinutes()).padStart(2,'0');
  const r=await vPassDialog({title:t('bk.title'),text:t('bk.text',{n:CASES.list.length}),ok:t('bk.create'),confirm:true,name:'omega-backup-'+stamp+'.omega'});if(!r)return;
  const stop=vBusy(t('bk.working'));try{await saveCaseNow();const all=await DB.all('files');const blobs=new Map();const cases=[];let nf=0,bytes=0;
    for(const c of CASES.list){const meta=await DB.get('kv',caseMetaKey(c.id))||{};const files=[];for(const [k,v] of all){if(!fileBelongs(v,c.id)||!v||!v.blob)continue;const u8=new Uint8Array(await v.blob.arrayBuffer());const h=await sha('SHA-256',u8);blobs.set(h,v.blob);files.push({id:k,name:v.name,type:v.type||'',lastModified:v.lastModified||0,size:u8.length,sha256:h});nf++;bytes+=u8.length}
      const vault=c.id===CASES.cur&&VAULT.history.length?null:null;cases.push({info:c,meta,files,vault,summary:caseCounts(meta)})}
    const learn=await DB.get('kv','learn');const vstored=await DB.get('kv','vault');
    const man={v:1,type:'backup',app:APP_VERSION,created:Date.now(),by:S.settings.investigator||'',cases,settings:S.settings,learn:learn||null,stats:{cases:cases.length,files:nf,bytes,unique:blobs.size}};
    const salt=crypto.getRandomValues(new Uint8Array(16));const key=await vKey(r.pass,salt);const plain=await vPackAny(man,blobs);const out=await vEncrypt(key,salt,plain);plain.fill(0);
    await download(r.name,out,'application/octet-stream');const fh=await sha('SHA-256',new Uint8Array(await out.arrayBuffer()));
    await logC('c.backup','',t('bk.log',{c:cases.length,f:nf,b:fmtSize(bytes),h:fh}));DB.put('kv','lastBackup',{ts:Date.now(),name:r.name,cases:cases.length,files:nf});LEARN.data.lastBackup=Date.now();LEARN.save();toast(t('bk.done',{c:cases.length,f:nf}));refreshAll('cases');return true}
  catch(e){console.error(e);toast(t('bk.fail'));return false}finally{stop()}}
async function importBackup(src){const pick=src||await vaultPickFile();if(!pick)return;const u8=new Uint8Array(await pick.file.arrayBuffer());if(u8.length<60){toast(t('vt.notvault'));return}
  let man,blobs;for(let attempt=0;attempt<6;attempt++){const r=attempt===0?{pass:VOPEN,auto:true}:await vPassDialog({title:t('bk.importtitle'),text:t('vt.opentext',{name:pick.file.name}),ok:t('vt.unlock')});if(!r)return;const stop=vBusy(t('vt.opening'));
    try{const key=await vKey(r.pass,u8.slice(0,16));const plain=await vDecrypt(key,u8);const x=await vUnpackAny(plain);man=x.man;blobs=x.blobs;stop();break}catch(e){stop();if(r.auto)continue;if(String(e&&e.name)==='OperationError'){toast(t('vt.badpass'));continue}toast(t('vt.notvault'));return}}
  if(!man)return;if(man.history&&!man.type){toast(t('bk.isvault'));return vaultOpen(pick)}if(man.type!=='backup'){toast(t('vt.notvault'));return}
  const stop2=vBusy(t('bk.verifying'));const bad=new Set();for(const [h,b] of blobs){const got=await sha('SHA-256',new Uint8Array(await b.arrayBuffer()));if(got!==h)bad.add(h)}stop2();
  const sel=await new Promise(res=>{const ov=showOverlay(`<div class="col" style="padding:16px;gap:10px;max-width:680px">
    <p class="small" style="margin:0">${esc(t('bk.found',{c:man.cases.length,f:man.stats.files,b:fmtSize(man.stats.bytes),d:fmtDate(man.created),by:man.by||'—'}))}</p>
    <p class="small" style="margin:0">${bad.size?`<span class="tag sev-high">${esc(t('bk.bad',{n:bad.size}))}</span>`:`<span class="tag sev-ok">✓ ${esc(t('bk.verified',{n:blobs.size}))}</span>`}</p>
    <div class="col" style="gap:4px;max-height:40vh;overflow:auto">${man.cases.map((c,i)=>{const exists=CASES.list.some(x=>x.id===c.info.id);return `<label class="row card" style="padding:8px"><input type="checkbox" data-bc="${i}" checked><div class="grow"><b>${esc(caseName(c.info))}</b><div class="small muted">${esc(c.info.caseNo||'')} · ${c.files.length} ${esc(t('cs.files'))} · ${(sm=>`${sm.marks} ★ · ${sm.links} ⟷ · ${sm.targets} ◎`)(caseCounts(c.meta))} · ${esc(fmtDate(c.info.updated))}${exists?' · <span class="tag sev-med">'+esc(t('bk.exists'))+'</span>':''}</div></div></label>`}).join('')}</div>
    <label class="f">${esc(t('bk.mode'))}<select class="in" id="bkm"><option value="merge">${esc(t('bk.m.merge'))}</option><option value="add">${esc(t('bk.m.add'))}</option><option value="replace">${esc(t('bk.m.replace'))}</option><option value="all">${esc(t('bk.m.all'))}</option></select></label>
    <label class="row small"><input type="checkbox" id="bks"> ${esc(t('bk.withsettings'))}</label>
    <div class="row"><span class="grow"></span><button class="btn" id="bkc">${esc(t('ui.cancel'))}</button><button class="btn pri" id="bko">${icon('plus')} ${esc(t('bk.import'))}</button></div></div>`,t('bk.importtitle'));
    $('#bkc',ov).onclick=()=>{ov.remove();res(null)};ov.querySelector('.x').onclick=()=>{ov.remove();res(null)};
    $('#bko',ov).onclick=()=>{const idx=$$('[data-bc]',ov).filter(x=>x.checked).map(x=>+x.dataset.bc);const mode=$('#bkm',ov).value,st=$('#bks',ov).checked;ov.remove();res({idx,mode,st})}});
  if(!sel||!sel.idx.length)return;const stop3=vBusy(t('bk.importing'));let nc=0,nf=0,miss=0;let firstId=null;
  try{await saveCaseNow();if(sel.mode==='all'){for(const c of CASES.list){await caseClearFiles(c.id);await DB.del('kv',caseMetaKey(c.id))}CASES.list=[]}
    for(const i of sel.idx){const c=man.cases[i];let id=c.info.id;const exists=CASES.list.find(x=>x.id===id);
      if(exists&&sel.mode==='merge'){const r=await mergeBackupCase(c,id,blobs);nf+=r.nf;miss+=r.miss;nc++;firstId=firstId||id;if(id===CASES.cur)sel.reload=true;await logC('c.backupmerge','',t('bk.mergelog',{n:caseName(exists),f:r.nf,d:r.dup,m:r.marks,l:r.links}));continue}
      if(exists&&sel.mode==='replace'){await caseClearFiles(id);await DB.del('kv',caseMetaKey(id));CASES.list=CASES.list.filter(x=>x.id!==id)}else if(exists)id='c-'+uid();
      const remap={};for(const f of c.files){const b=blobs.get(f.sha256);if(!b){miss++;continue}const nk=id===c.info.id?f.id:uid();remap[f.id]=nk;await DB.put('files',nk,{name:f.name,type:f.type,lastModified:f.lastModified,blob:new File([b],f.name,{type:f.type,lastModified:f.lastModified}),case:id});nf++}
      const m2=remapMeta(c.meta,remap);await DB.put('kv',caseMetaKey(id),m2);
      CASES.list.push({...c.info,id,title:c.info.title+(id!==c.info.id?' ('+t('bk.imported')+')':'')});firstId=firstId||id;nc++}
    if(sel.st){if(man.settings){const keep={caseTitle:S.settings.caseTitle,caseNo:S.settings.caseNo};Object.assign(S.settings,man.settings,keep);saveSettings()}if(man.learn){await DB.put('kv','learn',man.learn);LEARN.data=man.learn}}
    await DB.put('kv','cases',CASES.list);stop3();
    if(sel.mode==='all'||!CASES.list.find(x=>x.id===CASES.cur)){CASES.cur=null;await switchCase(firstId,true)}else if(sel.reload){await reloadCurrentCase();await logC('c.backupin','',t('bk.login',{c:nc,f:nf,name:pick.file.name,bad:bad.size,miss}))}else{await logC('c.backupin','',t('bk.login',{c:nc,f:nf,name:pick.file.name,bad:bad.size,miss}));refreshAll('cases')}
    toast(t('bk.imported_n',{c:nc,f:nf}));if(bad.size||miss)toast(t('bk.warn',{b:bad.size,m:miss}))}catch(e){console.error(e);stop3();toast(t('bk.fail'))}}

/* ---------- CASES APP ---------- */
IC.cases='<path d="M3 7h6l2 2h10v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/><path d="M3 7V5a1 1 0 0 1 1-1h5l2 2"/><path d="M12 12.5v4M10 14.5h4"/>';
const CASE_COLORS=['#b8862f','#8f2c45','#4f7a5a','#4e6a9a','#7a4f8f','#9a6a3a'];
APPS.cases={icon:'cases',w:980,h:720,on:['change','lang','cases','custody'],render(c,w){const q=(w.q||'').toLowerCase();const list=CASES.list.filter(x=>!q||(caseName(x)+' '+(x.caseNo||'')+' '+(x.org||'')).toLowerCase().includes(q)).sort((a,b)=>(b.id===CASES.cur)-(a.id===CASES.cur)||b.updated-a.updated);
  c.innerHTML=`<div class="row" style="margin-bottom:10px"><input class="in grow" id="csq" placeholder="${esc(t('cs.search'))}" value="${esc(w.q||'')}"><button class="btn pri" id="csnew">${icon('plus')} ${esc(t('cs.new'))}</button></div>
   <div class="row" style="margin-bottom:12px"><button class="btn gold" id="csbk">${icon('vault')} ${esc(t('bk.create'))}</button><button class="btn" id="csimp">${icon('evidence')} ${esc(t('bk.importbtn'))}</button><button class="btn" id="csvault">${icon('vault')} ${esc(t('app.vault'))}</button><span class="grow"></span><span class="small muted" id="cslast"></span></div>
   <div class="casegrid">${list.map(x=>{const cur=x.id===CASES.cur;return `<div class="casecard${cur?' on':''}" style="--cc:${CASE_COLORS[x.color||0]}"><div class="row"><span class="casedot"></span><b class="grow">${esc(caseName(x))}</b>${cur?`<span class="tag sev-ok">${esc(t('cs.current'))}</span>`:''}</div>
     <div class="small muted">${esc(x.caseNo||'—')}${x.org?' · '+esc(x.org):''}</div><div class="small">${x.n||0} ${esc(t('cs.files'))}${x.size?' · '+fmtSize(x.size):''}${x.high?` · <span style="color:var(--high)">${x.high} ${esc(t('sev.high'))}</span>`:''}</div><div class="small muted">${esc(t('cs.updated'))}: ${esc(fmtDate(x.updated))}</div>
     <div class="row" style="margin-top:6px">${cur?'':`<button class="btn sm pri" data-csopen="${x.id}">${esc(t('cs.open'))}</button>`}<button class="btn sm" data-csedit="${x.id}">${esc(t('cs.edit'))}</button><button class="btn sm" data-csdup="${x.id}">${esc(t('cs.duplicate'))}</button><button class="btn sm" data-csdel="${x.id}">${icon('trash')}</button></div></div>`}).join('')}</div>
   <p class="small muted" style="margin-top:12px">${esc(t('cs.help'))}</p>`;
  const inp=$('#csq',c);inp.oninput=()=>{const p=inp.selectionStart;w.q=inp.value;renderWin('cases');const n=$('#csq');if(n){n.focus();n.setSelectionRange(p,p)}};
  $('#csnew',c).onclick=()=>this.edit(null);$('#csbk',c).onclick=backupAll;$('#csimp',c).onclick=()=>importBackup();$('#csvault',c).onclick=()=>openApp('vault');
  DB.get('kv','lastBackup').then(b=>{const el=$('#cslast',c);if(el)el.textContent=b?t('bk.last',{d:fmtDate(b.ts),c:b.cases,f:b.files}):t('bk.never')});
  $$('[data-csopen]',c).forEach(b=>b.onclick=()=>switchCase(b.dataset.csopen));$$('[data-csedit]',c).forEach(b=>b.onclick=()=>this.edit(b.dataset.csedit));$$('[data-csdup]',c).forEach(b=>b.onclick=()=>duplicateCase(b.dataset.csdup));
  $$('[data-csdel]',c).forEach(b=>b.onclick=async()=>{const x=CASES.list.find(y=>y.id===b.dataset.csdel);if(await vConfirm(t('cs.delconf',{n:caseName(x),f:x.n||0}),t('cs.delete'),t('cs.delete')))deleteCase(x.id)})},
edit(id){const x=id?CASES.list.find(y=>y.id===id):{title:'',caseNo:'',org:S.settings.org||'',color:CASES.list.length%6};const ov=showOverlay(`<form class="col" id="cef" style="padding:16px;gap:10px;min-width:min(440px,86vw)">
   <label class="f">${esc(t('set.casetitle'))}<input class="in" name="title" value="${esc(x.title||'')}" required></label><label class="f">${esc(t('set.caseno'))}<input class="in" name="caseNo" value="${esc(x.caseNo||'')}"></label><label class="f">${esc(t('set.org'))}<input class="in" name="org" value="${esc(x.org||'')}"></label>
   <div class="row">${CASE_COLORS.map((col,i)=>`<label class="row"><input type="radio" name="color" value="${i}"${(x.color||0)===i?' checked':''}><span class="casedot" style="--cc:${col}"></span></label>`).join('')}</div>
   <div class="row"><span class="grow"></span><button class="btn" type="button" id="cec">${esc(t('ui.cancel'))}</button><button class="btn pri" type="submit">${esc(id?t('ui.save'):t('cs.create'))}</button></div></form>`,id?t('cs.edit'):t('cs.new'));
  setTimeout(()=>$('[name=title]',ov).focus(),50);$('#cec',ov).onclick=()=>ov.remove();
  $('#cef',ov).onsubmit=async e=>{e.preventDefault();const fd=Object.fromEntries(new FormData(e.target));fd.color=+fd.color||0;ov.remove();if(!id){await newCase(fd);return}Object.assign(x,fd,{updated:Date.now()});if(id===CASES.cur){applyCaseInfo();saveSettings()}await DB.put('kv','cases',CASES.list);renderDesk();refreshAll('cases');refreshAll('settings')}}};
BUS.on('cases',()=>refreshAll('cases'));
