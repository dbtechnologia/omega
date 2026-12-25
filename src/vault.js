/* ================= OMEGA VAULT — encrypted case file with version history =================
   File layout (every byte is indistinguishable from random data — no header, no signature, no extension check):
     salt(16) · baseIV(12) · AES-256-GCM chunks (4 MiB plaintext each, 16-byte tag, IV = baseIV ⊕ index,
     additional data = index + last-chunk flag, so chunks cannot be removed, reordered or truncated).
   Key: PBKDF2-SHA-256 (600 000 iterations) from the passphrase. Plaintext: length · deflate(container) · random padding.
   Container: manifest (history of hash-chained snapshots) + every evidence file stored once (deduplicated by SHA-256). */
const VK_ITER=600000,VCHUNK=4*1024*1024,VMAGIC='ΩVLT1';
/* files saved without a password are encrypted with this built-in key: any copy of Omega opens them, other software cannot */
const VOPEN='Ω·omega-open-vault·v1';
const VAULT={name:null,handle:null,key:null,salt:null,history:[],blobs:new Map(),opened:null,savedAt:null,dirty:false};
async function vKey(pass,salt){const base=await crypto.subtle.importKey('raw',new TextEncoder().encode(pass.normalize('NFKC')),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:VK_ITER,hash:'SHA-256'},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
function vIV(base,i){const iv=base.slice();const d=new DataView(iv.buffer);d.setUint32(8,(d.getUint32(8)^i)>>>0);return iv}
function vAAD(i,last){return new Uint8Array([i>>>24&255,i>>>16&255,i>>>8&255,i&255,last?1:0])}
async function streamBytes(blob,ts){const s=blob.stream().pipeThrough(ts);return new Uint8Array(await new Response(s).arrayBuffer())}
async function vEncrypt(key,salt,plain){const iv=crypto.getRandomValues(new Uint8Array(12));const n=Math.max(1,Math.ceil(plain.length/VCHUNK));const parts=[salt,iv];
  for(let i=0;i<n;i++){const ch=plain.subarray(i*VCHUNK,Math.min(plain.length,(i+1)*VCHUNK));parts.push(new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv:vIV(iv,i),additionalData:vAAD(i,i===n-1)},key,ch)))}
  return new Blob(parts,{type:'application/octet-stream'})}
async function vDecrypt(key,u8){const iv=u8.slice(16,28),body=u8.subarray(28);const C=VCHUNK+16;const n=Math.max(1,Math.ceil(body.length/C));const out=new Uint8Array(Math.max(0,body.length-n*16));let o=0;
  for(let i=0;i<n;i++){const ch=body.subarray(i*C,Math.min(body.length,(i+1)*C));const pt=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:vIV(iv,i),additionalData:vAAD(i,i===n-1)},key,ch));out.set(pt,o);o+=pt.length}
  return out.subarray(0,o)}
async function vPack(history,blobMap){const enc=new TextEncoder();const index={};let off=0;const parts=[];
  for(const [h,b] of blobMap){index[h]={off,len:b.size};parts.push(b);off+=b.size}
  const man=enc.encode(JSON.stringify({v:1,app:APP_VERSION,history,index}));const head=new Uint8Array(enc.encode(VMAGIC).length+4);head.set(enc.encode(VMAGIC));new DataView(head.buffer).setUint32(head.length-4,man.length);
  const raw=new Blob([head,man,...parts]);const comp=await streamBytes(raw,new CompressionStream('deflate-raw'));
  const unit=65536;const total=Math.ceil((comp.length+8)/unit+1+Math.floor(Math.random()*12))*unit;const plain=new Uint8Array(total);crypto.getRandomValues(plain.subarray(0,Math.min(total,65536)));
  for(let p=65536;p<total;p+=65536)crypto.getRandomValues(plain.subarray(p,Math.min(total,p+65536)));
  new DataView(plain.buffer).setUint32(0,Math.floor(comp.length/4294967296));new DataView(plain.buffer).setUint32(4,comp.length>>>0);plain.set(comp,8);return plain}
async function vUnpack(plain){const dv=new DataView(plain.buffer,plain.byteOffset);const len=dv.getUint32(0)*4294967296+dv.getUint32(4);if(len<=0||len>plain.length-8)throw new Error('format');
  const raw=await streamBytes(new Blob([plain.subarray(8,8+len)]),new DecompressionStream('deflate-raw'));const mg=new TextEncoder().encode(VMAGIC).length;if(new TextDecoder().decode(raw.subarray(0,mg))!==VMAGIC)throw new Error('format');
  const ml=new DataView(raw.buffer,raw.byteOffset).getUint32(mg);const man=JSON.parse(new TextDecoder().decode(raw.subarray(mg+4,mg+4+ml)));const base=mg+4+ml;const blobs=new Map();
  for(const [h,x] of Object.entries(man.index||{}))blobs.set(h,new Blob([raw.subarray(base+x.off,base+x.off+x.len)]));return {history:man.history||[],blobs}}
/* ---------- snapshots ---------- */
function vState(){const st=S.settings;return {settings:{caseNo:st.caseNo||'',caseTitle:st.caseTitle||'',org:st.org||'',investigator:st.investigator||'',tz:st.tz||''},targets:S.targets,tags:S.tags,watch:S.watch,hashset:S.hashset,ach:S.ach,bluf:S.bluf,kj:S.kj,graphImg:S.graphImg,cmps:S.cmps,lens:S.lens,links:S.links||[],mdis:S.mdis||[],tr:S.tr||{},labev:S.labev||{},vis:S.vis||{},lang:S.lang||{},web:S.web||{},custody:S.custody,
  ev:S.evidence.filter(e=>e.hashes).map(e=>({id:e.id,name:e.name,type:e.file.type||'',lastModified:e.file.lastModified||0,size:e.size,sha256:e.hashes.sha256,notes:e.notes||'',obs:e.obs||[],added:e.added,grade:e.grade||null,parent:e.parent||null,poff:e.poff,layer:e.layer||null}))}}
function vStats(){let hi=0,md=0,ev=0;for(const e of S.evidence){if(!e.R)continue;const f=allFindings(e);hi+=f.filter(x=>x.sev==='high').length;md+=f.filter(x=>x.sev==='med').length;ev+=e.R.events.length}return {files:S.evidence.length,high:hi,med:md,events:ev,targets:S.targets.length,custody:S.custody.length}}
async function vSnapHash(s){return shaText(s.prev+'|'+s.n+'|'+s.ts+'|'+s.by+'|'+s.note+'|'+JSON.stringify(s.state))}
async function vVerify(history){let prev='0'.repeat(64);for(const s of history){if(s.prev!==prev||await vSnapHash(s)!==s.hash)return s.n;prev=s.hash}return 0}
/* ---------- dialogs ---------- */
function vPassDialog(o){return new Promise(res=>{const ov=showOverlay(`<div class="col" style="padding:16px;gap:10px;max-width:520px">
  <p class="small" style="margin:0;color:var(--ink2)">${esc(o.text)}</p>
  ${o.name?`<label class="small muted">${esc(t('vt.filename'))}</label><input class="in" id="vpn" value="${esc(o.name)}" autocomplete="off">`:''}
  ${o.confirm?`<label class="row small vpuse"><input type="checkbox" id="vpuse" checked> <b>${esc(t('tm.usepass'))}</b></label><p class="small muted" id="vpnoinfo" style="margin:0" hidden>${esc(t('tm.nopassinfo'))}</p>`:''}<div id="vpfields" class="col" style="gap:10px">
  <label class="small muted">${esc(t('vt.pass'))}</label><input class="in" id="vpp" type="password" autocomplete="new-password">
  ${o.confirm?`<label class="small muted">${esc(t('vt.pass2'))}</label><input class="in" id="vpq" type="password" autocomplete="new-password"><div class="prog"><i id="vps" style="width:0"></i></div><p class="small muted" id="vpst" style="margin:0"></p>`:''}
  ${o.note?`<label class="small muted">${esc(t('vt.note'))}</label><input class="in" id="vpo" placeholder="${esc(t('vt.noteph'))}">`:''}
  </div><p class="small" id="vpe" style="color:var(--high);margin:0;min-height:1em"></p>
  <div class="row"><span class="grow"></span><button class="btn" id="vpc">${esc(t('ui.cancel'))}</button><button class="btn pri" id="vpk">${icon('vault')} ${esc(o.ok)}</button></div></div>`,o.title);
  const p=$('#vpp',ov),q=$('#vpq',ov);setTimeout(()=>($('#vpn',ov)||p).focus(),50);
  const str=v=>{let s=0;if(v.length>=10)s++;if(v.length>=14)s++;if(/[a-z]/.test(v)&&/[A-Z]/.test(v))s++;if(/\d/.test(v))s++;if(/[^\w]/.test(v))s++;if(v.length>=20)s++;return Math.min(5,s)};
  if(q)p.oninput=()=>{const s=str(p.value);$('#vps',ov).style.width=(s*20)+'%';$('#vps',ov).style.background=s<3?'var(--high)':s<4?'var(--med)':'var(--ok)';$('#vpst',ov).textContent=t('vt.str'+Math.max(1,Math.min(3,Math.ceil(s/1.7))))};
  const use=$('#vpuse',ov);if(use)use.onchange=()=>{$('#vpfields',ov).hidden=!use.checked;$('#vpnoinfo',ov).hidden=use.checked};
  const done=v=>{ov.remove();res(v)};$('#vpc',ov).onclick=()=>done(null);ov.querySelector('.x').onclick=()=>done(null);
  const ok=()=>{if(use&&!use.checked){done({pass:VOPEN,nopass:true,name:$('#vpn',ov)?$('#vpn',ov).value.trim()||o.name:null,note:$('#vpo',ov)?$('#vpo',ov).value.trim():''});return}const v=p.value;if(o.confirm){if(v.length<10){$('#vpe',ov).textContent=t('vt.short');return}if(v!==q.value){$('#vpe',ov).textContent=t('vt.nomatch');return}}else if(!v){return}
    done({pass:v,name:$('#vpn',ov)?$('#vpn',ov).value.trim()||o.name:null,note:$('#vpo',ov)?$('#vpo',ov).value.trim():''})};
  $('#vpk',ov).onclick=ok;ov.addEventListener('keydown',e=>{if(e.key==='Enter')ok()})})}
function vConfirm(text,title,okLabel){return new Promise(res=>{const ov=showOverlay(`<div class="col" style="padding:16px;gap:12px;max-width:520px"><p style="margin:0">${esc(text)}</p><div class="row"><span class="grow"></span><button class="btn" id="vcc">${esc(t('ui.cancel'))}</button><button class="btn pri" id="vck">${esc(okLabel||t('ui.ok'))}</button></div></div>`,title);
  $('#vcc',ov).onclick=()=>{ov.remove();res(false)};ov.querySelector('.x').onclick=()=>{ov.remove();res(false)};$('#vck',ov).onclick=()=>{ov.remove();res(true)}})}
function vBusy(text){const ov=showOverlay(`<div class="col" style="padding:20px;gap:10px;min-width:260px"><b>${esc(text)}</b><div class="prog"><i id="vbp" style="width:30%"></i></div></div>`,'Ω');let k=0;const tm=setInterval(()=>{const i=$('#vbp',ov);if(i)i.style.width=(30+((k+=7)%70))+'%'},200);return ()=>{clearInterval(tm);ov.remove()}}
/* ---------- save / open ---------- */
async function vaultSave(o={}){if(!S.evidence.every(e=>e.status==='done'||e.status==='error')){toast(t('vt.wait'));return}
  let note='';if(!VAULT.key||o.saveAs){const r=await vPassDialog({title:t('vt.newtitle'),text:t('vt.newtext'),ok:t('vt.create'),confirm:true,note:true,name:(VAULT.name&&!o.saveAs?VAULT.name:safeName(S.settings.caseNo||S.settings.caseTitle||'omega-case'))+'.omega'});if(!r)return;
    const stop=vBusy(t('vt.deriving'));try{VAULT.salt=crypto.getRandomValues(new Uint8Array(16));VAULT.key=await vKey(r.pass,VAULT.salt);VAULT.name=r.name;if(o.saveAs){VAULT.handle=null}note=r.note}finally{stop()}}
  else{const r=await new Promise(res=>{const ov=showOverlay(`<div class="col" style="padding:16px;gap:10px;max-width:520px"><p class="small" style="margin:0;color:var(--ink2)">${esc(t('vt.savetext',{n:VAULT.history.length+1,name:VAULT.name}))}</p><label class="small muted">${esc(t('vt.note'))}</label><input class="in" id="vno" placeholder="${esc(t('vt.noteph'))}"><div class="row"><span class="grow"></span><button class="btn" id="vnc">${esc(t('ui.cancel'))}</button><button class="btn pri" id="vnk">${icon('vault')} ${esc(t('vt.save'))}</button></div></div>`,t('vt.savetitle'));
    setTimeout(()=>$('#vno',ov).focus(),50);$('#vnc',ov).onclick=()=>{ov.remove();res(null)};ov.querySelector('.x').onclick=()=>{ov.remove();res(null)};const k=()=>{const v=$('#vno',ov).value.trim();ov.remove();res({note:v})};$('#vnk',ov).onclick=k;$('#vno',ov).onkeydown=e=>{if(e.key==='Enter')k()}});if(!r)return;note=r.note}
  const stop=vBusy(t('vt.saving'));try{
    const prev=VAULT.history.length?VAULT.history[VAULT.history.length-1].hash:'0'.repeat(64);const snap={n:VAULT.history.length+1,ts:Date.now(),by:S.settings.investigator||'—',note:note||'',app:APP_VERSION,prev,state:JSON.parse(JSON.stringify(vState())),stats:vStats()};snap.hash=await vSnapHash(snap);
    const history=[...VAULT.history,snap];const need=new Set(history.flatMap(s=>s.state.ev.map(e=>e.sha256)));const map=new Map();
    for(const h of need){const ev=S.evidence.find(e=>e.hashes&&e.hashes.sha256===h);const b=ev?ev.file:VAULT.blobs.get(h);if(b)map.set(h,b)}
    const plain=await vPack(history,map);const blob=await vEncrypt(VAULT.key,VAULT.salt,plain);plain.fill(0);
    let wrote=false;if(VAULT.handle&&VAULT.handle.createWritable){try{const w=await VAULT.handle.createWritable();await w.write(blob);await w.close();wrote=true}catch(e){}}
    if(!wrote)await download(VAULT.name,blob,'application/octet-stream');
    VAULT.history=history;for(const [h,b] of map)VAULT.blobs.set(h,b);VAULT.savedAt=Date.now();VAULT.dirty=false;
    DB.put('kv','vault',{name:VAULT.name,ts:Date.now(),data:blob});
    const fh=await sha('SHA-256',new Uint8Array(await blob.arrayBuffer()));await logC('c.vault_save','',t('vt.logsave',{n:snap.n,name:VAULT.name,h:fh,s:snap.hash}));
    toast(wrote?t('vt.saved_inplace',{n:snap.n}):t('vt.saved_dl',{n:snap.n,name:VAULT.name}));BUS.emit('vault')}catch(e){console.error(e);toast(t('vt.savefail'))}finally{stop()}}
async function vaultPickFile(){if(window.showOpenFilePicker){try{const [h]=await window.showOpenFilePicker({multiple:false});const f=await h.getFile();return {file:f,handle:h}}catch(e){if(e&&e.name==='AbortError')return null}}
  return new Promise(res=>{const i=document.createElement('input');i.type='file';i.onchange=()=>res(i.files[0]?{file:i.files[0],handle:null}:null);i.click()})}
async function vaultOpen(src){const pick=src||await vaultPickFile();if(!pick)return;const u8=new Uint8Array(await pick.file.arrayBuffer());if(u8.length<28+16){toast(t('vt.notvault'));return}
  for(let attempt=0;attempt<6;attempt++){const r=attempt===0?{pass:VOPEN,auto:true}:await vPassDialog({title:t('vt.opentitle'),text:t('vt.opentext',{name:pick.file.name}),ok:t('vt.unlock')});if(!r)return;
    const stop=vBusy(t('vt.opening'));try{const salt=u8.slice(0,16);const key=await vKey(r.pass,salt);const plain=await vDecrypt(key,u8);const {history,blobs}=await vUnpack(plain);
      const bad=await vVerify(history);Object.assign(VAULT,{name:pick.file.name,handle:pick.handle,key,salt,history,blobs,opened:Date.now(),savedAt:pick.file.lastModified||null});stop();
      DB.put('kv','vault',{name:pick.file.name,ts:Date.now(),data:new Blob([u8])});
      await logC('c.vault_open','',t('vt.logopen',{name:pick.file.name,n:history.length,ok:bad?t('vt.chainbad',{n:bad}):t('vt.chainok')}));
      if(bad)toast(t('vt.chainbad',{n:bad}));BUS.emit('vault');openApp('vault');
      if(history.length&&await vConfirm(t('vt.restoreask',{n:history.length,d:fmtDate(history[history.length-1].ts)}),t('vt.opentitle'),t('vt.restore')))await vaultRestore(history.length,true);return}
    catch(e){stop();if(r.auto)continue;if(String(e&&e.name)==='OperationError'||/decrypt|operation/i.test(String(e)))toast(t('vt.badpass'));else{toast(t('vt.notvault'));return}}}}
async function vaultRestore(n,skipConfirm){const s=VAULT.history.find(x=>x.n===n);if(!s)return;
  if(!skipConfirm&&!(await vConfirm(t('vt.restoreconf',{n,d:fmtDate(s.ts)}),t('vt.restore'),t('vt.restore'))))return;
  const stop=vBusy(t('vt.restoring'));try{
    for(const ev of S.evidence){if(ev.url)URL.revokeObjectURL(ev.url);if(ev.thumbURL)URL.revokeObjectURL(ev.thumbURL)}S.evidence.length=0;await caseClearFiles(CASES.cur);Object.keys(WM.wins).forEach(k=>{if(k!=='vault')closeWin(k)});
    const st=s.state;['targets','tags','watch','hashset','kj','cmps','links','mdis'].forEach(k=>S[k]=Array.isArray(st[k])?JSON.parse(JSON.stringify(st[k])):[]);S.ach=st.ach&&st.ach.hyps?JSON.parse(JSON.stringify(st.ach)):{hyps:[],cells:{},rows:null};S.bluf=st.bluf||'';S.graphImg=st.graphImg||null;S.lens=st.lens?JSON.parse(JSON.stringify(st.lens)):{};S.tr=st.tr?JSON.parse(JSON.stringify(st.tr)):{};S.labev=st.labev?JSON.parse(JSON.stringify(st.labev)):{};S.vis=st.vis?JSON.parse(JSON.stringify(st.vis)):{};S.lang=st.lang?JSON.parse(JSON.stringify(st.lang)):{};S.web=st.web?JSON.parse(JSON.stringify(st.web)):{};S.custody=JSON.parse(JSON.stringify(st.custody||[]));
    Object.assign(S.settings,{caseNo:st.settings.caseNo,caseTitle:st.settings.caseTitle,org:st.settings.org});saveSettings();TCACHE&&TCACHE.clear&&TCACHE.clear();WCACHE&&WCACHE.clear&&WCACHE.clear();
    let miss=0;for(const m of st.ev){const b=VAULT.blobs.get(m.sha256);if(!b){miss++;continue}const f=new File([b],m.name,{type:m.type,lastModified:m.lastModified});
      S.evidence.push({id:m.id,file:f,name:m.name,size:f.size,added:m.added,status:'queue',notes:m.notes||'',obs:m.obs||[],grade:m.grade||null,parent:m.parent||null,poff:m.poff,layer:m.layer||null});DB.put('files',m.id,{name:m.name,type:m.type,lastModified:m.lastModified,blob:f,case:CASES.cur})}
    BUS.emit('change');stop();for(const ev of S.evidence)await analyzeEvidence(ev);crossCheck();
    await logC('c.vault_restore','',t('vt.logrestore',{n,d:fmtDate(s.ts),h:s.hash,miss}));saveCase();BUS.emit('change');BUS.emit('targets');BUS.emit('tags');BUS.emit('intel');toast(t('vt.restored',{n}))}catch(e){console.error(e);stop();toast(t('vt.restorefail'))}}
function vaultLock(){VAULT.key=null;VAULT.salt=null;BUS.emit('vault');toast(t('vt.locked'))}
async function vaultReopenStored(){const v=await DB.get('kv','vault');if(!v||!v.data)return toast(t('vt.nostored'));await vaultOpen({file:new File([v.data],v.name,{lastModified:v.ts}),handle:null})}
/* ---------- compare two snapshots ---------- */
function vDiff(a,b){const A=a.state,B=b.state;const key=e=>e.sha256;const ia=new Map(A.ev.map(e=>[e.id,e])),ib=new Map(B.ev.map(e=>[e.id,e]));const out={added:[],removed:[],changed:[],custody:[],targets:{add:[],del:[]},tags:{add:[],del:[]},hyps:{add:[],del:[]},watch:{add:[],del:[]},kj:null,bluf:null,stats:{a:a.stats,b:b.stats}};
  for(const [id,e] of ib){const o=ia.get(id);if(!o)out.added.push(e);else{const ch=[];if(o.notes!==e.notes)ch.push({f:'notes',a:o.notes,b:e.notes});if(JSON.stringify(o.grade)!==JSON.stringify(e.grade))ch.push({f:'grade',a:o.grade?o.grade.s+o.grade.i:'F6',b:e.grade?e.grade.s+e.grade.i:'F6'});if((o.obs||[]).length!==(e.obs||[]).length)ch.push({f:'obs',a:(o.obs||[]).length,b:(e.obs||[]).length});if(key(o)!==key(e))ch.push({f:'sha',a:o.sha256,b:e.sha256});if(ch.length)out.changed.push({e,ch})}}
  for(const [id,e] of ia)if(!ib.has(id))out.removed.push(e);
  const sd=(x,y,k)=>{const sa=new Set((x||[]).map(k)),sb=new Set((y||[]).map(k));return {add:(y||[]).filter(v=>!sa.has(k(v))),del:(x||[]).filter(v=>!sb.has(k(v)))}};
  out.targets=sd(A.targets,B.targets,v=>v.type+':'+v.value);out.tags=sd(A.tags,B.tags,v=>v.id);out.hyps=sd(A.ach.hyps,B.ach.hyps,v=>v.id+v.text);out.watch=sd(A.watch,B.watch,v=>v);
  const ha=new Set((A.custody||[]).map(c=>c.hash));out.custody=(B.custody||[]).filter(c=>!ha.has(c.hash));
  if(A.bluf!==B.bluf)out.bluf=textDiff(A.bluf||'',B.bluf||'');const kt=x=>(x||[]).map(k=>`${k.text} [${k.lik}/${k.conf}]`).join('\n');if(kt(A.kj)!==kt(B.kj))out.kj=textDiff(kt(A.kj),kt(B.kj));return out}
